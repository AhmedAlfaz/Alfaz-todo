<?php
function abdo_valid_item_id($id): string {
    $s = trim((string)$id);
    if ($s === '' || strlen($s) > 64 || !preg_match('/^[A-Za-z0-9_.:-]+$/', $s)) {
        return '';
    }
    return $s;
}

function abdo_valid_iso_date($val): ?string {
    if (!is_string($val)) return null;
    $d = substr(trim($val), 0, 10);
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m)) return null;
    if (!checkdate((int)$m[2], (int)$m[3], (int)$m[1])) return null;
    return $d;
}

function abdo_clamp_int($val, int $min, int $max, int $fallback): int {
    if (!is_numeric($val)) return $fallback;
    $n = (int)round((float)$val);
    if ($n < $min) return $min;
    if ($n > $max) return $max;
    return $n;
}

function abdo_clamp_float($val, float $min, float $max, float $fallback, int $precision = 2): float {
    if (!is_numeric($val)) return $fallback;
    $n = (float)$val;
    if (!is_finite($n)) return $fallback;
    if ($n < $min) $n = $min;
    if ($n > $max) $n = $max;
    return round($n, $precision);
}

function abdo_trim_str($val, int $maxLen): string {
    $s = trim((string)$val);
    if ($s === '') return '';
    return function_exists('abdo_cut') ? abdo_cut($s, $maxLen) : substr($s, 0, $maxLen);
}

function abdo_allowed_kv_keys(): array {
    return [
        'alfatore_lang',
        'alfatore_darkmode',
        'alfatore_theme',
        'alfaz_tone_adhkar',
        'alfaz_tone_task',
        'alfaz_quran_bookmark',
        'alfaz_quran_audio_pos',
        'alfatore_smartlist',
        'alfaz_planner_view',
        'alfaz_azan_sound',
        'alfaz_wellness_goals',
        'alfaz_wellness_prefs',
        'alfaz_tasbih_stats',
        'alfaz_country',
        'alfaz_country_manual',
        'alfaz_country_secondary',
        'alfaz_prayer_city'
    ];
}

function abdo_sanitize_kv_value(string $k, string $val): ?string {
    if ($k === 'alfaz_country' || $k === 'alfaz_country_secondary') {
        $cc = strtoupper(trim($val));
        if ($cc === '') return '';
        if (!preg_match('/^[A-Z]{2}$/', $cc)) return null;
        return $cc;
    }
    if ($k === 'alfaz_country_manual') {
        $m = trim($val);
        return ($m === '1') ? '1' : '0';
    }
    if ($k === 'alfatore_theme') {
        $t = strtolower(trim($val));
        if ($t === '' || !preg_match('/^[a-z0-9_-]{1,24}$/', $t)) return null;
        return $t;
    }
    if ($k === 'alfaz_prayer_city') {
        $c = strtolower(trim($val));
        if ($c === '') return '';
        if (!preg_match('/^[a-z0-9_-]{1,24}$/', $c)) return null;
        return $c;
    }
    if ($k === 'alfaz_tasbih_stats') {
        $obj = json_decode($val, true);
        if (!is_array($obj)) return null;
        $presets = ['subhanallah', 'alhamdulillah', 'allahuakbar', 'astaghfirullah', 'lailaha', 'salawat', 'subhanbihamdihi', 'hawqalah'];
        $pid = (string)($obj['presetId'] ?? 'subhanallah');
        if (!in_array($pid, $presets, true)) $pid = 'subhanallah';
        $tVal = (int)($obj['target'] ?? 33);
        if (!in_array($tVal, [0, 33, 100, 1000], true)) $tVal = 33;
        $todayDate = abdo_valid_iso_date($obj['todayDate'] ?? null) ?? gmdate('Y-m-d');
        $clean = [
            'todayDate'  => $todayDate,
            'todayCount' => abdo_clamp_int($obj['todayCount'] ?? 0, 0, 1000000, 0),
            'totalCount' => abdo_clamp_int($obj['totalCount'] ?? 0, 0, 100000000, 0),
            'presetId'   => $pid,
            'target'     => $tVal,
            'current'    => abdo_clamp_int($obj['current'] ?? 0, 0, 1000000, 0)
        ];
        $enc = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        return $enc === false ? null : $enc;
    }
    if ($k === 'alfaz_wellness_goals') {
        $obj = json_decode($val, true);
        if (!is_array($obj)) return null;
        $clean = [
            'calories'            => abdo_clamp_int($obj['calories'] ?? 2200, 800, 10000, 2200),
            'protein'             => abdo_clamp_int($obj['protein'] ?? 155, 20, 600, 155),
            'carbs'               => abdo_clamp_int($obj['carbs'] ?? 230, 0, 1200, 230),
            'fats'                => abdo_clamp_int($obj['fats'] ?? 70, 10, 400, 70),
            'fiber'               => abdo_clamp_int($obj['fiber'] ?? 32, 0, 150, 32),
            'waterMl'             => abdo_clamp_int($obj['waterMl'] ?? 2750, 500, 10000, 2750),
            'weeklyWorkoutTarget' => abdo_clamp_int($obj['weeklyWorkoutTarget'] ?? 5, 1, 14, 5)
        ];
        $enc = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        return $enc === false ? null : $enc;
    }
    if ($k === 'alfaz_wellness_prefs') {
        $obj = json_decode($val, true);
        if (!is_array($obj)) return null;
        $unit = (($obj['unitSystem'] ?? 'metric') === 'imperial') ? 'imperial' : 'metric';
        $rawPolicy = (string)($obj['fastingPolicy'] ?? '');
        if (!in_array($rawPolicy, ['all', 'ramadan_only', 'off'], true)) {
            $rawPolicy = (array_key_exists('fastingAuto', $obj) && empty($obj['fastingAuto'])) ? 'off' : 'all';
        }
        $clean = [
            'unitSystem'    => $unit,
            'fastingMode'   => !empty($obj['fastingMode']),
            'fastingAuto'   => ($rawPolicy !== 'off'),
            'fastingPolicy' => $rawPolicy
        ];
        $progId = abdo_valid_item_id($obj['activeProgramId'] ?? '');
        if ($progId !== '') {
            $clean['activeProgramId'] = $progId;
        }
        if (isset($obj['bodyProfile']) && is_array($obj['bodyProfile'])) {
            $bp = $obj['bodyProfile'];
            $sex = (($bp['sex'] ?? 'male') === 'female') ? 'female' : 'male';
            $act = (string)($bp['activity'] ?? 'moderate');
            if (!in_array($act, ['sedentary', 'light', 'moderate', 'active', 'very_active'], true)) $act = 'moderate';
            $goal = (string)($bp['goal'] ?? 'maintain');
            if (!in_array($goal, ['lose', 'maintain', 'gain'], true)) $goal = 'maintain';
            $clean['bodyProfile'] = [
                'sex'      => $sex,
                'age'      => abdo_clamp_int($bp['age'] ?? 30, 13, 100, 30),
                'heightCm' => abdo_clamp_int($bp['heightCm'] ?? 172, 100, 250, 172),
                'weightKg' => abdo_clamp_float($bp['weightKg'] ?? 75, 25, 300, 75, 1),
                'activity' => $act,
                'goal'     => $goal
            ];
        }
        $intentions = ['strength_amanah', 'energy_worship', 'health_family', 'discipline_habit'];
        $prefInt = (string)($obj['preferredIntention'] ?? '');
        if (in_array($prefInt, $intentions, true)) {
            $clean['preferredIntention'] = $prefInt;
        }
        $validBadges = [
            'first_workout', 'streak_3', 'streak_7', 'who_150_week', 'hydration_hero',
            'dawn_warrior', 'nutrition_balance', 'pr_breaker', 'fasting_discipline', 'sessions_10'
        ];
        if (isset($obj['unlockedBadgeIds']) && is_array($obj['unlockedBadgeIds'])) {
            $badgesOut = [];
            foreach ($obj['unlockedBadgeIds'] as $bid) {
                if (count($badgesOut) >= 20) break;
                $s = is_string($bid) ? trim($bid) : '';
                if ($s !== '' && in_array($s, $validBadges, true) && !in_array($s, $badgesOut, true)) {
                    $badgesOut[] = $s;
                }
            }
            $clean['unlockedBadgeIds'] = $badgesOut;
        }
        $enc = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        return $enc === false ? null : $enc;
    }
    return $val;
}

function abdo_validate_routine(array $item): ?array {
    static $cats = ['Strength', 'Cardio', 'Mobility', 'Core'];
    static $slots = ['After Fajr', 'Morning', 'Midday', 'After Dhuhr', 'After Asr', 'Evening', 'Anytime'];

    $name = abdo_trim_str($item['name'] ?? '', 100);
    if ($name === '') return null;
    $cat = (string)($item['category'] ?? '');
    if (!in_array($cat, $cats, true)) return null;
    $slot = (string)($item['scheduleSlot'] ?? 'Anytime');
    if (!in_array($slot, $slots, true)) $slot = 'Anytime';

    $rawDays = is_array($item['daysOfWeek'] ?? null) ? $item['daysOfWeek'] : [];
    $days = [];
    foreach ($rawDays as $d) {
        if (is_numeric($d)) {
            $di = (int)$d;
            if ($di >= 0 && $di <= 6 && !in_array($di, $days, true)) {
                $days[] = $di;
            }
        }
        if (count($days) >= 7) break;
    }

    $rawEx = is_array($item['exercises'] ?? null) ? $item['exercises'] : [];
    if (count($rawEx) < 1 || count($rawEx) > 25) return null;
    $exercises = [];
    foreach ($rawEx as $idx => $ex) {
        if (!is_array($ex)) continue;
        $exName = abdo_trim_str($ex['name'] ?? '', 100);
        if ($exName === '') continue;
        $exId = abdo_valid_item_id($ex['id'] ?? ('ex_' . ($idx + 1)));
        if ($exId === '') $exId = 'ex_' . ($idx + 1);
        $entry = [
            'id'          => $exId,
            'name'        => $exName,
            'muscleGroup' => abdo_trim_str($ex['muscleGroup'] ?? '', 60),
            'sets'        => abdo_clamp_int($ex['sets'] ?? 3, 1, 20, 3),
            'reps'        => abdo_trim_str($ex['reps'] ?? '10', 24) ?: '10',
            'weightKg'    => abdo_clamp_float($ex['weightKg'] ?? 0, 0, 1000, 0),
            'restSeconds' => abdo_clamp_int($ex['restSeconds'] ?? 60, 0, 600, 60)
        ];
        if (isset($ex['nameAr']) && trim((string)$ex['nameAr']) !== '') {
            $entry['nameAr'] = abdo_trim_str($ex['nameAr'], 100);
        }
        if (isset($ex['nameRu']) && trim((string)$ex['nameRu']) !== '') {
            $entry['nameRu'] = abdo_trim_str($ex['nameRu'], 100);
        }
        if (isset($ex['muscleGroupAr']) && trim((string)$ex['muscleGroupAr']) !== '') {
            $entry['muscleGroupAr'] = abdo_trim_str($ex['muscleGroupAr'], 60);
        }
        if (isset($ex['muscleGroupRu']) && trim((string)$ex['muscleGroupRu']) !== '') {
            $entry['muscleGroupRu'] = abdo_trim_str($ex['muscleGroupRu'], 60);
        }
        if (isset($ex['muscleKey']) && trim((string)$ex['muscleKey']) !== '') {
            $entry['muscleKey'] = abdo_trim_str($ex['muscleKey'], 24);
        }
        if (isset($ex['notes']) && trim((string)$ex['notes']) !== '') {
            $entry['notes'] = abdo_trim_str($ex['notes'], 240);
        }
        $exercises[] = $entry;
    }
    if (!$exercises) return null;

    $item['name'] = $name;
    if (isset($item['nameAr']) && trim((string)$item['nameAr']) !== '') {
        $item['nameAr'] = abdo_trim_str($item['nameAr'], 100);
    } else {
        unset($item['nameAr']);
    }
    if (isset($item['nameRu']) && trim((string)$item['nameRu']) !== '') {
        $item['nameRu'] = abdo_trim_str($item['nameRu'], 100);
    } else {
        unset($item['nameRu']);
    }
    $item['category'] = $cat;
    $item['scheduleSlot'] = $slot;
    $item['daysOfWeek'] = $days;
    $item['estimatedMinutes'] = abdo_clamp_int($item['estimatedMinutes'] ?? 30, 1, 300, 30);
    $item['description'] = abdo_trim_str($item['description'] ?? '', 300);
    if (isset($item['descriptionAr']) && trim((string)$item['descriptionAr']) !== '') {
        $item['descriptionAr'] = abdo_trim_str($item['descriptionAr'], 300);
    } else {
        unset($item['descriptionAr']);
    }
    if (isset($item['descriptionRu']) && trim((string)$item['descriptionRu']) !== '') {
        $item['descriptionRu'] = abdo_trim_str($item['descriptionRu'], 300);
    } else {
        unset($item['descriptionRu']);
    }
    $item['exercises'] = $exercises;
    return $item;
}

function abdo_validate_workout_log(array $item): ?array {
    static $cats = ['Strength', 'Cardio', 'Mobility', 'Core'];

    $date = abdo_valid_iso_date($item['date'] ?? '');
    if ($date === null) return null;
    $routineName = abdo_trim_str($item['routineName'] ?? '', 120);
    if ($routineName === '') return null;
    $cat = (string)($item['category'] ?? 'Strength');
    if (!in_array($cat, $cats, true)) $cat = 'Strength';

    $rawEx = is_array($item['exercises'] ?? null) ? $item['exercises'] : [];
    $exercises = [];
    $exCount = 0;
    foreach ($rawEx as $ex) {
        if (!is_array($ex) || ++$exCount > 40) break;
        $exName = abdo_trim_str($ex['name'] ?? '', 100);
        if ($exName === '') continue;
        $exId = abdo_valid_item_id($ex['exerciseId'] ?? ($ex['id'] ?? ('ex_' . $exCount)));
        if ($exId === '') $exId = 'ex_' . $exCount;
        $rawSets = is_array($ex['sets'] ?? null) ? $ex['sets'] : [];
        $sets = [];
        $setCount = 0;
        foreach ($rawSets as $s) {
            if (!is_array($s) || ++$setCount > 30) break;
            $isDone = !empty($s['completed']) || !empty($s['done']);
            $actualRepsStr = abdo_trim_str($s['actualReps'] ?? ($s['reps'] ?? ''), 24);
            $sets[] = [
                'setNumber'  => abdo_clamp_int($s['setNumber'] ?? $setCount, 1, 30, $setCount),
                'targetReps' => abdo_trim_str($s['targetReps'] ?? $actualRepsStr, 24),
                'actualReps' => $actualRepsStr,
                'reps'       => abdo_clamp_int($s['reps'] ?? $actualRepsStr, 0, 1000, 0),
                'weightKg'   => abdo_clamp_float($s['weightKg'] ?? 0, 0, 1000, 0),
                'completed'  => $isDone,
                'done'       => $isDone
            ];
        }
        $loggedEx = [
            'exerciseId'  => $exId,
            'name'        => $exName,
            'muscleGroup' => abdo_trim_str($ex['muscleGroup'] ?? '', 60),
            'restSeconds' => abdo_clamp_int($ex['restSeconds'] ?? 60, 0, 600, 60),
            'sets'        => $sets
        ];
        if (isset($ex['muscleKey']) && trim((string)$ex['muscleKey']) !== '') {
            $loggedEx['muscleKey'] = abdo_trim_str($ex['muscleKey'], 24);
        }
        if (isset($ex['nameAr']) && trim((string)$ex['nameAr']) !== '') {
            $loggedEx['nameAr'] = abdo_trim_str($ex['nameAr'], 100);
        }
        if (isset($ex['nameRu']) && trim((string)$ex['nameRu']) !== '') {
            $loggedEx['nameRu'] = abdo_trim_str($ex['nameRu'], 100);
        }
        if (isset($ex['muscleGroupAr']) && trim((string)$ex['muscleGroupAr']) !== '') {
            $loggedEx['muscleGroupAr'] = abdo_trim_str($ex['muscleGroupAr'], 60);
        }
        if (isset($ex['muscleGroupRu']) && trim((string)$ex['muscleGroupRu']) !== '') {
            $loggedEx['muscleGroupRu'] = abdo_trim_str($ex['muscleGroupRu'], 60);
        }
        $exercises[] = $loggedEx;
    }

    $item['date'] = $date;
    $item['routineId'] = abdo_valid_item_id($item['routineId'] ?? '') ?: 'custom';
    $item['routineName'] = $routineName;
    if (isset($item['routineNameAr']) && trim((string)$item['routineNameAr']) !== '') {
        $item['routineNameAr'] = abdo_trim_str($item['routineNameAr'], 120);
    } else {
        unset($item['routineNameAr']);
    }
    if (isset($item['routineNameRu']) && trim((string)$item['routineNameRu']) !== '') {
        $item['routineNameRu'] = abdo_trim_str($item['routineNameRu'], 120);
    } else {
        unset($item['routineNameRu']);
    }
    $item['category'] = $cat;
    $item['durationMinutes'] = abdo_clamp_int($item['durationMinutes'] ?? 0, 0, 600, 0);
    $item['caloriesBurned'] = abdo_clamp_int($item['caloriesBurned'] ?? 0, 0, 10000, 0);
    $item['totalVolumeKg'] = abdo_clamp_float($item['totalVolumeKg'] ?? 0, 0, 500000, 0);
    $item['completedSets'] = abdo_clamp_int($item['completedSets'] ?? 0, 0, 500, 0);
    $item['totalSets'] = abdo_clamp_int($item['totalSets'] ?? 0, 0, 500, 0);
    $item['prBrokenCount'] = abdo_clamp_int($item['prBrokenCount'] ?? 0, 0, 50, 0);
    $item['wasFasting'] = !empty($item['wasFasting']);
    $validIntentions = ['strength_amanah', 'energy_worship', 'health_family', 'discipline_habit'];
    $rawInt = (string)($item['intentionKey'] ?? '');
    if (in_array($rawInt, $validIntentions, true)) {
        $item['intentionKey'] = $rawInt;
    } else {
        unset($item['intentionKey']);
    }
    $item['exercises'] = $exercises;
    if (!empty($item['setsArchived'])) {
        $item['setsArchived'] = true;
    } else {
        unset($item['setsArchived']);
    }
    $item['completedAt'] = abdo_trim_str($item['completedAt'] ?? '', 40);
    if (isset($item['notes']) && trim((string)$item['notes']) !== '') {
        $item['notes'] = abdo_trim_str($item['notes'], 500);
    } else {
        unset($item['notes']);
    }
    return $item;
}

function abdo_validate_meal_entry(array $item): ?array {
    static $slots = ['meal_1', 'meal_2', 'meal_3', 'meal_4'];

    $date = abdo_valid_iso_date($item['date'] ?? '');
    if ($date === null) return null;
    $slot = (string)($item['slot'] ?? '');
    if (!in_array($slot, $slots, true)) return null;
    $name = abdo_trim_str($item['name'] ?? '', 120);
    if ($name === '') return null;

    $item['date'] = $date;
    $item['slot'] = $slot;
    $item['name'] = $name;
    if (isset($item['nameAr']) && trim((string)$item['nameAr']) !== '') {
        $item['nameAr'] = abdo_trim_str($item['nameAr'], 120);
    } else {
        unset($item['nameAr']);
    }
    if (isset($item['nameRu']) && trim((string)$item['nameRu']) !== '') {
        $item['nameRu'] = abdo_trim_str($item['nameRu'], 120);
    } else {
        unset($item['nameRu']);
    }
    $item['servingLabel'] = abdo_trim_str($item['servingLabel'] ?? '', 80);
    if (isset($item['servingLabelAr']) && trim((string)$item['servingLabelAr']) !== '') {
        $item['servingLabelAr'] = abdo_trim_str($item['servingLabelAr'], 80);
    } else {
        unset($item['servingLabelAr']);
    }
    if (isset($item['servingLabelRu']) && trim((string)$item['servingLabelRu']) !== '') {
        $item['servingLabelRu'] = abdo_trim_str($item['servingLabelRu'], 80);
    } else {
        unset($item['servingLabelRu']);
    }
    $item['servings'] = abdo_clamp_float($item['servings'] ?? 1, 0.05, 50, 1);
    if (isset($item['grams']) && is_numeric($item['grams'])) {
        $item['grams'] = abdo_clamp_int($item['grams'], 0, 5000, 0);
    }
    $item['calories'] = abdo_clamp_int($item['calories'] ?? 0, 0, 8000, 0);
    $item['protein'] = abdo_clamp_float($item['protein'] ?? 0, 0, 500, 0, 1);
    $item['carbs'] = abdo_clamp_float($item['carbs'] ?? 0, 0, 1000, 0, 1);
    $item['fats'] = abdo_clamp_float($item['fats'] ?? 0, 0, 400, 0, 1);
    $item['fiber'] = abdo_clamp_float($item['fiber'] ?? 0, 0, 200, 0, 1);
    $item['loggedAt'] = abdo_trim_str($item['loggedAt'] ?? '', 40);
    return $item;
}

function abdo_validate_water_log(array $item): ?array {
    $date = abdo_valid_iso_date($item['date'] ?? '');
    if ($date === null) return null;
    $ml = abdo_clamp_int($item['waterMl'] ?? ($item['water_ml'] ?? 0), 0, 10000, 0);
    $item['date'] = $date;
    $item['waterMl'] = $ml;
    unset($item['water_ml']);
    return $item;
}

function abdo_validate_custom_food(array $item): ?array {
    $name = abdo_trim_str($item['name'] ?? '', 120);
    $serving = abdo_trim_str($item['servingLabel'] ?? '', 80);
    if ($name === '' || $serving === '') return null;

    $item['name'] = $name;
    if (isset($item['nameAr']) && trim((string)$item['nameAr']) !== '') {
        $item['nameAr'] = abdo_trim_str($item['nameAr'], 120);
    } else {
        unset($item['nameAr']);
    }
    if (isset($item['nameRu']) && trim((string)$item['nameRu']) !== '') {
        $item['nameRu'] = abdo_trim_str($item['nameRu'], 120);
    } else {
        unset($item['nameRu']);
    }
    $item['servingLabel'] = $serving;
    if (isset($item['servingLabelAr']) && trim((string)$item['servingLabelAr']) !== '') {
        $item['servingLabelAr'] = abdo_trim_str($item['servingLabelAr'], 80);
    } else {
        unset($item['servingLabelAr']);
    }
    if (isset($item['servingLabelRu']) && trim((string)$item['servingLabelRu']) !== '') {
        $item['servingLabelRu'] = abdo_trim_str($item['servingLabelRu'], 80);
    } else {
        unset($item['servingLabelRu']);
    }
    if (isset($item['servingGrams']) && is_numeric($item['servingGrams'])) {
        $item['servingGrams'] = abdo_clamp_int($item['servingGrams'], 1, 5000, 100);
    }
    $item['calories'] = abdo_clamp_int($item['calories'] ?? 0, 0, 8000, 0);
    $item['protein'] = abdo_clamp_float($item['protein'] ?? 0, 0, 500, 0, 1);
    $item['carbs'] = abdo_clamp_float($item['carbs'] ?? 0, 0, 1000, 0, 1);
    $item['fats'] = abdo_clamp_float($item['fats'] ?? 0, 0, 400, 0, 1);
    $item['fiber'] = abdo_clamp_float($item['fiber'] ?? 0, 0, 200, 0, 1);
    $item['isCustom'] = true;
    return $item;
}

function abdo_upsert_collection(
    PDO $pdo,
    int $uid,
    string $table,
    array $items,
    ?string $extraCol,
    ?callable $extraExtractor,
    int $nowMs,
    ?callable $validator = null
): void {
    if (!$items) return;
    $isWorkoutLog = ($table === 'user_workout_logs');
    $sel = $pdo->prepare($isWorkoutLog
        ? "SELECT updated_ms, payload FROM {$table} WHERE user_id = ? AND item_id = ? LIMIT 1"
        : "SELECT updated_ms FROM {$table} WHERE user_id = ? AND item_id = ? LIMIT 1"
    );
    if ($extraCol !== null) {
        $ins = $pdo->prepare("
            INSERT INTO {$table} (user_id, item_id, {$extraCol}, payload, updated_ms, deleted_at)
            VALUES (?, ?, ?, ?, ?, NULL)
            ON DUPLICATE KEY UPDATE
              {$extraCol} = VALUES({$extraCol}),
              payload = VALUES(payload),
              updated_ms = VALUES(updated_ms),
              deleted_at = NULL
        ");
    } else {
        $ins = $pdo->prepare("
            INSERT INTO {$table} (user_id, item_id, payload, updated_ms, deleted_at)
            VALUES (?, ?, ?, ?, NULL)
            ON DUPLICATE KEY UPDATE
              payload = VALUES(payload),
              updated_ms = VALUES(updated_ms),
              deleted_at = NULL
        ");
    }
    $count = 0;
    foreach ($items as $item) {
        if (!is_array($item) || ++$count > 2000) break;
        $itemId = abdo_valid_item_id($item['id'] ?? '');
        if ($itemId === '') continue;
        $item['id'] = $itemId;
        if ($validator !== null) {
            $item = $validator($item);
            if ($item === null) continue;
        }
        $upMs = isset($item['updated_ms']) ? (int)$item['updated_ms'] : $nowMs;
        if ($upMs <= 0 || $upMs > $nowMs + 86400000) $upMs = $nowMs;
        $item['updated_ms'] = $upMs;

        $sel->execute([$uid, $itemId]);
        $existingRow = $sel->fetch();
        if ($existingRow !== false && (int)$existingRow['updated_ms'] > $upMs) {
            continue;
        }
        if ($isWorkoutLog && !empty($item['setsArchived']) && empty($item['exercises']) && $existingRow !== false && !empty($existingRow['payload'])) {
            $prevObj = json_decode((string)$existingRow['payload'], true);
            if (is_array($prevObj) && !empty($prevObj['exercises'])) {
                $item['exercises'] = $prevObj['exercises'];
                unset($item['setsArchived']);
            }
        }
        $json = json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false || strlen($json) > 65535) continue;
        if ($extraCol !== null) {
            $extraVal = $extraExtractor ? $extraExtractor($item) : null;
            $ins->execute([$uid, $itemId, $extraVal, $json, $upMs]);
        } else {
            $ins->execute([$uid, $itemId, $json, $upMs]);
        }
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

        $inRoutines = is_array($in['workout_routines'] ?? null) ? $in['workout_routines'] : [];
        abdo_upsert_collection($pdo, $uid, 'user_workout_routines', $inRoutines, 'category', function (array $rt) {
            return (string)$rt['category'];
        }, $nowMs, 'abdo_validate_routine');

        $inWlogs = is_array($in['workout_logs'] ?? null) ? $in['workout_logs'] : [];
        abdo_upsert_collection($pdo, $uid, 'user_workout_logs', $inWlogs, 'log_date', function (array $wl) {
            return (string)$wl['date'];
        }, $nowMs, 'abdo_validate_workout_log');

        $inMeals = is_array($in['meal_entries'] ?? null) ? $in['meal_entries'] : [];
        abdo_upsert_collection($pdo, $uid, 'user_meal_entries', $inMeals, 'log_date', function (array $ml) {
            return (string)$ml['date'];
        }, $nowMs, 'abdo_validate_meal_entry');

        $inWater = is_array($in['water_logs'] ?? null) ? $in['water_logs'] : [];
        if ($inWater) {
            $selW = $pdo->prepare('SELECT updated_ms FROM user_water_logs WHERE user_id = ? AND item_id = ? LIMIT 1');
            $insW = $pdo->prepare('
                INSERT INTO user_water_logs (user_id, item_id, log_date, water_ml, payload, updated_ms, deleted_at)
                VALUES (?, ?, ?, ?, ?, ?, NULL)
                ON DUPLICATE KEY UPDATE
                  log_date = VALUES(log_date),
                  water_ml = VALUES(water_ml),
                  payload = VALUES(payload),
                  updated_ms = VALUES(updated_ms),
                  deleted_at = NULL
            ');
            $wc = 0;
            foreach ($inWater as $wt) {
                if (!is_array($wt) || ++$wc > 2000) break;
                $itemId = abdo_valid_item_id($wt['id'] ?? '');
                if ($itemId === '') continue;
                $wt['id'] = $itemId;
                $wt = abdo_validate_water_log($wt);
                if ($wt === null) continue;
                $upMs = isset($wt['updated_ms']) ? (int)$wt['updated_ms'] : $nowMs;
                if ($upMs <= 0 || $upMs > $nowMs + 86400000) $upMs = $nowMs;
                $wt['updated_ms'] = $upMs;

                $selW->execute([$uid, $itemId]);
                $curMs = $selW->fetchColumn();
                if ($curMs !== false && (int)$curMs > $upMs) continue;

                $json = json_encode($wt, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if ($json === false || strlen($json) > 65535) continue;
                $insW->execute([$uid, $itemId, $wt['date'], (int)$wt['waterMl'], $json, $upMs]);
            }
        }

        $inFoods = is_array($in['custom_foods'] ?? null) ? $in['custom_foods'] : [];
        abdo_upsert_collection($pdo, $uid, 'user_custom_foods', $inFoods, null, null, $nowMs, 'abdo_validate_custom_food');

        $inDel = is_array($in['deleted'] ?? null) ? $in['deleted'] : [];
        $tableMap = [
            'task'    => ['table' => 'user_tasks',            'col' => 'due_date'],
            'plan'    => ['table' => 'user_plans',            'col' => 'plan_date'],
            'lib'     => ['table' => 'user_custom_lib',       'col' => 'category'],
            'routine' => ['table' => 'user_workout_routines', 'col' => 'category'],
            'wlog'    => ['table' => 'user_workout_logs',     'col' => 'log_date'],
            'meal'    => ['table' => 'user_meal_entries',     'col' => 'log_date'],
            'water'   => ['table' => 'user_water_logs',       'col' => 'log_date'],
            'food'    => ['table' => 'user_custom_foods',     'col' => null]
        ];
        $dc = 0;
        foreach ($inDel as $d) {
            if (!is_array($d) || ++$dc > 2000) break;
            $kind = (string)($d['kind'] ?? '');
            $itemId = abdo_valid_item_id($d['id'] ?? '');
            if (!isset($tableMap[$kind]) || $itemId === '') continue;
            $delMs = isset($d['deleted_ms']) ? (int)$d['deleted_ms'] : $nowMs;
            if ($delMs <= 0 || $delMs > $nowMs + 86400000) $delMs = $nowMs;
            $tbl = $tableMap[$kind]['table'];
            $col = $tableMap[$kind]['col'];
            $stChk = $pdo->prepare("SELECT updated_ms FROM {$tbl} WHERE user_id = ? AND item_id = ? LIMIT 1");
            $stChk->execute([$uid, $itemId]);
            $curMs = $stChk->fetchColumn();
            if ($curMs === false) {
                if ($col !== null) {
                    $pdo->prepare("INSERT INTO {$tbl} (user_id, item_id, {$col}, payload, updated_ms, deleted_at) VALUES (?, ?, NULL, '{}', ?, ?)")
                        ->execute([$uid, $itemId, $delMs, $nowDt]);
                } else {
                    $pdo->prepare("INSERT INTO {$tbl} (user_id, item_id, payload, updated_ms, deleted_at) VALUES (?, ?, '{}', ?, ?)")
                        ->execute([$uid, $itemId, $delMs, $nowDt]);
                }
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
                $sanitized = abdo_sanitize_kv_value((string)$k, $val);
                if ($sanitized === null || strlen($sanitized) > 65535) continue;
                $val = $sanitized;
                $upMs = isset($entry['updated_ms']) ? (int)$entry['updated_ms'] : $nowMs;
                if ($upMs <= 0 || $upMs > $nowMs + 86400000) $upMs = $nowMs;
                $selKv->execute([$uid, $k]);
                $curMs = $selKv->fetchColumn();
                if ($curMs !== false && (int)$curMs > $upMs) continue;
                $insKv->execute([$uid, $k, $val, $upMs]);
                if ($k === 'alfatore_lang' && in_array($val, ['en', 'ar', 'ru'], true)) {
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
    $outRoutines = $fetchDelta('user_workout_routines', 'routine');
    $outWlogs = $fetchDelta('user_workout_logs', 'wlog');
    $outMeals = $fetchDelta('user_meal_entries', 'meal');
    $outWater = $fetchDelta('user_water_logs', 'water');
    $outFoods = $fetchDelta('user_custom_foods', 'food');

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
        'workout_routines' => $outRoutines,
        'workout_logs' => $outWlogs,
        'meal_entries' => $outMeals,
        'water_logs' => $outWater,
        'custom_foods' => $outFoods,
        'deleted' => $outDeleted,
        'kv' => $outKv
    ]);
}

