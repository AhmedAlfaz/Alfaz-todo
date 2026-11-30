<?php
function abdo_b64url_decode(string $in): string {
    $rem = strlen($in) % 4;
    if ($rem) $in .= str_repeat('=', 4 - $rem);
    $dec = base64_decode(strtr($in, '-_', '+/'), true);
    return $dec === false ? '' : $dec;
}

function abdo_asn1_len(int $len): string {
    if ($len < 0x80) return chr($len);
    $bytes = '';
    while ($len > 0) {
        $bytes = chr($len & 0xff) . $bytes;
        $len >>= 8;
    }
    return chr(0x80 | strlen($bytes)) . $bytes;
}

function abdo_asn1_int(string $bin): string {
    $bin = ltrim($bin, "\x00");
    if ($bin === '') $bin = "\x00";
    if ((ord($bin[0]) & 0x80) !== 0) {
        $bin = "\x00" . $bin;
    }
    return "\x02" . abdo_asn1_len(strlen($bin)) . $bin;
}

function abdo_jwk_rsa_to_pem(string $nB64, string $eB64): string {
    $n = abdo_b64url_decode($nB64);
    $e = abdo_b64url_decode($eB64);
    if ($n === '' || $e === '') {
        throw new RuntimeException('Invalid RSA JWK parameters');
    }
    $rsaPubKey = abdo_asn1_int($n) . abdo_asn1_int($e);
    $rsaSeq = "\x30" . abdo_asn1_len(strlen($rsaPubKey)) . $rsaPubKey;
    $bitString = "\x03" . abdo_asn1_len(strlen($rsaSeq) + 1) . "\x00" . $rsaSeq;
    $algOid = "\x30\x0d\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00";
    $spki = "\x30" . abdo_asn1_len(strlen($algOid . $bitString)) . $algOid . $bitString;
    return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spki), 64, "\n") . "-----END PUBLIC KEY-----\n";
}

function abdo_http_get_json(string $url): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true
    ]);
    $raw = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code < 200 || $code >= 300 || !$raw) {
        throw new RuntimeException('OAuth provider verification HTTP ' . $code);
    }
    $json = json_decode((string)$raw, true);
    return is_array($json) ? $json : [];
}

function abdo_verify_google_token(string $idToken): array {
    $clientId = defined('ABDO_GOOGLE_CLIENT_ID') ? trim(ABDO_GOOGLE_CLIENT_ID) : '';
    if ($clientId === '') {
        api_error('oauth_unconfigured', 'Google Sign-In is not configured on the server yet.', 503);
    }
    if ($idToken === '' || strlen($idToken) > 4096) {
        api_error('invalid_token', 'Invalid Google credential.', 400);
    }
    try {
        $info = abdo_http_get_json('https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($idToken));
    } catch (Throwable $e) {
        api_error('invalid_token', 'Could not verify Google token.', 401);
    }
    $allowedAuds = array_filter(array_map('trim', explode(',', $clientId)));
    $aud = (string)($info['aud'] ?? '');
    $iss = (string)($info['iss'] ?? '');
    $exp = (int)($info['exp'] ?? 0);
    $verified = ($info['email_verified'] ?? '') === 'true' || ($info['email_verified'] ?? false) === true;
    $sub = (string)($info['sub'] ?? '');
    $email = strtolower(trim((string)($info['email'] ?? '')));

    if (!$sub || !$email || !$verified || !in_array($aud, $allowedAuds, true)) {
        api_error('invalid_token', 'Google token validation failed.', 401);
    }
    if (!in_array($iss, ['accounts.google.com', 'https://accounts.google.com'], true) || $exp < time()) {
        api_error('invalid_token', 'Google token expired or invalid issuer.', 401);
    }
    return [
        'sub' => $sub,
        'email' => $email,
        'name' => trim((string)($info['name'] ?? ''))
    ];
}

function abdo_verify_apple_token(string $idToken): array {
    $clientIdsRaw = defined('ABDO_APPLE_CLIENT_ID') ? trim(ABDO_APPLE_CLIENT_ID) : '';
    if ($clientIdsRaw === '') {
        api_error('oauth_unconfigured', 'Apple Sign-In is not configured on the server yet.', 503);
    }
    $parts = explode('.', $idToken);
    if (count($parts) !== 3) {
        api_error('invalid_token', 'Malformed Apple identity token.', 400);
    }
    [$h64, $p64, $s64] = $parts;
    $hdr = json_decode(abdo_b64url_decode($h64), true);
    $claims = json_decode(abdo_b64url_decode($p64), true);
    $sig = abdo_b64url_decode($s64);
    if (!is_array($hdr) || !is_array($claims) || $sig === '' || ($hdr['alg'] ?? '') !== 'RS256' || empty($hdr['kid'])) {
        api_error('invalid_token', 'Unsupported Apple token header.', 401);
    }
    try {
        $jwks = abdo_http_get_json('https://appleid.apple.com/auth/keys');
    } catch (Throwable $e) {
        api_error('invalid_token', 'Could not load Apple signing keys.', 503);
    }
    $matchedKey = null;
    foreach (($jwks['keys'] ?? []) as $k) {
        if (($k['kid'] ?? '') === $hdr['kid']) {
            $matchedKey = $k;
            break;
        }
    }
    if (!$matchedKey || empty($matchedKey['n']) || empty($matchedKey['e'])) {
        api_error('invalid_token', 'Matching Apple public key not found.', 401);
    }
    $pem = abdo_jwk_rsa_to_pem((string)$matchedKey['n'], (string)$matchedKey['e']);
    $ok = openssl_verify($h64 . '.' . $p64, $sig, $pem, OPENSSL_ALGO_SHA256);
    if ($ok !== 1) {
        api_error('invalid_token', 'Apple token signature invalid.', 401);
    }
    $allowedAuds = array_filter(array_map('trim', explode(',', $clientIdsRaw)));
    $aud = (string)($claims['aud'] ?? '');
    $iss = (string)($claims['iss'] ?? '');
    $exp = (int)($claims['exp'] ?? 0);
    $sub = (string)($claims['sub'] ?? '');
    if ($iss !== 'https://appleid.apple.com' || !in_array($aud, $allowedAuds, true) || $exp < time() || $sub === '') {
        api_error('invalid_token', 'Apple token claims rejected.', 401);
    }
    $email = isset($claims['email']) ? strtolower(trim((string)$claims['email'])) : '';
    return [
        'sub' => $sub,
        'email' => $email
    ];
}
