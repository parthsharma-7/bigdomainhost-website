<?php
// Prints a redacted JSON snapshot of the panel's settings and plan tables.
// Run on the server:
//   scp -P 1988 tools/export-settings.php bigdomai@148.113.35.111:/tmp/
//   ssh -p 1988 bigdomai@148.113.35.111 'cd ~/cloud.bigdomainhost.com && /usr/local/bin/php /tmp/export-settings.php; rm /tmp/export-settings.php' > settings-snapshot.json
$c = require getcwd() . '/config.php';
$d = $c['db'];
$p = new PDO("mysql:host={$d['host']};port={$d['port']};dbname={$d['database']};charset=utf8mb4", $d['username'], $d['password']);
$p->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$hide = '/secret|password|passwd|token|_key$|key_id|app_id|client_id|salt|smtp_user|smtp_host|api_key|webhook|private|signature|paytm_mid|upi_id|bank_transfer_details/i';
$out = ['exported_at' => date('c'), 'schema_note' => 'Non-secret settings only. Secrets, keys, tokens, payment IDs and email addresses are removed.', 'settings' => []];
foreach ($p->query('SELECT k, v FROM settings ORDER BY k') as $r) {
    $v = $r['v'];
    if (preg_match($hide, $r['k'])) $v = ($v === '' ? '' : '[hidden]');
    elseif (preg_match('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', (string) $v)) $v = '[email hidden]';
    elseif (strlen((string) $v) > 300) $v = substr($v, 0, 120) . '... [truncated]';
    $out['settings'][$r['k']] = $v;
}
$tables = $p->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
foreach (['hosting_plans', 'hosting_categories', 'plans'] as $t) {
    if (!in_array($t, $tables, true)) continue;
    $rows = $p->query("SELECT * FROM `$t`")->fetchAll();
    foreach ($rows as &$row) foreach ($row as $k => &$v) if (preg_match('/pass|secret|token|key|hash/i', $k) && $v !== null && $v !== '') $v = '[hidden]';
    $out['tables'][$t] = $rows;
}
echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n";
