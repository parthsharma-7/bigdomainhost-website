<?php
// Set or change the dashboard password. Run it over SSH, never from a browser:
//   ssh -t -p 1988 bigdomai@148.113.35.111 /usr/local/bin/php ~/public_html/stats/set-password.php
// Only a bcrypt hash is stored, in ~/bdh-analytics/dashboard-auth.json (outside the web root).
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/lib.php';

function ask(string $prompt): string
{
    fwrite(STDOUT, $prompt);
    @shell_exec('stty -echo 2>/dev/null');
    $v = rtrim((string) fgets(STDIN), "\r\n");
    @shell_exec('stty echo 2>/dev/null');
    fwrite(STDOUT, "\n");
    return $v;
}

$a = ask('New dashboard password (12+ characters): ');
if (strlen($a) < 12) {
    fwrite(STDERR, "Too short. Use at least 12 characters.\n");
    exit(1);
}
if (ask('Type it again: ') !== $a) {
    fwrite(STDERR, "The two entries did not match. Nothing changed.\n");
    exit(1);
}
$file = bdh_data_dir() . '/dashboard-auth.json';
file_put_contents($file, json_encode(['hash' => password_hash($a, PASSWORD_DEFAULT), 'set_at' => date('c')]), LOCK_EX);
chmod($file, 0600);
echo "Saved. Sign in at https://bigdomainhost.com/stats/\n";
