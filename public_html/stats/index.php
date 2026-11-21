<?php
// Bigdomainhost visit statistics dashboard (private). Data comes from /v.php.
declare(strict_types=1);
require __DIR__ . '/lib.php';

header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex');
header('Cache-Control: no-store, private');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");

if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'POST', 'HEAD'], true)) {
    http_response_code(405);
    header('Allow: GET, POST');
    exit;
}
// Requests from Cloudflare only: the origin must not be reachable around the CDN's protections.
if (!isset($_SERVER['HTTP_CF_RAY']) && PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

// ---------- brute-force protection ----------
// Every failure is logged per IP (as a keyed hash) and across all IPs.
// One IP:  5 fails in 24h = locked 15 min, 10 = 1 hour, 20 = 24 hours.
// All IPs: 30 fails in 1 hour = sign-in closed for everyone for 1 hour.
// Plus: at most 10 sign-in POSTs per IP per 10 minutes and 60 page loads per IP per minute.
function guard_db(): PDO
{
    static $g = null;
    if ($g) {
        return $g;
    }
    $g = new PDO('sqlite:' . bdh_data_dir() . '/login-guard.sqlite');
    $g->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $g->exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS hits (ip TEXT, ts INTEGER, kind TEXT); CREATE INDEX IF NOT EXISTS hits_ip ON hits(ip, kind, ts); CREATE INDEX IF NOT EXISTS hits_ts ON hits(kind, ts);');
    if (random_int(1, 50) === 1) {
        $g->prepare('DELETE FROM hits WHERE ts < ?')->execute([time() - 2 * 86400]);
    }
    return $g;
}
function guard_ip(): string
{
    $keyFile = bdh_data_dir() . '/guard.key';
    if (!is_file($keyFile)) {
        file_put_contents($keyFile, bin2hex(random_bytes(32)));
        chmod($keyFile, 0600);
    }
    return substr(hash_hmac('sha256', bdh_client_ip(), (string) file_get_contents($keyFile)), 0, 24);
}
function guard_count(string $kind, int $window, ?string $ip = null): int
{
    $sql = 'SELECT COUNT(*) FROM hits WHERE kind = ? AND ts > ?' . ($ip !== null ? ' AND ip = ?' : '');
    $st = guard_db()->prepare($sql);
    $st->execute($ip !== null ? [$kind, time() - $window, $ip] : [$kind, time() - $window]);
    return (int) $st->fetchColumn();
}
function guard_log(string $kind, string $ip): void
{
    guard_db()->prepare('INSERT INTO hits (ip, ts, kind) VALUES (?, ?, ?)')->execute([$ip, time(), $kind]);
}
/** Seconds this IP (or everyone) must wait before trying again; 0 when allowed. */
function guard_wait(string $ip): int
{
    $st = guard_db()->prepare("SELECT MAX(ts) FROM hits WHERE kind = 'fail' AND ip = ?");
    $st->execute([$ip]);
    $last = (int) $st->fetchColumn();
    $n = guard_count('fail', 86400, $ip);
    $lock = $n >= 20 ? 86400 : ($n >= 10 ? 3600 : ($n >= 5 ? 900 : 0));
    $wait = $lock ? max(0, $last + $lock - time()) : 0;
    if (guard_count('fail', 3600) >= 30) {
        $st = guard_db()->query("SELECT MAX(ts) FROM hits WHERE kind = 'fail'");
        $wait = max($wait, (int) $st->fetchColumn() + 3600 - time());
    }
    return $wait;
}
function too_many(int $retry, string $msg): never
{
    http_response_code(429);
    header('Retry-After: ' . $retry);
    header('Content-Type: text/plain; charset=utf-8');
    echo $msg;
    exit;
}

$ip = guard_ip();
guard_log('load', $ip);
if (guard_count('load', 60, $ip) > 60) {
    too_many(60, 'Too many requests. Wait a minute.');
}

session_name('__Host-bdh_stats');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_start();

// Sessions end after 2 hours idle or 12 hours in total, or if the browser changes.
$fp = hash('sha256', (string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
if (!empty($_SESSION['ok']) && (time() - ($_SESSION['seen'] ?? 0) > 7200 || time() - ($_SESSION['since'] ?? 0) > 43200 || ($_SESSION['fp'] ?? '') !== $fp)) {
    $_SESSION = [];
    session_regenerate_id(true);
}

$authFile = bdh_data_dir() . '/dashboard-auth.json';
$auth = is_file($authFile) ? json_decode((string) file_get_contents($authFile), true) : null;

// ---------- sign in / out ----------
if (isset($_GET['logout'])) {
    $_SESSION = [];
    session_destroy();
    header('Location: /stats/', true, 303);
    exit;
}
$loginError = '';
if (empty($_SESSION['ok'])) {
    $wait = guard_wait($ip);
    $isPost = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
    if ($isPost) {
        guard_log('post', $ip);
        if (guard_count('post', 600, $ip) > 10) {
            too_many(600, 'Too many sign-in attempts. Wait 10 minutes.');
        }
    }
    if ($isPost && $wait === 0 && is_array($auth)) {
        $okCsrf = hash_equals((string) ($_SESSION['csrf'] ?? ''), (string) ($_POST['csrf'] ?? ''));
        $okPass = password_verify((string) ($_POST['password'] ?? ''), (string) $auth['hash']);
        if ($okCsrf && $okPass) {
            session_regenerate_id(true);
            $_SESSION = ['ok' => true, 'since' => time(), 'seen' => time(), 'fp' => $fp];
            guard_db()->prepare("DELETE FROM hits WHERE ip = ? AND kind = 'fail'")->execute([$ip]);
            header('Location: /stats/', true, 303);
            exit;
        }
        guard_log('fail', $ip);
        sleep(2);
        $wait = guard_wait($ip);
        $loginError = 'Wrong password.';
    }
    if ($wait > 0) {
        http_response_code(429);
        header('Retry-After: ' . $wait);
        $loginError = 'Sign-in is locked after too many wrong attempts. Try again in ' . ($wait >= 3600 ? ceil($wait / 3600) . ' hour(s)' : ceil($wait / 60) . ' minute(s)') . '.';
    }
    $_SESSION['csrf'] = $_SESSION['csrf'] ?? bin2hex(random_bytes(16));
    login_page($auth === null, $loginError, $_SESSION['csrf'], $wait > 0);
    exit;
}
$_SESSION['seen'] = time();

// ---------- range ----------
$tz = new DateTimeZone('Asia/Kolkata');
$today = new DateTimeImmutable('today', $tz);
$range = $_GET['range'] ?? '7d';
$ranges = ['today' => 'Today', 'yesterday' => 'Yesterday', '7d' => 'Last 7 days', '30d' => 'Last 30 days', '90d' => 'Last 90 days', 'custom' => 'Custom'];
[$from, $to] = match ($range) {
    'today' => [$today, $today],
    'yesterday' => [$today->modify('-1 day'), $today->modify('-1 day')],
    '30d' => [$today->modify('-29 days'), $today],
    '90d' => [$today->modify('-89 days'), $today],
    'custom' => [
        DateTimeImmutable::createFromFormat('!Y-m-d', (string) ($_GET['from'] ?? ''), $tz) ?: $today->modify('-6 days'),
        DateTimeImmutable::createFromFormat('!Y-m-d', (string) ($_GET['to'] ?? ''), $tz) ?: $today,
    ],
    default => [$today->modify('-6 days'), $today],
};
if (!isset($ranges[$range])) {
    $range = '7d';
}
if ($from > $to) {
    [$from, $to] = [$to, $from];
}
$fromS = $from->format('Y-m-d');
$toS = $to->format('Y-m-d');
$filter = trim((string) ($_GET['channel'] ?? ''));

$db = bdh_db();
$where = 'day BETWEEN :f AND :t';
$args = ['f' => $fromS, 't' => $toS];

// ---------- build visits (sessions) in PHP: a visit ends after 30 minutes without a page view ----------
$st = $db->prepare("SELECT ts, day, vid, path, title, ref, ref_host, source, channel, utm_source, utm_medium, utm_campaign, country, region, city, device, browser, os, screen, lang
    FROM events WHERE $where AND type = 'pageview' ORDER BY vid, ts LIMIT 300000");
$st->execute($args);
$visits = [];
$cur = null;
foreach ($st as $e) {
    if ($cur === null || $cur['vid'] !== $e['vid'] || $e['ts'] - $cur['last'] > 1800) {
        if ($cur) {
            $visits[] = $cur;
        }
        $cur = $e + ['start' => (int) $e['ts'], 'last' => (int) $e['ts'], 'pages' => [], 'landing' => $e['path'], 'clicks' => []];
    }
    $cur['pages'][] = $e['path'];
    $cur['last'] = (int) $e['ts'];
}
if ($cur) {
    $visits[] = $cur;
}
if ($filter !== '') {
    $visits = array_values(array_filter($visits, fn($v) => $v['channel'] === $filter));
}

// Clicks, attached to visits.
$cl = $db->prepare("SELECT ts, vid, path, target, target_url, source, channel FROM events WHERE $where AND type = 'click' ORDER BY ts");
$cl->execute($args);
$clicks = $cl->fetchAll();
if ($filter !== '') {
    $clicks = array_values(array_filter($clicks, fn($c) => $c['channel'] === $filter));
}
$byVid = [];
foreach ($visits as $i => $v) {
    $byVid[$v['vid']][] = $i;
}
foreach ($clicks as $c) {
    foreach ($byVid[$c['vid']] ?? [] as $i) {
        if ($c['ts'] >= $visits[$i]['start'] - 5 && $c['ts'] <= $visits[$i]['last'] + 1800) {
            $visits[$i]['clicks'][] = $c['target'];
            break;
        }
    }
}

$lv = $db->prepare("SELECT AVG(duration) a, COUNT(*) n FROM events WHERE $where AND type = 'leave' AND duration > 0");
$lv->execute($args);
$leave = $lv->fetch();

// ---------- aggregates ----------
$pageviews = array_sum(array_map(fn($v) => count($v['pages']), $visits));
$visitors = count(array_unique(array_map(fn($v) => $v['day'] . $v['vid'], $visits)));
$nVisits = count($visits);
$bounces = count(array_filter($visits, fn($v) => count($v['pages']) === 1 && !$v['clicks']));
$converted = count(array_filter($visits, fn($v) => (bool) array_intersect($v['clicks'], ['order', 'register', 'whatsapp', 'call', 'email', 'enquiry'])));

function tally(array $rows, callable $key, ?callable $val = null): array
{
    $out = [];
    foreach ($rows as $r) {
        $k = $key($r);
        if ($k === null || $k === '') {
            continue;
        }
        $out[$k] = ($out[$k] ?? 0) + ($val ? $val($r) : 1);
    }
    arsort($out);
    return $out;
}

$days = [];
for ($d = $from; $d <= $to; $d = $d->modify('+1 day')) {
    $days[$d->format('Y-m-d')] = ['v' => [], 'p' => 0];
}
foreach ($visits as $v) {
    if (isset($days[$v['day']])) {
        $days[$v['day']]['v'][$v['vid']] = 1;
        $days[$v['day']]['p'] += count($v['pages']);
    }
}

$channels = tally($visits, fn($v) => $v['channel']);
$sources = tally($visits, fn($v) => $v['source']);
$aiSources = tally(array_filter($visits, fn($v) => $v['channel'] === 'AI'), fn($v) => $v['source']);
// AI and search bot visits, from the server access log (bot-ingest.php, hourly)
$botHits = $botUserPages = $botLabels = [];
try {
    $q = bdh_db()->prepare('SELECT bot, kind, path, COUNT(*) n FROM bot_hits WHERE day BETWEEN ? AND ? AND status < 400 GROUP BY bot, kind, path');
    $q->execute([$fromS, $toS]);
    $kindLabel = ['user' => 'for a user', 'search' => 'search index', 'training' => 'training'];
    foreach ($q->fetchAll() as $r) {
        $k = $r['bot'] . ' · ' . $kindLabel[$r['kind']];
        $botHits[$k] = ($botHits[$k] ?? 0) + (int) $r['n'];
        if ($r['kind'] === 'user') {
            $pk = $r['path'] . ' (' . $r['bot'] . ')';
            $botUserPages[$pk] = ($botUserPages[$pk] ?? 0) + (int) $r['n'];
        }
    }
    arsort($botHits);
    arsort($botUserPages);
} catch (Throwable $e) {
    $botHits = [];
}
$refs = tally($visits, fn($v) => $v['ref']);
$campaigns = tally(array_filter($visits, fn($v) => $v['utm_source'] || $v['utm_campaign']), fn($v) => trim(($v['utm_source'] ?? '') . ' / ' . ($v['utm_medium'] ?? '') . ' / ' . ($v['utm_campaign'] ?? ''), ' /'));
$landing = tally($visits, fn($v) => $v['landing']);
$allPages = [];
foreach ($visits as $v) {
    foreach ($v['pages'] as $p) {
        $allPages[$p] = ($allPages[$p] ?? 0) + 1;
    }
}
arsort($allPages);
$countries = tally($visits, fn($v) => $v['country'] ?: 'Unknown');
$cities = tally($visits, fn($v) => $v['city'] ? $v['city'] . ($v['region'] ? ', ' . $v['region'] : '') . ' (' . $v['country'] . ')' : null);
$devices = tally($visits, fn($v) => $v['device']);
$browsers = tally($visits, fn($v) => $v['browser']);
$oses = tally($visits, fn($v) => $v['os']);
$langs = tally($visits, fn($v) => $v['lang'] ? strtolower(substr($v['lang'], 0, 5)) : null);
$clickKinds = tally($clicks, fn($c) => $c['target']);
$clickPages = tally($clicks, fn($c) => in_array($c['target'], ['order', 'register', 'whatsapp', 'call', 'email', 'enquiry'], true) ? $c['path'] . '  →  ' . $c['target'] : null);
$clickBySource = tally($clicks, fn($c) => in_array($c['target'], ['order', 'register', 'whatsapp', 'call', 'email', 'enquiry'], true) ? $c['source'] : null);

$live = $db->prepare("SELECT COUNT(DISTINCT vid) FROM events WHERE ts > ? AND type = 'pageview'");
$live->execute([time() - 300]);
$live5 = (int) $live->fetchColumn();
$live->execute([time() - 1800]);
$live30 = (int) $live->fetchColumn();
$totalEver = (int) $db->query('SELECT COUNT(*) FROM events')->fetchColumn();

usort($visits, fn($a, $b) => $b['start'] <=> $a['start']);
$recent = array_slice($visits, 0, 60);

// ---------- helpers for output ----------
function flag(string $cc): string
{
    if (!preg_match('/^[A-Z]{2}$/', $cc)) {
        return '';
    }
    return mb_chr(0x1F1E6 + ord($cc[0]) - 65) . mb_chr(0x1F1E6 + ord($cc[1]) - 65);
}
function country_name(string $cc): string
{
    static $names = ['IN' => 'India', 'US' => 'United States', 'GB' => 'United Kingdom', 'AE' => 'UAE', 'SG' => 'Singapore', 'DE' => 'Germany', 'CA' => 'Canada', 'AU' => 'Australia', 'NP' => 'Nepal', 'BD' => 'Bangladesh', 'PK' => 'Pakistan', 'LK' => 'Sri Lanka', 'SA' => 'Saudi Arabia', 'NL' => 'Netherlands', 'FR' => 'France', 'IE' => 'Ireland', 'JP' => 'Japan', 'CN' => 'China', 'RU' => 'Russia', 'BR' => 'Brazil', 'ID' => 'Indonesia', 'MY' => 'Malaysia', 'QA' => 'Qatar', 'KW' => 'Kuwait', 'OM' => 'Oman'];
    return $names[$cc] ?? $cc;
}
function bars(array $data, int $limit = 10, ?callable $label = null, int $total = 0, string $cls = ''): string
{
    if (!$data) {
        return '<p class="empty">No data yet for this period.</p>';
    }
    $max = max($data);
    $total = $total ?: array_sum($data);
    $html = '<ul class="bars ' . $cls . '">';
    foreach (array_slice($data, 0, $limit, true) as $k => $n) {
        $w = $max ? round($n / $max * 100, 1) : 0;
        $pct = $total ? round($n / $total * 100) : 0;
        $html .= '<li><span class="bar" style="width:' . $w . '%"></span><span class="k">' . ($label ? $label((string) $k) : h((string) $k)) . '</span><span class="n">' . number_format($n) . ' <em>' . $pct . '%</em></span></li>';
    }
    return $html . '</ul>' . (count($data) > $limit ? '<p class="more">+ ' . (count($data) - $limit) . ' more</p>' : '');
}
function card(string $title, string $body, string $hint = ''): string
{
    return '<section class="card"><h2>' . h($title) . ($hint ? ' <small>' . h($hint) . '</small>' : '') . '</h2>' . $body . '</section>';
}
function chart(array $days): string
{
    $n = count($days);
    if ($n === 0) {
        return '';
    }
    $W = 900;
    $H = 200;
    $pad = 28;
    $maxP = max(1, max(array_map(fn($d) => $d['p'], $days)));
    $bw = ($W - $pad) / $n;
    $svg = '<svg viewBox="0 0 ' . $W . ' ' . ($H + 26) . '" class="chart" role="img" aria-label="Visitors and page views per day">';
    foreach ([0, 0.5, 1] as $g) {
        $y = $H - $g * ($H - 10);
        $svg .= '<line x1="' . $pad . '" x2="' . $W . '" y1="' . $y . '" y2="' . $y . '" class="grid"/><text x="0" y="' . ($y + 4) . '" class="ax">' . round($maxP * $g) . '</text>';
    }
    $i = 0;
    foreach ($days as $day => $d) {
        $x = $pad + $i * $bw;
        $hp = $d['p'] / $maxP * ($H - 10);
        $hv = count($d['v']) / $maxP * ($H - 10);
        $title = date('D j M', strtotime($day)) . ': ' . count($d['v']) . ' visitors, ' . $d['p'] . ' page views';
        $svg .= '<g><title>' . h($title) . '</title><rect x="' . round($x + $bw * 0.12, 1) . '" y="' . round($H - $hp, 1) . '" width="' . round($bw * 0.76, 1) . '" height="' . round($hp, 1) . '" class="pv"/>'
            . '<rect x="' . round($x + $bw * 0.3, 1) . '" y="' . round($H - $hv, 1) . '" width="' . round($bw * 0.4, 1) . '" height="' . round($hv, 1) . '" class="vi"/></g>';
        if ($n <= 14 || $i % (int) ceil($n / 10) === 0) {
            $svg .= '<text x="' . round($x + $bw / 2, 1) . '" y="' . ($H + 18) . '" class="ax" text-anchor="middle">' . date('j M', strtotime($day)) . '</text>';
        }
        $i++;
    }
    return $svg . '</svg>';
}
function dur(float $s): string
{
    return $s >= 60 ? floor($s / 60) . 'm ' . round(fmod($s, 60)) . 's' : round($s) . 's';
}
function qurl(array $over): string
{
    return '?' . http_build_query(array_filter(array_merge(['range' => $_GET['range'] ?? '7d', 'from' => $_GET['from'] ?? null, 'to' => $_GET['to'] ?? null, 'channel' => $_GET['channel'] ?? null], $over), fn($v) => $v !== null && $v !== ''));
}

$channelLabel = fn(string $k) => '<a href="' . h(qurl(['channel' => $k])) . '">' . h($k) . '</a>';
$countryLabel = fn(string $k) => ($k === 'Unknown' ? 'Unknown' : flag($k) . ' ' . h(country_name($k)));
$pageLabel = fn(string $k) => '<a href="https://bigdomainhost.com' . h(preg_replace('/\s.*/', '', $k)) . '" target="_blank" rel="noopener">' . h($k) . '</a>';
$refLabel = fn(string $k) => '<a href="' . h($k) . '" target="_blank" rel="noopener noreferrer">' . h(mb_strimwidth(preg_replace('#^https?://(www\.)?#', '', $k), 0, 70, '…')) . '</a>';
$clickNames = ['order' => 'Order button', 'register' => 'Create account', 'login' => 'Client login', 'whatsapp' => 'WhatsApp', 'call' => 'Phone call', 'email' => 'Email', 'enquiry' => 'Enquiry form', 'outbound' => 'Other external link'];
$clickLabel = fn(string $k) => h($clickNames[$k] ?? $k);
?><!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">
<title>Visit statistics · Bigdomainhost</title>
<?php style(); ?>
</head>
<body>
<header class="top">
  <div class="brand"><img src="/assets/img/logo-mark-white.png" alt="" onerror="this.remove()"> <strong>Bigdomainhost</strong> <span>visit statistics</span></div>
  <div class="live"><span class="dot"></span> <?= $live5 ?> on the site now · <?= $live30 ?> in the last 30 min</div>
  <a class="out" href="?logout=1">Sign out</a>
</header>
<main>
<form class="range" method="get">
  <?php foreach ($ranges as $k => $label): if ($k === 'custom') continue; ?>
    <a class="pill<?= $range === $k ? ' on' : '' ?>" href="<?= h(qurl(['range' => $k, 'from' => null, 'to' => null])) ?>"><?= h($label) ?></a>
  <?php endforeach; ?>
  <span class="custom"><input type="hidden" name="range" value="custom">
    <input type="date" name="from" value="<?= h($fromS) ?>" aria-label="From"> – <input type="date" name="to" value="<?= h($toS) ?>" aria-label="To">
    <?php if ($filter): ?><input type="hidden" name="channel" value="<?= h($filter) ?>"><?php endif; ?>
    <button>Apply</button></span>
  <?php if ($filter): ?><a class="pill on" href="<?= h(qurl(['channel' => null])) ?>">Only <?= h($filter) ?> ✕</a><?php endif; ?>
</form>
<p class="period"><?= h($from->format('j M Y')) ?><?= $fromS !== $toS ? ' – ' . h($to->format('j M Y')) : '' ?> · times in IST</p>

<div class="kpis">
  <div><b><?= number_format($visitors) ?></b><span>Visitors</span></div>
  <div><b><?= number_format($nVisits) ?></b><span>Visits</span></div>
  <div><b><?= number_format($pageviews) ?></b><span>Page views</span></div>
  <div><b><?= $nVisits ? round($pageviews / $nVisits, 1) : 0 ?></b><span>Pages per visit</span></div>
  <div><b><?= $leave['n'] ? dur((float) $leave['a']) : '–' ?></b><span>Avg. time on page</span></div>
  <div><b><?= $nVisits ? round($bounces / $nVisits * 100) . '%' : '–' ?></b><span>Left after one page</span></div>
  <div class="hl"><b><?= number_format($converted) ?></b><span>Visits that clicked Order, WhatsApp, Call, Email or Enquiry</span></div>
</div>

<section class="card wide"><h2>Visitors and page views per day <small><i class="sw pv"></i> page views <i class="sw vi"></i> visitors</small></h2><?= chart($days) ?></section>

<div class="grid">
<?= card('How visitors found the site', bars($channels, 10, $channelLabel, $nVisits), 'click to filter') ?>
<?= card('AI assistants', bars($aiSources, 10, null, $nVisits, 'ai'), 'ChatGPT, Perplexity, Claude, Copilot, Gemini') ?>
<?= card('AI bot visits', bars($botHits, 14, null, 0, 'ai'), 'pages fetched by AI and search bots, from the server log') ?>
<?= card('Pages AI assistants read for users', $botUserPages ? bars($botUserPages, 12, null, 0, 'ai') : '<p class="empty">No live fetches for a user in this period. These happen when ChatGPT, Claude or Perplexity open a page to answer someone.</p>', 'closest sign of being used in an answer') ?>
<?= card('Sources', bars($sources, 15, null, $nVisits)) ?>
<?= card('Referring pages', bars($refs, 15, $refLabel, $nVisits), 'the exact page that linked to you') ?>
<?= card('Landing pages', bars($landing, 15, $pageLabel, $nVisits), 'first page of each visit') ?>
<?= card('All pages viewed', bars($allPages, 15, $pageLabel, $pageviews)) ?>
<?= card('Countries', bars($countries, 12, $countryLabel, $nVisits)) ?>
<?= card('Cities', $cities ? bars($cities, 12, null, $nVisits) : '<p class="empty">City data needs Cloudflare\'s free "Add visitor location headers" setting (Rules → Settings → Managed Transforms).</p>') ?>
<?= card('Sales actions', bars($clickKinds, 10, $clickLabel, array_sum($clickKinds)), 'clicks') ?>
<?= card('Which page led to the action', bars($clickPages, 12, null, 0)) ?>
<?= card('Sources that led to an action', bars($clickBySource, 10, null, 0)) ?>
<?= card('Campaigns (UTM)', bars($campaigns, 10, null, $nVisits), 'source / medium / campaign') ?>
<?= card('Devices', bars($devices, 5, null, $nVisits)) ?>
<?= card('Browsers', bars($browsers, 8, null, $nVisits)) ?>
<?= card('Operating systems', bars($oses, 8, null, $nVisits)) ?>
<?= card('Languages', bars($langs, 8, null, $nVisits)) ?>
</div>

<section class="card wide"><h2>Latest visits <small>newest first</small></h2>
<?php if (!$recent): ?><p class="empty">No visits yet for this period.</p><?php else: ?>
<div class="tbl"><table>
<thead><tr><th>When (IST)</th><th>From</th><th>Device</th><th>Came from</th><th>Landed on</th><th>Pages</th><th>Actions</th></tr></thead>
<tbody>
<?php foreach ($recent as $v):
    $t = (new DateTimeImmutable('@' . $v['start']))->setTimezone($tz);
    $loc = $v['country'] ? flag($v['country']) . ' ' . country_name($v['country']) : '–';
    if ($v['city']) $loc .= ', ' . $v['city'];
    $acts = array_values(array_unique($v['clicks'])); ?>
<tr>
  <td><?= h($t->format('j M, g:i a')) ?></td>
  <td><?= h($loc) ?></td>
  <td><?= h($v['device'] . ' · ' . $v['browser']) ?></td>
  <td><span class="ch ch-<?= h(strtolower($v['channel'])) ?>"><?= h($v['source']) ?></span><?= $v['ref'] ? '<br><small>' . $refLabel($v['ref']) . '</small>' : '' ?></td>
  <td><?= $pageLabel($v['landing']) ?></td>
  <td title="<?= h(implode("\n", $v['pages'])) ?>"><?= count($v['pages']) ?></td>
  <td><?= $acts ? h(implode(', ', array_map(fn($a) => $clickNames[$a] ?? $a, $acts))) : '–' ?></td>
</tr>
<?php endforeach; ?>
</tbody></table></div>
<?php endif; ?>
</section>

<p class="foot">Counts only visitors whose browser runs the site's script, so bots are excluded. Visitors with Do Not Track or Global Privacy Control switched on are not counted. No cookies are set on visitors and no IP addresses are stored. A visitor is identified by a hash that changes every day, so the same person on two days counts as two visitors. <?= number_format($totalEver) ?> events stored in total.</p>
</main>
</body>
</html>
<?php
function login_page(bool $noPassword, string $err, string $csrf, bool $locked = false): void
{
    header('Content-Type: text/html; charset=utf-8'); ?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex"><meta name="googlebot" content="noindex, nofollow"><meta name="bingbot" content="noindex, nofollow"><title>Sign in</title><?php style(); ?></head>
<body class="login"><form method="post" class="card" autocomplete="off">
<h1>Sign in</h1>
<?php if ($noPassword): ?>
<p>Sign-in is not set up yet.</p>
<?php elseif ($locked): ?>
<p class="err"><?= h($err) ?></p>
<?php else: ?>
<label>Password <input type="password" name="password" autocomplete="current-password" autofocus required maxlength="200"></label>
<input type="hidden" name="csrf" value="<?= h($csrf) ?>">
<?php if ($err): ?><p class="err"><?= h($err) ?></p><?php endif; ?>
<button>Sign in</button>
<?php endif; ?>
</form></body></html>
<?php }

function style(): void
{ ?>
<style>
:root{--bg:#f6f7f9;--card:#fff;--ink:#0f172a;--mute:#64748b;--line:#e5e7eb;--bar:#e0f2fe;--acc:#0891b2;--acc2:#0f172a;--ai:#ede9fe;--hl:#ecfeff}
@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#0d0d0f;--ink:#f1f5f9;--mute:#94a3b8;--line:#1f2229;--bar:#082f49;--acc:#22d3ee;--acc2:#e2e8f0;--ai:#2e1065;--hl:#083344}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit}
.top{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:14px 20px;border-bottom:1px solid var(--line);background:var(--card);position:sticky;top:0;z-index:2}
.brand{display:flex;gap:8px;align-items:center}.brand img{height:22px;filter:invert(var(--inv,0))}.brand span{color:var(--mute)}
@media (prefers-color-scheme:light){.brand img{--inv:1}}
.live{color:var(--mute)}.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;margin-right:4px;animation:p 2s infinite}@keyframes p{50%{opacity:.35}}
.out{color:var(--mute);text-decoration:none}
main{max-width:1240px;margin:0 auto;padding:18px 16px 40px}
.range{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pill{padding:6px 12px;border:1px solid var(--line);border-radius:999px;text-decoration:none;background:var(--card)}.pill.on{background:var(--acc2);color:var(--bg);border-color:var(--acc2)}
.custom{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.custom input,.custom button,.login input,.login button{font:inherit;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)}
button{cursor:pointer}
.period{color:var(--mute);margin:10px 0 16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.kpis div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}.kpis b{display:block;font-size:26px;font-weight:650}.kpis span{color:var(--mute);font-size:13px}
.kpis .hl{background:var(--hl)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px;margin:14px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;min-width:0}.card.wide{margin:14px 0}
.card h2{font-size:15px;margin:0 0 12px}.card h2 small{font-weight:400;color:var(--mute);margin-left:6px}
.bars{list-style:none;margin:0;padding:0}.bars li{position:relative;display:flex;justify-content:space-between;gap:10px;padding:6px 8px;border-radius:6px;overflow:hidden}
.bars .bar{position:absolute;inset:0 auto 0 0;background:var(--bar);z-index:0}.bars.ai .bar{background:var(--ai)}
.bars .k,.bars .n{position:relative;z-index:1}.bars .k{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bars .n{white-space:nowrap;font-variant-numeric:tabular-nums}.bars em{color:var(--mute);font-style:normal;margin-left:4px}
.bars a{text-decoration:none}.bars a:hover{text-decoration:underline}
.empty,.more,.foot{color:var(--mute)}.more{margin:6px 8px 0;font-size:12px}.foot{font-size:12px;margin-top:20px}
.chart{width:100%;height:auto}.chart .pv{fill:var(--bar)}.chart .vi{fill:var(--acc)}.chart .grid{stroke:var(--line)}.chart .ax{fill:var(--mute);font-size:11px}
.sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 3px 0 10px;vertical-align:-1px}.sw.pv{background:var(--bar)}.sw.vi{background:var(--acc)}
.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:760px}th,td{text-align:left;padding:8px;border-top:1px solid var(--line);vertical-align:top}th{color:var(--mute);font-weight:500;border-top:0}
td small a{color:var(--mute)}
.ch{padding:2px 7px;border-radius:999px;background:var(--bar);white-space:nowrap}.ch-ai{background:var(--ai)}
.login{display:grid;place-items:center;min-height:100vh;padding:16px}.login form{width:min(380px,100%);display:grid;gap:12px}.login h1{font-size:20px;margin:0}.login label{display:grid;gap:6px}
.login pre{white-space:pre-wrap;word-break:break-all;font-size:12px;background:var(--bg);padding:10px;border-radius:8px}.err{color:#ef4444;margin:0}
</style>
<?php }
