<?php
function abdo_load_config(): bool {
    static $loaded = null;
    if ($loaded !== null) return $loaded;
    $env = getenv('ABDO_API_CONFIG');
    if ($env && is_readable($env)) {
        require_once $env;
        $loaded = true;
        return true;
    }
    $real = __DIR__ . '/config.php';
    if (is_readable($real)) {
        require_once $real;
        $loaded = true;
        return true;
    }
    require_once __DIR__ . '/config.example.php';
    $loaded = false;
    return false;
}

function abdo_cors(): void {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = [
        'https://abdoapp.com',
        'https://www.abdoapp.com',
        'capacitor://localhost',
        'https://localhost',
        'http://localhost'
    ];
    if ($origin && in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
    }
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function api_json(array $payload, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function api_error(string $errorCode, string $message, int $status = 400, array $extra = []): never {
    api_json(array_merge([
        'ok' => false,
        'error_code' => $errorCode,
        'error' => $message
    ], $extra), $status);
}

function api_db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    abdo_load_config();
    if (!defined('ABDO_DB_PASS') || ABDO_DB_PASS === '') {
        api_error('server_unconfigured', 'Server database is not configured yet (api/config.php missing).', 503);
    }
    $host = defined('ABDO_DB_HOST') ? ABDO_DB_HOST : '127.0.0.1';
    $port = defined('ABDO_DB_PORT') ? (int)ABDO_DB_PORT : 3306;
    $name = defined('ABDO_DB_NAME') ? ABDO_DB_NAME : '';
    $user = defined('ABDO_DB_USER') ? ABDO_DB_USER : '';
    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
    try {
        $pdo = new PDO($dsn, $user, ABDO_DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]);
    } catch (Throwable $e) {
        api_error('db_connect_failed', 'Database connection failed.', 503);
    }
    abdo_ensure_schema($pdo);
    return $pdo;
}

function abdo_ensure_schema(PDO $pdo): void {
    $hasUsers = $pdo->query("SHOW TABLES LIKE 'users'")->fetchColumn();
    $hasWellness = $pdo->query("SHOW TABLES LIKE 'user_custom_foods'")->fetchColumn();
    if ($hasUsers && $hasWellness) return;
    $sqlFile = __DIR__ . '/schema.sql';
    if (!is_readable($sqlFile)) return;
    $sql = file_get_contents($sqlFile);
    $statements = array_filter(array_map('trim', explode(';', (string)$sql)));
    foreach ($statements as $stmt) {
        if ($stmt !== '') {
            $pdo->exec($stmt);
        }
    }
}

function api_uuid4(): string {
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

function api_now(): string {
    return gmdate('Y-m-d H:i:s');
}

function api_now_ms(): int {
    return (int)round(microtime(true) * 1000);
}

function api_client_ip(): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    return substr((string)$ip, 0, 45);
}

function api_rate_limit(PDO $pdo, string $key, int $maxHits, int $windowSec): void {
    $now = time();
    $rk = substr(hash('sha256', $key), 0, 64);
    $st = $pdo->prepare('SELECT hits, window_start FROM rate_limits WHERE rate_key = ?');
    $st->execute([$rk]);
    $row = $st->fetch();
    if (!$row || ($now - (int)$row['window_start']) >= $windowSec) {
        $up = $pdo->prepare('INSERT INTO rate_limits (rate_key, hits, window_start) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE hits = 1, window_start = VALUES(window_start)');
        $up->execute([$rk, $now]);
        return;
    }
    if ((int)$row['hits'] >= $maxHits) {
        api_error('rate_limited', 'Too many attempts. Please wait a moment and try again.', 429);
    }
    $inc = $pdo->prepare('UPDATE rate_limits SET hits = hits + 1 WHERE rate_key = ?');
    $inc->execute([$rk]);
}

function api_bearer_token(): string {
    $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+([A-Za-f0-9]{40,128})$/i', trim((string)$hdr), $m)) {
        return strtolower($m[1]);
    }
    return '';
}

function api_user_payload(PDO $pdo, array $u): array {
    $st = $pdo->prepare('SELECT plan_tier, status, expires_at FROM entitlements WHERE user_id = ?');
    $st->execute([(int)$u['id']]);
    $ent = $st->fetch();
    $tier = 'free';
    if ($ent && $ent['status'] === 'active') {
        if (empty($ent['expires_at']) || strtotime($ent['expires_at'] . ' UTC') > time()) {
            $tier = (string)$ent['plan_tier'];
        }
    }
    return [
        'uid' => (string)$u['public_id'],
        'email' => (string)$u['email'],
        'name' => (string)$u['display_name'],
        'lang' => (string)$u['lang'],
        'tier' => $tier,
        'verified' => !empty($u['email_verified_at'])
    ];
}

function abdo_cut(string $s, int $limit): string {
    if ($limit <= 0) return '';
    if (function_exists('mb_substr')) return mb_substr($s, 0, $limit, 'UTF-8');
    $chunks = preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY);
    return $chunks === false ? substr($s, 0, $limit) : implode('', array_slice($chunks, 0, $limit));
}

function api_issue_session(PDO $pdo, int $userId, string $device = ''): string {
    $raw = bin2hex(random_bytes(32));
    $hash = hash('sha256', $raw);
    $now = api_now();
    $exp = gmdate('Y-m-d H:i:s', time() + 90 * 86400);
    $dev = abdo_cut(trim($device), 120);
    $st = $pdo->prepare('INSERT INTO user_sessions (user_id, token_hash, device_label, ip_addr, expires_at, last_used_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $st->execute([$userId, $hash, $dev, api_client_ip(), $exp, $now, $now]);
    return $raw;
}

function api_require_user(PDO $pdo): array {
    $raw = api_bearer_token();
    if ($raw === '') {
        api_error('unauthorized', 'Authentication required.', 401);
    }
    $hash = hash('sha256', $raw);
    $now = api_now();
    $st = $pdo->prepare('
        SELECT u.*, s.id AS session_id
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ?
        LIMIT 1
    ');
    $st->execute([$hash, $now]);
    $u = $st->fetch();
    if (!$u) {
        api_error('unauthorized', 'Session expired. Please sign in again.', 401);
    }
    $newExp = gmdate('Y-m-d H:i:s', time() + 90 * 86400);
    $upd = $pdo->prepare('UPDATE user_sessions SET last_used_at = ?, expires_at = ? WHERE id = ?');
    $upd->execute([$now, $newExp, (int)$u['session_id']]);
    return $u;
}
