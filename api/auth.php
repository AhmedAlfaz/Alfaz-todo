<?php
function abdo_clean_email(string $raw): string {
    $email = strtolower(trim($raw));
    if ($email === '' || strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        api_error('invalid_email', 'Please enter a valid email address.', 400);
    }
    return $email;
}

function abdo_validate_password(string $pass): void {
    if (strlen($pass) < 8 || strlen($pass) > 128) {
        api_error('weak_password', 'Password must be at least 8 characters.', 400);
    }
}

function abdo_clean_lang(mixed $raw): string {
    $l = is_string($raw) ? strtolower(trim($raw)) : 'en';
    return in_array($l, ['en', 'ar', 'ru'], true) ? $l : 'en';
}

function abdo_ensure_entitlement(PDO $pdo, int $userId): void {
    $now = api_now();
    $st = $pdo->prepare("INSERT IGNORE INTO entitlements (user_id, plan_tier, status, source, updated_at) VALUES (?, 'free', 'active', 'system', ?)");
    $st->execute([$userId, $now]);
}

function abdo_issue_email_code(PDO $pdo, string $email, string $purpose, string $lang): void {
    api_rate_limit($pdo, "code:{$purpose}:{$email}", 5, 3600);
    api_rate_limit($pdo, "code_ip:" . api_client_ip(), 15, 3600);

    $recent = $pdo->prepare('SELECT created_at FROM email_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1');
    $recent->execute([$email, $purpose]);
    $last = $recent->fetchColumn();
    if ($last && (time() - strtotime($last . ' UTC')) < 45) {
        api_error('cooldown', 'Please wait 45 seconds before requesting a new code.', 429);
    }

    $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $hash = hash('sha256', $email . ':' . $purpose . ':' . $code);
    $now = api_now();
    $exp = gmdate('Y-m-d H:i:s', time() + 900);

    $ins = $pdo->prepare('INSERT INTO email_codes (email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)');
    $ins->execute([$email, $purpose, $hash, $exp, $now]);

    try {
        abdo_send_code_email($email, $code, $purpose, $lang);
    } catch (Throwable $e) {
        api_error('mail_failed', 'Could not send verification email. Please check email settings.', 502);
    }
}

function abdo_consume_email_code(PDO $pdo, string $email, string $purpose, string $code): void {
    $code = preg_replace('/\D+/', '', $code);
    if (strlen($code) !== 6) {
        api_error('invalid_code', 'Please enter the 6-digit code.', 400);
    }
    $now = api_now();
    $st = $pdo->prepare('SELECT * FROM email_codes WHERE email = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1');
    $st->execute([$email, $purpose, $now]);
    $row = $st->fetch();
    if (!$row) {
        api_error('code_expired', 'Code expired or not found. Request a new code.', 400);
    }
    if ((int)$row['attempts'] >= 5) {
        api_error('code_locked', 'Too many wrong attempts. Request a new code.', 429);
    }
    $expected = hash('sha256', $email . ':' . $purpose . ':' . $code);
    if (!hash_equals((string)$row['code_hash'], $expected)) {
        $pdo->prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?')->execute([(int)$row['id']]);
        api_error('wrong_code', 'Incorrect verification code.', 400);
    }
    $pdo->prepare('UPDATE email_codes SET used_at = ? WHERE id = ?')->execute([$now, (int)$row['id']]);
}

function handle_register(PDO $pdo, array $in): never {
    api_rate_limit($pdo, 'reg_ip:' . api_client_ip(), 12, 3600);
    $email = abdo_clean_email((string)($in['email'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $name = abdo_cut(trim((string)($in['name'] ?? '')), 120);
    $lang = abdo_clean_lang($in['lang'] ?? 'en');
    abdo_validate_password($pass);

    $st = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    $existing = $st->fetch();
    $now = api_now();
    $hash = password_hash($pass, PASSWORD_DEFAULT);

    if ($existing) {
        if (!empty($existing['email_verified_at'])) {
            api_error('email_exists', 'An account with this email already exists. Please sign in.', 409);
        }
        $upd = $pdo->prepare('UPDATE users SET password_hash = ?, display_name = ?, lang = ?, updated_at = ? WHERE id = ?');
        $upd->execute([$hash, $name !== '' ? $name : $existing['display_name'], $lang, $now, (int)$existing['id']]);
    } else {
        $pubId = api_uuid4();
        if ($name === '') {
            $name = explode('@', $email)[0];
        }
        $ins = $pdo->prepare('INSERT INTO users (public_id, email, password_hash, display_name, lang, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $ins->execute([$pubId, $email, $hash, $name, $lang, $now, $now]);
    }

    abdo_issue_email_code($pdo, $email, 'verify', $lang);
    api_json([
        'ok' => true,
        'needs_verification' => true,
        'email' => $email
    ]);
}

function handle_verify_email(PDO $pdo, array $in): never {
    $email = abdo_clean_email((string)($in['email'] ?? ''));
    $code = (string)($in['code'] ?? '');
    $device = (string)($in['device'] ?? '');

    abdo_consume_email_code($pdo, $email, 'verify', $code);

    $st = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u) {
        api_error('user_not_found', 'Account not found.', 404);
    }
    $now = api_now();
    $pdo->prepare('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?')
        ->execute([$now, $now, (int)$u['id']]);
    $u['email_verified_at'] = $u['email_verified_at'] ?: $now;

    $pdo->prepare("INSERT IGNORE INTO user_identities (user_id, provider, provider_sub, email, created_at) VALUES (?, 'email', ?, ?, ?)")
        ->execute([(int)$u['id'], $email, $email, $now]);
    abdo_ensure_entitlement($pdo, (int)$u['id']);

    $token = api_issue_session($pdo, (int)$u['id'], $device);
    api_json([
        'ok' => true,
        'token' => $token,
        'user' => api_user_payload($pdo, $u)
    ]);
}

function handle_resend_code(PDO $pdo, array $in): never {
    $email = abdo_clean_email((string)($in['email'] ?? ''));
    $purpose = (($in['purpose'] ?? 'verify') === 'reset') ? 'reset' : 'verify';
    $lang = abdo_clean_lang($in['lang'] ?? 'en');

    $st = $pdo->prepare('SELECT id, email_verified_at FROM users WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u) {
        api_json(['ok' => true]);
    }
    if ($purpose === 'verify' && !empty($u['email_verified_at'])) {
        api_error('already_verified', 'Email is already verified. Please sign in.', 400);
    }
    abdo_issue_email_code($pdo, $email, $purpose, $lang);
    api_json(['ok' => true]);
}

function handle_login(PDO $pdo, array $in): never {
    $email = abdo_clean_email((string)($in['email'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $device = (string)($in['device'] ?? '');
    $lang = abdo_clean_lang($in['lang'] ?? 'en');

    api_rate_limit($pdo, "login:{$email}:" . api_client_ip(), 10, 900);

    $st = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    $u = $st->fetch();

    if (!$u || empty($u['password_hash']) || !password_verify($pass, (string)$u['password_hash'])) {
        api_error('invalid_credentials', 'Invalid email or password.', 401);
    }
    if (empty($u['email_verified_at'])) {
        abdo_issue_email_code($pdo, $email, 'verify', $lang);
        api_error('unverified', 'Please verify your email with the 6-digit code we just sent.', 403, ['email' => $email]);
    }
    abdo_ensure_entitlement($pdo, (int)$u['id']);
    $token = api_issue_session($pdo, (int)$u['id'], $device);
    api_json([
        'ok' => true,
        'token' => $token,
        'user' => api_user_payload($pdo, $u)
    ]);
}

function handle_forgot_password(PDO $pdo, array $in): never {
    $email = abdo_clean_email((string)($in['email'] ?? ''));
    $lang = abdo_clean_lang($in['lang'] ?? 'en');
    api_rate_limit($pdo, 'forgot_ip:' . api_client_ip(), 10, 3600);

    $st = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    if ($st->fetch()) {
        abdo_issue_email_code($pdo, $email, 'reset', $lang);
    }
    api_json(['ok' => true]);
}

function handle_reset_password(PDO $pdo, array $in): never {
    $email = abdo_clean_email((string)($in['email'] ?? ''));
    $code = (string)($in['code'] ?? '');
    $newPass = (string)($in['new_password'] ?? '');
    $device = (string)($in['device'] ?? '');
    abdo_validate_password($newPass);

    abdo_consume_email_code($pdo, $email, 'reset', $code);

    $st = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u) {
        api_error('user_not_found', 'Account not found.', 404);
    }

    $now = api_now();
    $hash = password_hash($newPass, PASSWORD_DEFAULT);
    $pdo->prepare('UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?')
        ->execute([$hash, $now, $now, (int)$u['id']]);
    $pdo->prepare('DELETE FROM user_sessions WHERE user_id = ?')->execute([(int)$u['id']]);

    $u['email_verified_at'] = $u['email_verified_at'] ?: $now;
    abdo_ensure_entitlement($pdo, (int)$u['id']);
    $token = api_issue_session($pdo, (int)$u['id'], $device);

    api_json([
        'ok' => true,
        'token' => $token,
        'user' => api_user_payload($pdo, $u)
    ]);
}

function abdo_finish_oauth(PDO $pdo, string $provider, string $sub, string $email, string $name, string $lang, string $device): never {
    $now = api_now();
    $st = $pdo->prepare('SELECT u.* FROM user_identities i JOIN users u ON u.id = i.user_id WHERE i.provider = ? AND i.provider_sub = ? LIMIT 1');
    $st->execute([$provider, $sub]);
    $u = $st->fetch();

    if (!$u && $email !== '') {
        $st2 = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $st2->execute([$email]);
        $u = $st2->fetch();
    }

    $isNewUser = false;
    if (!$u) {
        $isNewUser = true;
        if ($email === '') {
            api_error('email_required', 'Could not retrieve email from provider.', 400);
        }
        $pubId = api_uuid4();
        $disp = $name !== '' ? abdo_cut($name, 120) : explode('@', $email)[0];
        $ins = $pdo->prepare('INSERT INTO users (public_id, email, password_hash, display_name, email_verified_at, lang, created_at, updated_at) VALUES (?, ?, NULL, ?, ?, ?, ?, ?)');
        $ins->execute([$pubId, $email, $disp, $now, $lang, $now, $now]);
        $uid = (int)$pdo->lastInsertId();
        $st3 = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $st3->execute([$uid]);
        $u = $st3->fetch();
    } else {
        if (empty($u['email_verified_at'])) {
            $pdo->prepare('UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?')
                ->execute([$now, $now, (int)$u['id']]);
            $u['email_verified_at'] = $now;
        }
    }

    $pdo->prepare('INSERT IGNORE INTO user_identities (user_id, provider, provider_sub, email, created_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([(int)$u['id'], $provider, $sub, $email ?: $u['email'], $now]);
    abdo_ensure_entitlement($pdo, (int)$u['id']);

    $token = api_issue_session($pdo, (int)$u['id'], $device);
    api_json([
        'ok' => true,
        'token' => $token,
        'user' => api_user_payload($pdo, $u),
        'is_new_user' => $isNewUser
    ]);
}

function handle_oauth_google(PDO $pdo, array $in): never {
    api_rate_limit($pdo, 'oauth_ip:' . api_client_ip(), 20, 900);
    $info = abdo_verify_google_token((string)($in['id_token'] ?? ''));
    $lang = abdo_clean_lang($in['lang'] ?? 'en');
    $device = (string)($in['device'] ?? '');
    abdo_finish_oauth($pdo, 'google', $info['sub'], $info['email'], $info['name'], $lang, $device);
}

function handle_oauth_apple(PDO $pdo, array $in): never {
    api_rate_limit($pdo, 'oauth_ip:' . api_client_ip(), 20, 900);
    $info = abdo_verify_apple_token((string)($in['id_token'] ?? ''));
    $name = trim((string)($in['name'] ?? ''));
    $lang = abdo_clean_lang($in['lang'] ?? 'en');
    $device = (string)($in['device'] ?? '');
    abdo_finish_oauth($pdo, 'apple', $info['sub'], $info['email'], $name, $lang, $device);
}

function handle_me(PDO $pdo): never {
    $u = api_require_user($pdo);
    api_json([
        'ok' => true,
        'user' => api_user_payload($pdo, $u)
    ]);
}

function handle_logout(PDO $pdo): never {
    $raw = api_bearer_token();
    if ($raw !== '') {
        $pdo->prepare('DELETE FROM user_sessions WHERE token_hash = ?')->execute([hash('sha256', $raw)]);
    }
    api_json(['ok' => true]);
}

function handle_delete_account(PDO $pdo, array $in): never {
    $u = api_require_user($pdo);
    if (($in['confirm'] ?? '') !== 'DELETE') {
        api_error('confirm_required', 'Confirmation required to delete account.', 400);
    }
    $uid = (int)$u['id'];
    $email = (string)$u['email'];
    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM user_tasks WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_plans WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_custom_lib WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_workout_routines WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_workout_logs WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_meal_entries WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_water_logs WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_custom_foods WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_kv WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM group_members WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM entitlements WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_identities WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM user_sessions WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('DELETE FROM email_codes WHERE email = ?')->execute([$email]);
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$uid]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        api_error('delete_failed', 'Failed to delete account.', 500);
    }
    api_json(['ok' => true]);
}
