<?php
function abdo_valid_item_id($id): string {
    $s = trim((string)$id);
    if ($s === '' || strlen($s) > 64 || !preg_match('/^[A-Za-z0-9_.:-]+$/', $s)) {
        return '';
    }
    return $s;
}

function abdo_allowed_kv_keys(): array {
    return [
        'alfatore_lang',
        'alfatore_darkmode',
        'alfaz_tone_adhkar',
        'alfaz_tone_task',
        'alfaz_quran_bookmark',
        'alfaz_quran_audio_pos',
        'alfatore_smartlist',
        'alfaz_planner_view',
        'alfaz_azan_sound'
    ];
}

function abdo_upsert_collection(PDO $pdo, int $uid, string $table, array $items, string $extraCol, callable $extraExtractor, int $nowMs): void {
    if (!$items) return;
    $sel = $pdo->prepare("SELECT updated_ms FROM {$table} WHERE user_id = ? AND item_id = ? LIMIT 1");
    $ins = $pdo->prepare("
        INSERT INTO {$table} (user_id, item_id, {$extraCol}, payload, updated_ms, deleted_at)
        VALUES (?, ?, ?, ?, ?, NULL)
        ON DUPLICATE KEY UPDATE
          {$extraCol} = VALUES({$extraCol}),
          payload = VALUES(payload),
          updated_ms = VALUES(updated_ms),
          deleted_at = NULL
    ");
    $count = 0;
    foreach ($items as $item) {
        if (!is_array($item) || ++$count > 2000) break;
        $itemId = abdo_valid_item_id($item['id'] ?? '');
        if ($itemId === '') continue;
        $upMs = isset($item['updated_ms']) ? (int)$item['updated_ms'] : $nowMs;
        if ($upMs <= 0 || $upMs > $nowMs + 86400000) $upMs = $nowMs;
        $item['updated_ms'] = $upMs;

        $sel->execute([$uid, $itemId]);
        $curMs = $sel->fetchColumn();
        if ($curMs !== false && (int)$curMs > $upMs) {
            continue;
        }
        $json = json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false || strlen($json) > 65535) continue;
        $extraVal = $extraExtractor($item);
        $ins->execute([$uid, $itemId, $extraVal, $json, $upMs]);
    }
}

function handle_sync(PDO $pdo, array $in): never {
    $u = api_require_user($pdo);
    $uid = (int)$u['id'];
    $nowMs = api_now_ms();
    $nowDt = api_now();
    $sinceMs = max(0, (int)($in['since_ms'] ?? 0));

    $pdo->beginTransaction();
    try {
        $inTasks = is_array($in['tasks'] ?? null) ? $in['tasks'] : [];
        if ($inTasks) {
            $selT = $pdo->prepare('SELECT updated_ms FROM user_tasks WHERE user_id = ? AND item_id = ? LIMIT 1');
            $insT = $pdo->prepare('
                INSERT INTO user_tasks (user_id, item_id, due_date, done, payload, updated_ms, deleted_at)
                VALUES (?, ?, ?, ?, ?, ?, NULL)
                ON DUPLICATE KEY UPDATE
                  due_date = VALUES(due_date),
                  done = VALUES(done),
                  payload = VALUES(payload),
                  updated_ms = VALUES(updated_ms),
                  deleted_at = NULL
            ');
            $c = 0;
            foreach ($inTasks as $tk) {
                if (!is_array($tk) || ++$c > 2000) break;
                $itemId = abdo_valid_item_id($tk['id'] ?? '');
                if ($itemId === '') continue;
                $upMs = isset($tk['updated_ms']) ? (int)$tk['updated_ms'] : $nowMs;
                if ($upMs <= 0 || $upMs > $nowMs + 86400000) $upMs = $nowMs;
                $tk['updated_ms'] = $upMs;

                $selT->execute([$uid, $itemId]);
                $curMs = $selT->fetchColumn();
                if ($curMs !== false && (int)$curMs > $upMs) continue;

                $json = json_encode($tk, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if ($json === false || strlen($json) > 65535) continue;
                $due = (!empty($tk['due_date']) && is_string($tk['due_date'])) ? substr($tk['due_date'], 0, 10) : null;
                $done = !empty($tk['done']) ? 1 : 0;
                $insT->execute([$uid, $itemId, $due, $done, $json, $upMs]);
            }
        }

        $inPlans = is_array($in['plans'] ?? null) ? $in['plans'] : [];
        abdo_upsert_collection($pdo, $uid, 'user_plans', $inPlans, 'plan_date', function (array $pl) {
            return (!empty($pl['date']) && is_string($pl['date'])) ? substr($pl['date'], 0, 10) : null;
        }, $nowMs);

        $inLib = is_array($in['custom_lib'] ?? null) ? $in['custom_lib'] : [];
        abdo_upsert_collection($pdo, $uid, 'user_custom_lib', $inLib, 'category', function (array $li) {
            return (!empty($li['category']) && is_string($li['category'])) ? substr($li['category'], 0, 32) : 'custom';
        }, $nowMs);

        $inDel = is_array($in['deleted'] ?? null) ? $in['deleted'] : [];
        $tableMap = [
            'task' => 'user_tasks',
            'plan' => 'user_plans',
            'lib' => 'user_custom_lib'
        ];
        $dc = 0;
        foreach ($inDel as $d) {
            if (!is_array($d) || ++$dc > 2000) break;
            $kind = (string)($d['kind'] ?? '');
            $itemId = abdo_valid_item_id($d['id'] ?? '');
            if (!isset($tableMap[$kind]) || $itemId === '') continue;
            $delMs = isset($d['deleted_ms']) ? (int)$d['deleted_ms'] : $nowMs;
            if ($delMs <= 0 || $delMs > $nowMs + 86400000) $delMs = $nowMs;
            $tbl = $tableMap[$kind];
            $stChk = $pdo->prepare("SELECT updated_ms FROM {$tbl} WHERE user_id = ? AND item_id = ? LIMIT 1");
            $stChk->execute([$uid, $itemId]);
            $curMs = $stChk->fetchColumn();
            if ($curMs === false) {
                $col = $kind === 'task' ? 'due_date' : ($kind === 'plan' ? 'plan_date' : 'category');
                $pdo->prepare("INSERT INTO {$tbl} (user_id, item_id, {$col}, payload, updated_ms, deleted_at) VALUES (?, ?, NULL, '{}', ?, ?)")
                    ->execute([$uid, $itemId, $delMs, $nowDt]);
            } elseif ((int)$curMs <= $delMs) {
                $pdo->prepare("UPDATE {$tbl} SET payload = '{}', updated_ms = ?, deleted_at = ? WHERE user_id = ? AND item_id = ?")
                    ->execute([$delMs, $nowDt, $uid, $itemId]);
            }
        }

        $inKv = is_array($in['kv'] ?? null) ? $in['kv'] : [];
        $allowedKv = array_flip(abdo_allowed_kv_keys());
        if ($inKv) {
            $selKv = $pdo->prepare('SELECT updated_ms FROM user_kv WHERE user_id = ? AND k = ? LIMIT 1');
            $insKv = $pdo->prepare('
                INSERT INTO user_kv (user_id, k, v, updated_ms)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE v = VALUES(v), updated_ms = VALUES(updated_ms)
            ');
            foreach ($inKv as $k => $entry) {
                if (!isset($allowedKv[$k]) || !is_array($entry)) continue;
                $val = (string)($entry['v'] ?? '');
                if (strlen($val) > 65535) continue;
                $upMs = isset($entry['updated_ms']) ? (int)$entry['updated_ms'] : $nowMs;
                if ($upMs <= 0 || $upMs > $nowMs + 86400000) $upMs = $nowMs;
                $selKv->execute([$uid, $k]);
                $curMs = $selKv->fetchColumn();
                if ($curMs !== false && (int)$curMs > $upMs) continue;
                $insKv->execute([$uid, $k, $val, $upMs]);
                if ($k === 'alfatore_lang' && in_array($val, ['en', 'ar'], true)) {
                    $pdo->prepare('UPDATE users SET lang = ?, updated_at = ? WHERE id = ?')->execute([$val, $nowDt, $uid]);
                    $u['lang'] = $val;
                }
            }
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        api_error('sync_failed', 'Could not sync data right now.', 500);
    }

    $outTasks = [];
    $outPlans = [];
    $outLib = [];
    $outDeleted = [];

    $fetchDelta = function (string $tbl, string $kind) use ($pdo, $uid, $sinceMs, &$outDeleted): array {
        $st = $pdo->prepare("SELECT item_id, payload, updated_ms, deleted_at FROM {$tbl} WHERE user_id = ? AND updated_ms > ?");
        $st->execute([$uid, $sinceMs]);
        $active = [];
        while ($r = $st->fetch()) {
            if ($r['deleted_at'] !== null) {
                if ($sinceMs > 0) {
                    $outDeleted[] = [
                        'kind' => $kind,
                        'id' => (string)$r['item_id'],
                        'deleted_ms' => (int)$r['updated_ms']
                    ];
                }
            } else {
                $obj = json_decode((string)$r['payload'], true);
                if (is_array($obj) && !empty($obj['id'])) {
                    $obj['updated_ms'] = (int)$r['updated_ms'];
                    $active[] = $obj;
                }
            }
        }
        return $active;
    };

    $outTasks = $fetchDelta('user_tasks', 'task');
    $outPlans = $fetchDelta('user_plans', 'plan');
    $outLib = $fetchDelta('user_custom_lib', 'lib');

    $outKv = [];
    $stKv = $pdo->prepare('SELECT k, v, updated_ms FROM user_kv WHERE user_id = ? AND updated_ms > ?');
    $stKv->execute([$uid, $sinceMs]);
    while ($rk = $stKv->fetch()) {
        $outKv[(string)$rk['k']] = [
            'v' => (string)$rk['v'],
            'updated_ms' => (int)$rk['updated_ms']
        ];
    }

    api_json([
        'ok' => true,
        'server_ms' => $nowMs,
        'user' => api_user_payload($pdo, $u),
        'tasks' => $outTasks,
        'plans' => $outPlans,
        'custom_lib' => $outLib,
        'deleted' => $outDeleted,
        'kv' => $outKv
    ]);
}
