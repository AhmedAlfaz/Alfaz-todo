<?php
/**
 * ABDO push — client sync endpoint.
 * POST JSON: { uid, token, player?, events: [{id, send_at, title, body, link}] }
 * Replaces that device's whole schedule (idempotent: events not in the payload are cancelled).
 * Called from index.html after prayer times / tasks / plans change. No secrets return to the client.
 */
require_once __DIR__ . '/push-lib.php';
header('Content-Type: application/json; charset=utf-8');
$cfg = push_config();

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'bad json']); exit; }

$uid = (string)($in['uid'] ?? '');
if (!preg_match('/^[A-Za-z0-9_-]{6,64}$/', $uid)) { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'bad uid']); exit; }
if (!push_token_ok($uid, $in['token'] ?? null, $cfg['secret'], $cfg['app_id'])) { http_response_code(401); echo json_encode(['ok'=>false,'error'=>'bad token']); exit; }

$path = push_queue_path($uid);
if (!$path) { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'bad path']); exit; }

$fh = @fopen($path, 'c+');
if (!$fh || !@flock($fh, LOCK_EX)) {
    if ($fh) @fclose($fh);
    http_response_code(500); echo json_encode(['ok'=>false,'error'=>'lock failed']); exit;
}
$rawOld = stream_get_contents($fh);
$old = $rawOld ? (json_decode($rawOld, true) ?: []) : [];
$oldEvents = $old['events'] ?? [];

$tzName = trim((string)($in['tz'] ?? ''));
$tzObj = null;
if ($tzName !== '' && strlen($tzName) <= 64) {
    try { $tzObj = new DateTimeZone($tzName); } catch (Throwable $e) { $tzObj = null; }
}
$tzOffsetMin = isset($in['tz_offset']) && is_numeric($in['tz_offset']) ? (int)$in['tz_offset'] : null;
$subId = trim((string)($in['sub_id'] ?? ''));
$extId = (string)($in['player'] ?? $uid);
if ($subId === '' && preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $extId)) {
    $subId = $extId;
}

$now = time();
$incoming = [];
foreach ((array)($in['events'] ?? []) as $ev) {
    if (!is_array($ev) || empty($ev['id'])) continue;
    $id = substr((string)$ev['id'], 0, 96);
    $sendAt = isset($ev['send_at']) ? (int)$ev['send_at'] : 0;
    if (preg_match('/^\d{13}$/', (string)($ev['send_at'] ?? ''))) $sendAt = (int)($sendAt / 1000);
    $localIso = trim((string)($ev['local_iso'] ?? ''));
    if ($tzObj !== null && preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/', $localIso)) {
        try {
            $dt = new DateTimeImmutable(str_replace(' ', 'T', $localIso), $tzObj);
            $sendAt = $dt->getTimestamp();
        } catch (Throwable $e) {}
    }
    if ($sendAt <= 0 || $sendAt < $now - 60) continue;
    $incoming[$id] = [
        'id'        => $id,
        'send_at'   => $sendAt,
        'local_iso' => substr($localIso, 0, 25),
        'title'     => push_cut((string)($ev['title'] ?? ''), 60),
        'body'      => push_cut((string)($ev['body'] ?? ''), 300),
        'link'      => substr((string)($ev['link'] ?? './'), 0, 200),
        'sub_id'    => $subId,
    ];
    if (count($incoming) >= $cfg['max_events']) break;
}

$still = [];
foreach ($oldEvents as $e) {
    $id = $e['id'] ?? null;
    if ($id === null) continue;
    if (!isset($incoming[$id])) {
        if (!empty($e['nid']) && empty($e['sent'])) {
            push_cancel($e['nid'], $e['ext'] ?? $uid, $cfg);
        }
    }
}

$oldById = [];
foreach ($oldEvents as $o) {
    if (!empty($o['id'])) $oldById[(string)$o['id']] = $o;
}

foreach ($incoming as $id => $ev) {
    $prev = $oldById[$id] ?? null;
    $row = $ev + ['ext' => $extId, 'attempts' => 0];
    if ($prev !== null && !empty($prev['sent']) && (int)($prev['send_at'] ?? 0) === $ev['send_at']) {
        $row['sent'] = $prev['sent'];
        $row['nid'] = $prev['nid'] ?? null;
        $still[$id] = $row;
        continue;
    }
    $sameTarget = $prev !== null
        && (int)($prev['send_at'] ?? 0) === $ev['send_at']
        && (string)($prev['title'] ?? '') === $ev['title']
        && (string)($prev['body'] ?? '') === $ev['body']
        && (string)($prev['ext'] ?? '') === $extId
        && (string)($prev['sub_id'] ?? '') === $subId;
    if ($sameTarget && !empty($prev['nid'])) {
        $row['nid'] = $prev['nid'];
        $row['pre_sent'] = !empty($prev['pre_sent']) ? 1 : 0;
        $row['sent'] = $prev['sent'] ?? 0;
    } else {
        if ($prev !== null && !empty($prev['nid']) && empty($prev['sent'])) {
            push_cancel($prev['nid'], $prev['ext'] ?? $uid, $cfg);
        }
        if ($ev['send_at'] > $now + 45) {
            $r = push_send($row, $extId, $cfg);
            if ($r['ok'] && !empty($r['id'])) {
                $row['nid'] = $r['id'];
                $row['pre_sent'] = 1;
                $row['pre_at'] = $now;
            }
        }
    }
    $still[$id] = $row;
}

$snapshot = [
    'uid'       => $uid,
    'player'    => $extId,
    'sub_id'    => $subId,
    'tz'        => $tzName,
    'tz_offset' => $tzOffsetMin,
    'method'    => isset($in['method']) ? (int)$in['method'] : 5,
    'azan'      => isset($in['azan']) ? substr((string)$in['azan'], 0, 32) : '0',
    'sync_at'   => $now,
    'events'    => array_values($still),
];
ftruncate($fh, 0);
rewind($fh);
$written = fwrite($fh, json_encode($snapshot));
fflush($fh);
flock($fh, LOCK_UN);
fclose($fh);
if ($written === false) {
    http_response_code(500); echo json_encode(['ok'=>false,'error'=>'write failed']); exit;
}
echo json_encode(['ok'=>true, 'queued'=>count($still), 'tz'=>$tzName, 'transport'=>$cfg['transport']]);
