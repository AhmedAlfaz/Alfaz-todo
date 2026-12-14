<?php
/**
 * ABDO push — cron worker.
 * hPanel -> Cron Jobs -> wget -q -O - "https://YOUR-DOMAIN/push/push-cron.php" >/dev/null 2>&1
 * Every run: send anything due within PUSH_WINDOW_MIN minutes, then forget it.
 * A missed cron run only costs the events inside the window; it never double-sends,
 * because `sent` is recorded before the request is made.
 */
require_once __DIR__ . '/push-lib.php';
@set_time_limit(50);
header('Content-Type: text/plain; charset=utf-8');

$cfg = push_config();

// Refuse strangers. No key configured -> only the CLI (php push-cron.php) may run, which is
// the safer default: a forgotten PUSH_CRON_KEY must not silently leave a public trigger.
// NOTE: push_config() must run first - it is what defines PUSH_CRON_KEY.
$key = defined('PUSH_CRON_KEY') ? (string)PUSH_CRON_KEY : '';
if (PHP_SAPI !== 'cli') {
    $given = isset($_GET['key']) ? (string)$_GET['key'] : '';
    if ($key === '' || !hash_equals($key, $given)) {
        http_response_code(403);
        echo "forbidden\n";
        exit;
    }
}

$glob = glob($cfg['dir'] . '/user-*.json') ?: [];
$now = time();
$horizon = $now + $cfg['window'] * 60;
$staleBefore = $now - 1800;
$sent = $skipped = $failed = $pruned = $noop = 0;
$lasterr = '';

foreach ($glob as $file) {
    $fh = @fopen($file, 'c+');
    if (!$fh || !@flock($fh, LOCK_EX)) {
        if ($fh) @fclose($fh);
        continue;
    }
    $raw = stream_get_contents($fh);
    $snap = $raw ? json_decode($raw, true) : null;
    if (!is_array($snap) || empty($snap['events'])) {
        flock($fh, LOCK_UN);
        fclose($fh);
        if (is_array($snap) && empty($snap['events'])) @unlink($file);
        continue;
    }
    $changed = false; $keep = [];
    $snapSubId = (string)($snap['sub_id'] ?? '');
    foreach ($snap['events'] as $e) {
        $sendAt = (int)($e['send_at'] ?? 0);
        if ($sendAt > $horizon) { $keep[] = $e; continue; }
        if (!empty($e['sent'])) { $pruned++; $changed = true; continue; }
        if (!empty($e['pre_sent']) && !empty($e['nid'])) {
            if ($sendAt <= $now) { $pruned++; $changed = true; continue; }
            $keep[] = $e; continue;
        }
        if ($sendAt < $staleBefore) {
            $pruned++; $changed = true; continue;
        }
        if ((int)($e['attempts'] ?? 0) >= 3) {
            @file_put_contents($cfg['dir'] . '/delivery.log', date('c') . ' dropped '
                . substr((string)($e['id'] ?? '?'), 0, 24) . ' error='
                . substr((string)($e['error'] ?? 'none'), 0, 220) . "\n", FILE_APPEND);
            $pruned++; $changed = true; continue;
        }
        if (empty($e['sub_id']) && $snapSubId !== '') $e['sub_id'] = $snapSubId;
        $e['attempts'] = (int)($e['attempts'] ?? 0) + 1; $changed = true;
        $r = push_send($e, $e['ext'] ?? $snap['uid'], $cfg);
        if ($r['ok']) {
            if (!empty($r['noop'])) {
                $noop++;
            } else {
                $e['sent'] = $now;
                $sent++;
                $e['nid'] = $r['id'];
            }
        } else {
            $failed++;
            $e['error'] = substr((string)($r['error'] ?? '?'), 0, 200);
            $lasterr = $e['error'];
        }
        $keep[] = $e;
    }
    if ($keep === []) {
        flock($fh, LOCK_UN);
        fclose($fh);
        @unlink($file);
        continue;
    }
    if ($changed) {
        $snap['events'] = array_values($keep);
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($snap));
        fflush($fh);
    }
    flock($fh, LOCK_UN);
    fclose($fh);
}
echo "abdo-push-cron " . date('c') . " cfg=" . basename((string)($cfg["config_file"] ?? "?")) . " files=" . count($glob) . " sent=$sent delivered=$noop failed=$failed pruned=$pruned skipped=$skipped transport=" . $cfg['transport']
    . ($lasterr ? "  last_error=" . substr(preg_replace('/\s+/', ' ', $lasterr), 0, 170) : '')
    . (isset($_GET['devices']) ? '  devices=' . (count(glob($cfg['dir'] . '/user-*.json') ?: [])) : '')
    . "\n";
