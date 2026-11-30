<?php
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/smtp.php';
require_once __DIR__ . '/oauth.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/sync.php';

abdo_cors();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$rawBody = file_get_contents('php://input');
$in = [];
if ($rawBody !== false && $rawBody !== '') {
    $parsed = json_decode($rawBody, true);
    if (is_array($parsed)) {
        $in = $parsed;
    }
}
$action = (string)($in['action'] ?? $_GET['action'] ?? '');

if ($action === 'health') {
    $hasCfg = abdo_load_config();
    $dbOk = false;
    if ($hasCfg && defined('ABDO_DB_PASS') && ABDO_DB_PASS !== '') {
        try {
            api_db();
            $dbOk = true;
        } catch (Throwable $e) {
            $dbOk = false;
        }
    }
    api_json([
        'ok' => true,
        'configured' => $hasCfg,
        'db' => $dbOk,
        'smtp_configured' => defined('ABDO_SMTP_PASS') && ABDO_SMTP_PASS !== '',
        'google_client_id' => defined('ABDO_GOOGLE_CLIENT_ID') ? ABDO_GOOGLE_CLIENT_ID : '',
        'apple_client_id' => defined('ABDO_APPLE_CLIENT_ID') ? ABDO_APPLE_CLIENT_ID : ''
    ]);
}

if ($method !== 'POST') {
    api_error('method_not_allowed', 'POST required.', 405);
}

$pdo = api_db();

switch ($action) {
    case 'register':
        handle_register($pdo, $in);
    case 'verify_email':
        handle_verify_email($pdo, $in);
    case 'resend_code':
        handle_resend_code($pdo, $in);
    case 'login':
        handle_login($pdo, $in);
    case 'forgot_password':
        handle_forgot_password($pdo, $in);
    case 'reset_password':
        handle_reset_password($pdo, $in);
    case 'oauth_google':
        handle_oauth_google($pdo, $in);
    case 'oauth_apple':
        handle_oauth_apple($pdo, $in);
    case 'me':
        handle_me($pdo);
    case 'logout':
        handle_logout($pdo);
    case 'delete_account':
        handle_delete_account($pdo, $in);
    case 'sync':
        handle_sync($pdo, $in);
    default:
        api_error('unknown_action', 'Unknown API action.', 400);
}
