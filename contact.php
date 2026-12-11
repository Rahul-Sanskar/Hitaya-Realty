<?php
/**
 * Hitaya Realty — Hero Industrial Park – 3 Enquiry Handler
 * Configured for Hostinger Email (sales@hitayarealty.com).
 *
 * RECOMMENDED HOSTINGER SMTP SETUP (survives Git auto-deploys):
 *   Create a file named `mail-config.php` inside `public_html/` on Hostinger:
 *
 *   <?php
 *   return [
 *       'host'     => 'smtp.hostinger.com',
 *       'port'     => 465,
 *       'secure'   => 'ssl',
 *       'username' => 'sales@hitayarealty.com',
 *       'password' => 'YOUR_HOSTINGER_MAILBOX_PASSWORD',
 *   ];
 *
 *   (Or set SMTP_PASSWORD via .env / Hostinger environment variables.)
 */

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

/* -------------------------------------------------------------------------- *
 *  Load optional local config (mail-config.php or .env) — gitignored!
 *  Checks both public_html/ and one directory above public_html/.
 * -------------------------------------------------------------------------- */
$fileConfig = [];
foreach ([__DIR__ . '/mail-config.php', dirname(__DIR__) . '/mail-config.php'] as $cfgPath) {
    if (is_file($cfgPath)) {
        $loaded = @include $cfgPath;
        if (is_array($loaded)) {
            $fileConfig = $loaded;
            break;
        }
    }
}

foreach ([__DIR__ . '/.env', dirname(__DIR__) . '/.env'] as $envPath) {
    if (is_file($envPath)) {
        $lines = @file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (is_array($lines)) {
            foreach ($lines as $line) {
                $line = trim($line);
                if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) continue;
                list($k, $v) = explode('=', $line, 2);
                $k = trim($k);
                $v = trim($v, " \t\n\r\0\x0B\"'");
                if ($k !== '' && getenv($k) === false) {
                    @putenv("$k=$v");
                    $_ENV[$k] = $v;
                }
            }
        }
    }
}

function cfg(string $envKey, string $fileKey, string $default = ''): string {
    global $fileConfig;
    if (isset($fileConfig[$fileKey]) && (string)$fileConfig[$fileKey] !== '') {
        return (string)$fileConfig[$fileKey];
    }
    $env = getenv($envKey);
    if ($env !== false && $env !== '') {
        return (string)$env;
    }
    return $default;
}

/* -------------------------------------------------------------------------- *
 *  HOSTINGER MAIL CONFIG
 * -------------------------------------------------------------------------- */
$recipient = cfg('ENQUIRY_RECIPIENT', 'recipient', 'sales@hitayarealty.com');

$smtp = [
    'host'     => cfg('SMTP_HOST',     'host',     'smtp.hostinger.com'),
    'port'     => (int)cfg('SMTP_PORT','port',     '465'),
    'username' => cfg('SMTP_USERNAME', 'username', 'sales@hitayarealty.com'),
    'password' => cfg('SMTP_PASSWORD', 'password', ''),
    'secure'   => cfg('SMTP_SECURE',   'secure',   'ssl'),
];

$fromEmail = cfg('SMTP_FROM_EMAIL', 'from_email', 'sales@hitayarealty.com');
$fromName  = cfg('SMTP_FROM_NAME',  'from_name',  'Hitaya Realty Website Enquiries');

/* -------------------------------------------------------------------------- *
 *  Logging & Response Helpers
 * -------------------------------------------------------------------------- */
$logDir        = __DIR__ . '/logs';
$submissionDir = $logDir . '/submissions';
foreach ([$logDir, $submissionDir] as $d) {
    if (!is_dir($d)) { @mkdir($d, 0755, true); }
}
$logFile = $logDir . '/enquiries.log';

function logEntry(string $level, string $msg): void {
    global $logFile;
    $line = '[' . date('c') . '] [' . $level . '] ' . preg_replace('/\s+/', ' ', trim($msg)) . PHP_EOL;
    @file_put_contents($logFile, $line, FILE_APPEND | LOCK_EX);
    @error_log('[HitayaEnquiry ' . $level . '] ' . $msg);
}

$returnTo  = (isset($_POST['return_to']) && $_POST['return_to'] === 'contact.html') ? 'contact.html' : 'index.html';
$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function respond(bool $ok, string $message = '', array $extra = []): void {
    global $returnTo, $wantsJson;
    if ($wantsJson) {
        header('Content-Type: application/json; charset=UTF-8');
        http_response_code($ok ? 200 : 500);
        echo json_encode(array_merge(['ok' => $ok, 'message' => $message], $extra));
        exit;
    }
    header('Location: ' . $returnTo . '?' . ($ok ? 'sent' : 'error') . '=1#enquire');
    exit;
}

/* -------------------------------------------------------------------------- *
 *  Transport 1 — Zero-dependency Native PHP SMTP Client (Hostinger SSL/TLS)
 * -------------------------------------------------------------------------- */
function smtpReadResponse($fp): string {
    $data = '';
    while (!feof($fp)) {
        $line = fgets($fp, 515);
        if ($line === false) break;
        $data .= $line;
        if (isset($line[3]) && $line[3] === ' ') break;
    }
    return $data;
}

function smtpCommand($fp, string $cmd, array $expectCodes): string {
    fwrite($fp, $cmd . "\r\n");
    $resp = smtpReadResponse($fp);
    $code = (int)substr($resp, 0, 3);
    if (!in_array($code, $expectCodes, true)) {
        $verb = trim(explode(' ', $cmd)[0]);
        throw new RuntimeException('SMTP error on "' . $verb . '": ' . trim($resp));
    }
    return $resp;
}

$lastSmtpError = '';

function builtInSmtpSend(
    array $smtp,
    string $to, string $subject, string $body,
    string $fromEmail, string $fromName,
    ?string $replyTo, ?string $replyName
): ?bool {
    global $lastSmtpError;
    if ($smtp['host'] === '' || $smtp['username'] === '' || $smtp['password'] === '') {
        return null;
    }

    $remote = ($smtp['secure'] === 'ssl' ? 'ssl://' : 'tcp://') . $smtp['host'] . ':' . $smtp['port'];
    $ctx = stream_context_create([
        'ssl' => [
            'verify_peer'      => true,
            'verify_peer_name' => true,
        ],
    ]);
    $fp = @stream_socket_client($remote, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) {
        $lastSmtpError = "$remote -> $errstr ($errno)";
        logEntry('SMTP_CONNECT_FAIL', $lastSmtpError);
        return false;
    }

    stream_set_timeout($fp, 12);
    try {
        $banner = smtpReadResponse($fp);
        if ((int)substr($banner, 0, 3) !== 220) {
            throw new RuntimeException('Unexpected SMTP banner: ' . trim($banner));
        }

        $ehloHost = preg_replace('/[^A-Za-z0-9.\-]/', '', $_SERVER['SERVER_NAME'] ?? 'hitayarealty.com') ?: 'hitayarealty.com';
        smtpCommand($fp, 'EHLO ' . $ehloHost, [250]);

        if ($smtp['secure'] === 'tls') {
            smtpCommand($fp, 'STARTTLS', [220]);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('Failed to enable STARTTLS encryption');
            }
            smtpCommand($fp, 'EHLO ' . $ehloHost, [250]);
        }

        smtpCommand($fp, 'AUTH LOGIN', [334]);
        smtpCommand($fp, base64_encode($smtp['username']), [334]);
        smtpCommand($fp, base64_encode($smtp['password']), [235]);

        smtpCommand($fp, 'MAIL FROM:<' . $fromEmail . '>', [250]);
        smtpCommand($fp, 'RCPT TO:<' . $to . '>', [250, 251]);
        smtpCommand($fp, 'DATA', [354]);

        $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $replyHeader = $replyTo
            ? ('Reply-To: ' . ($replyName ? '=?UTF-8?B?' . base64_encode($replyName) . '?= ' : '') . '<' . $replyTo . '>')
            : ('Reply-To: <' . $fromEmail . '>');
        $msgId = '<' . uniqid('hitaya-', true) . '@hitayarealty.com>';

        $headers = [
            'Date: ' . date('r'),
            'Message-ID: ' . $msgId,
            'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $fromEmail . '>',
            'To: <' . $to . '>',
            $replyHeader,
            'Subject: ' . $encodedSubject,
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
        ];

        $safeBody = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $body));
        $safeBody = str_replace("\n", "\r\n", $safeBody);

        $rawMessage = implode("\r\n", $headers) . "\r\n\r\n" . $safeBody . "\r\n.";
        smtpCommand($fp, $rawMessage, [250]);
        @fwrite($fp, "QUIT\r\n");
        fclose($fp);
        return true;
    } catch (Throwable $e) {
        $lastSmtpError = $e->getMessage();
        logEntry('SMTP_FAIL', $lastSmtpError);
        @fclose($fp);
        return false;
    }
}

/* -------------------------------------------------------------------------- *
 *  Transport 2 — Native PHP mail() (Hostinger fallback)
 * -------------------------------------------------------------------------- */
function nativeMailSend(
    string $to, string $subject, string $body,
    string $fromEmail, string $fromName,
    ?string $replyTo, ?string $replyName
): bool {
    $eol = "\r\n";
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $fromEmail . '>',
        'Reply-To: ' . ($replyTo ? '=?UTF-8?B?' . base64_encode($replyName ?? '') . '?= <' . $replyTo . '>' : '<' . $fromEmail . '>'),
        'X-Mailer: PHP/' . phpversion(),
    ];
    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $headerStr = implode($eol, $headers);

    $ok = @mail($to, $encodedSubject, $body, $headerStr, '-f ' . $fromEmail);
    if (!$ok) {
        $ok = @mail($to, $encodedSubject, $body, $headerStr);
    }
    if (!$ok) {
        logEntry('MAIL_FAIL', 'PHP mail() returned false. Add mail-config.php with your Hostinger SMTP password.');
    }
    return $ok;
}

/* -------------------------------------------------------------------------- *
 *  Request Guard & Validation
 * -------------------------------------------------------------------------- */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Method not allowed');
}

if (!empty($_POST['website'] ?? '')) {
    logEntry('HONEYPOT', 'Rejected (honeypot filled)');
    respond(true, 'Submitted');
}

$now = time();
$window = 600;
$prev = isset($_SESSION['enquiry_attempts']) && is_array($_SESSION['enquiry_attempts'])
    ? $_SESSION['enquiry_attempts']
    : [];
$filtered = [];
foreach ($prev as $t) {
    if (($now - (int)$t) < $window) {
        $filtered[] = (int)$t;
    }
}
$_SESSION['enquiry_attempts'] = $filtered;

if (count($_SESSION['enquiry_attempts']) >= 10) {
    logEntry('RATE_LIMIT', 'Rejected from ' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
    respond(false, 'Too many submissions. Please wait a few minutes or call +91 99999 35454.');
}
$_SESSION['enquiry_attempts'][] = $now;

function clean(string $v, int $maxLen = 10000): string {
    $v = trim($v);
    if (function_exists('mb_strlen') && mb_strlen($v) > $maxLen) {
        $v = mb_substr($v, 0, $maxLen);
    } elseif (strlen($v) > $maxLen) {
        $v = substr($v, 0, $maxLen);
    }
    return (string)preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v);
}

$rawName = (string)($_POST['name'] ?? '');
if (trim($rawName) === '') {
    $rawName = trim((string)($_POST['firstName'] ?? '') . ' ' . (string)($_POST['lastName'] ?? ''));
}
$name     = clean($rawName, 100);
$phone    = clean((string)($_POST['phone']    ?? ''), 20);
$email    = clean((string)($_POST['email']    ?? ''), 150);
$interest = clean((string)($_POST['interest'] ?? 'General project information'), 100);
$message  = clean((string)($_POST['message']  ?? ''), 1500);

if (
    $name === '' || $phone === '' ||
    !preg_match('/^[+0-9()\-\s]{8,20}$/', $phone) ||
    ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL))
) {
    logEntry('VALIDATION_FAIL', 'name="' . $name . '" phone="' . $phone . '"');
    respond(false, 'Please provide your name and a valid phone number.');
}

/* -------------------------------------------------------------------------- *
 *  Build Email & Deliver to sales@hitayarealty.com
 * -------------------------------------------------------------------------- */
$subject = 'New Hitaya Realty Enquiry — Hero Industrial Park – 3';
$body = implode("\n", [
    'New enquiry received from the Hitaya Realty — Hero Industrial Park – 3 website.',
    '',
    'Name: '     . $name,
    'Phone: '    . $phone,
    'Email: '    . ($email !== '' ? $email : 'Not provided'),
    'Interest: ' . $interest,
    '',
    'Message / Plot Requirement:',
    ($message !== '' ? $message : 'Not provided'),
    '',
    'Submitted:  ' . date('c'),
    'IP Address: ' . ($_SERVER['REMOTE_ADDR']    ?? ''),
    'Referer:    ' . ($_SERVER['HTTP_REFERER']   ?? ''),
    'User Agent: ' . ($_SERVER['HTTP_USER_AGENT'] ?? ''),
]);

logEntry('SUBMITTED', 'name="' . $name . '" phone="' . $phone . '" email="' . $email . '" interest="' . $interest . '"');

$sent  = false;
$tried = [];

$smtpResult = builtInSmtpSend(
    $smtp, $recipient, $subject, $body, $fromEmail, $fromName,
    $email !== '' ? $email : null,
    $email !== '' ? $name  : null
);
if ($smtpResult === true) {
    $sent = true;
    $tried[] = 'Hostinger-SMTP(' . $smtp['port'] . ')';
    logEntry('SENT_SMTP', 'to ' . $recipient . ' via ' . $smtp['host'] . ':' . $smtp['port']);
} elseif ($smtpResult === false) {
    $tried[] = 'Hostinger-SMTP(' . $smtp['port'] . ',failed)';
    if ($smtp['port'] === 465) {
        $alt = array_merge($smtp, ['port' => 587, 'secure' => 'tls']);
        if (builtInSmtpSend($alt, $recipient, $subject, $body, $fromEmail, $fromName,
            $email !== '' ? $email : null,
            $email !== '' ? $name  : null
        ) === true) {
            $sent = true;
            $tried[] = 'Hostinger-SMTP(587-tls)';
            logEntry('SENT_SMTP', 'to ' . $recipient . ' via ' . $smtp['host'] . ':587');
        } else {
            $tried[] = 'Hostinger-SMTP(587,failed)';
        }
    }
} else {
    $tried[] = 'Hostinger-SMTP(no_password)';
}

$smtpConfigured = ($smtp['password'] !== '');

if (!$sent && !$smtpConfigured) {
    if (nativeMailSend(
        $recipient, $subject, $body, $fromEmail, $fromName,
        $email !== '' ? $email : null,
        $email !== '' ? $name  : null
    )) {
        $sent = true;
        $tried[] = 'PHP-mail()';
        logEntry('SENT_MAIL', 'to ' . $recipient);
    } else {
        $tried[] = 'PHP-mail()(failed)';
    }
}

try {
    $safeName = preg_replace('/[^A-Za-z0-9]/', '', $name);
    $id = substr(bin2hex(random_bytes(4)), 0, 8);
    $backupFile = $submissionDir . '/' . date('Ymd-His') . '-' . $id . '-' . substr($safeName, 0, 24) . '.txt';
    $backup = $body . "\n\n---\nDelivery status: " . ($sent ? 'SENT' : 'NOT_SENT')
        . "\nTransport(s) tried: " . implode(', ', $tried)
        . ($lastSmtpError !== '' ? "\nSMTP error: " . $lastSmtpError : '') . "\n";
    @file_put_contents($backupFile, $backup, LOCK_EX);
} catch (Throwable $e) {
    logEntry('BACKUP_FAIL', $e->getMessage());
}

respond(
    $sent,
    $sent
        ? 'Enquiry sent to sales@hitayarealty.com'
        : ($lastSmtpError !== ''
            ? 'SMTP failed: ' . $lastSmtpError
            : 'Mail delivery failed (' . implode(', ', $tried) . '). Add mail-config.php on Hostinger.'),
    ['transport' => implode(', ', $tried), 'smtp_configured' => $smtpConfigured]
);
