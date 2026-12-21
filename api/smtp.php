<?php
function abdo_smtp_read($fp): array {
    $data = '';
    $code = 0;
    while (($line = fgets($fp, 515)) !== false) {
        $data .= $line;
        if (preg_match('/^(\d{3})([ -])/', $line, $m)) {
            $code = (int)$m[1];
            if ($m[2] === ' ') break;
        } else {
            break;
        }
    }
    return [$code, $data];
}

function abdo_smtp_cmd($fp, string $cmd, array $expectCodes): void {
    fwrite($fp, $cmd . "\r\n");
    [$code, $resp] = abdo_smtp_read($fp);
    if (!in_array($code, $expectCodes, true)) {
        throw new RuntimeException("SMTP error {$code}: " . trim($resp));
    }
}

function abdo_send_email(string $toEmail, string $subject, string $htmlBody): bool {
    abdo_load_config();
    $mode = defined('ABDO_SMTP_MODE') ? ABDO_SMTP_MODE : 'smtp';
    if ($mode === 'log') {
        $logDir = dirname(__DIR__) . '/push/queue';
        if (is_dir($logDir) && is_writable($logDir)) {
            @file_put_contents($logDir . '/mail.log', json_encode([
                't' => gmdate('c'),
                'to' => $toEmail,
                'subject' => $subject
            ]) . "\n", FILE_APPEND);
        }
        return true;
    }

    $host = defined('ABDO_SMTP_HOST') ? ABDO_SMTP_HOST : 'smtp.hostinger.com';
    $port = defined('ABDO_SMTP_PORT') ? (int)ABDO_SMTP_PORT : 465;
    $secure = defined('ABDO_SMTP_SECURE') ? ABDO_SMTP_SECURE : 'ssl';
    $user = defined('ABDO_SMTP_USER') ? ABDO_SMTP_USER : '';
    $pass = defined('ABDO_SMTP_PASS') ? ABDO_SMTP_PASS : '';
    $fromEmail = defined('ABDO_SMTP_FROM_EMAIL') ? ABDO_SMTP_FROM_EMAIL : $user;
    $fromName = defined('ABDO_SMTP_FROM_NAME') ? ABDO_SMTP_FROM_NAME : 'ABDO';

    if ($user === '' || $pass === '') {
        throw new RuntimeException('SMTP credentials are not configured in api/config.php');
    }

    $target = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $ctx = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'SNI_enabled' => true
        ]
    ]);
    $fp = @stream_socket_client($target, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) {
        throw new RuntimeException("SMTP connect failed: {$errstr} ({$errno})");
    }
    stream_set_timeout($fp, 12);

    try {
        [$code, $banner] = abdo_smtp_read($fp);
        if ($code !== 220) {
            throw new RuntimeException('SMTP bad banner: ' . trim($banner));
        }
        $ehloHost = parse_url(defined('ABDO_APP_URL') ? ABDO_APP_URL : 'https://abdoapp.com', PHP_URL_HOST) ?: 'abdoapp.com';
        abdo_smtp_cmd($fp, 'EHLO ' . $ehloHost, [250]);

        if ($secure === 'tls') {
            abdo_smtp_cmd($fp, 'STARTTLS', [220]);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('STARTTLS negotiation failed');
            }
            abdo_smtp_cmd($fp, 'EHLO ' . $ehloHost, [250]);
        }

        abdo_smtp_cmd($fp, 'AUTH LOGIN', [334]);
        abdo_smtp_cmd($fp, base64_encode($user), [334]);
        abdo_smtp_cmd($fp, base64_encode($pass), [235]);

        abdo_smtp_cmd($fp, "MAIL FROM:<{$fromEmail}>", [250]);
        abdo_smtp_cmd($fp, "RCPT TO:<{$toEmail}>", [250, 251]);
        abdo_smtp_cmd($fp, 'DATA', [354]);

        $encName = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
        $encSubj = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $msgId = '<' . bin2hex(random_bytes(12)) . '@' . $ehloHost . '>';
        $headers = [
            'Date: ' . date('r'),
            "From: {$encName} <{$fromEmail}>",
            "To: <{$toEmail}>",
            "Subject: {$encSubj}",
            "Message-ID: {$msgId}",
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64'
        ];
        $bodyB64 = rtrim(chunk_split(base64_encode($htmlBody), 76, "\r\n"));
        $rawMsg = implode("\r\n", $headers) . "\r\n\r\n" . $bodyB64 . "\r\n.";
        abdo_smtp_cmd($fp, $rawMsg, [250]);
        @fwrite($fp, "QUIT\r\n");
    } finally {
        @fclose($fp);
    }
    return true;
}

function abdo_send_code_email(string $email, string $code, string $purpose, string $lang = 'en'): void {
    $isReset = ($purpose === 'reset');
    if ($lang === 'ar') {
        $subject = $isReset ? "رمز إعادة تعيين كلمة المرور: {$code} — عبده" : "رمز تأكيد حسابك: {$code} — عبده";
    } elseif ($lang === 'ru') {
        $subject = $isReset ? "Код сброса пароля ABDO: {$code}" : "Код подтверждения ABDO: {$code}";
    } else {
        $subject = $isReset ? "{$code} is your ABDO password reset code" : "{$code} is your ABDO verification code";
    }

    $titleEn = $isReset ? 'Reset Your Password' : 'Verify Your Email';
    $titleAr = $isReset ? 'إعادة تعيين كلمة المرور' : 'تأكيد البريد الإلكتروني';
    $titleRu = $isReset ? 'Сброс пароля' : 'Подтверждение почты';
    $descEn = $isReset
        ? 'Enter this 6-digit code in ABDO to set a new password. Valid for 15 minutes.'
        : 'Enter this 6-digit code in ABDO to activate your account and sync your data. Valid for 15 minutes.';
    $descAr = $isReset
        ? 'أدخل هذا الرمز المكون من 6 أرقام في تطبيق عبده لتعيين كلمة مرور جديدة. صالح لمدة 15 دقيقة.'
        : 'أدخل هذا الرمز المكون من 6 أرقام في تطبيق عبده لتفعيل حسابك ومزامنة بياناتك. صالح لمدة 15 دقيقة.';
    $descRu = $isReset
        ? 'Введите этот 6-значный код в приложении ABDO, чтобы задать новый пароль. Код действует 15 минут.'
        : 'Введите этот 6-значный код в приложении ABDO, чтобы активировать аккаунт и синхронизировать данные. Код действует 15 минут.';

    $safeCode = htmlspecialchars($code, ENT_QUOTES, 'UTF-8');
    if ($lang === 'ru') {
        $headingHtml = "{$titleRu} · {$titleEn}";
        $bodyHtml = "<p style=\"margin:0 0 12px;font-size:14px;line-height:1.6;color:#4b5563;text-align:center;\">{$descRu}</p>"
            . "<p style=\"margin:0 0 20px;font-size:13px;line-height:1.6;color:#6b7280;text-align:center;\">{$descEn}</p>";
        $footerHtml = 'Если вы не запрашивали это письмо, просто проигнорируйте его.<br>If you did not request this email, you can safely ignore it.';
    } else {
        $headingHtml = "{$titleEn} · {$titleAr}";
        $bodyHtml = "<p style=\"margin:0 0 12px;font-size:14px;line-height:1.6;color:#4b5563;text-align:center;\">{$descEn}</p>"
            . "<p dir=\"rtl\" style=\"margin:0 0 20px;font-size:14px;line-height:1.7;color:#4b5563;text-align:center;\">{$descAr}</p>";
        $footerHtml = 'If you did not request this email, you can safely ignore it.<br>إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة بأمان.';
    }

    $html = <<<HTML
<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <div style="max-width:460px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #e5e7eb;">
    <div style="text-align:center;margin-bottom:20px;">
      <div style="display:inline-block;background:#2563eb;color:#ffffff;font-weight:800;font-size:18px;padding:8px 18px;border-radius:999px;">ABDO · عبده</div>
    </div>
    <h2 style="margin:0 0 8px;font-size:20px;text-align:center;color:#111827;">{$headingHtml}</h2>
    {$bodyHtml}
    <div style="background:#eff6ff;border:2px dashed #3b82f6;border-radius:12px;padding:16px;text-align:center;margin-bottom:20px;">
      <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#1d4ed8;font-family:monospace;">{$safeCode}</span>
    </div>
    <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">{$footerHtml}</p>
  </div>
</body>
</html>
HTML;

    abdo_send_email($email, $subject, $html);
}
