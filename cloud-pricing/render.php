<?php
/**
 * Cloud pricing renderer for bigdomainhost.in
 *
 * Reads the live catalogue from the cloud panel API (GET /api/v1/deploy/config) and writes the
 * current KVM VPS / VDS prices into the static site. Also reads the hosting catalogue
 * (GET /api/v1/catalog/plans) and writes the Web & cPanel, WordPress and Reseller hosting plans
 * and prices. Runs from cron every hour.
 *
 *   php render.php                     update ~/public_html in place
 *   php render.php --dry-run           show what would change, write nothing
 *   php render.php --root=/path        work on another copy of the site
 *   php render.php --state=/path       directory for the lock, render.log and last.json (default: this directory)
 *   php render.php --token=/path       token file (default: <state>/token)
 *   php render.php --json=file         use a saved /deploy/config response instead of calling the API
 *   php render.php --catalog-json=file use a saved /catalog/plans response instead of calling the API
 *
 * Safety: the token lives in ~/cloud-pricing/token (mode 600, outside the web root). If either API
 * call fails or returns anything unexpected, nothing on the site is touched.
 */

declare(strict_types=1);

// Every date the renderer writes (lastmod, dateModified, <time data-updated>, llms "Updated:") is an Indian date.
// The server's PHP default is UTC, which would stamp the previous day between 00:00 and 05:30 IST.
date_default_timezone_set('Asia/Kolkata');

const API_BASE   = 'https://cloud.bigdomainhost.com/api/v1';
const DEPLOY_URL = 'https://cloud.bigdomainhost.com/servers/deploy';
const USD_RATE   = 88.0;                       // the site's fixed INR -> USD display rate
const VDS_SIZES  = [[4, 16, 240], [8, 32, 400], [12, 48, 600], [16, 64, 800]]; // vCPU, RAM GB, disk GB for the VDS rows (panel minimum is 4 cores)
const TEXT_FILES = ['llms.txt', 'llms-full.txt', 'ai.txt'];  // plus every llms/*.txt: see isTextFile()
const HOST_CATS  = ['shared', 'wordpress', 'reseller'];                       // hosting_type.id values the site shows
const HOST_ORDER = 'https://cloud.bigdomainhost.com/hosting/order?';          // every plan's order_url starts with this
const HOST_MONTHS = [1 => 'Monthly', 3 => 'Quarterly', 6 => 'Half-yearly', 12 => 'Annual', 24 => '2 Years', 36 => '3 Years'];
const HOST_LABELS = ['shared' => 'Web & cPanel hosting', 'wordpress' => 'WordPress hosting', 'reseller' => 'Reseller hosting'];
// Catalogue feature wording the site must not repeat as is: phone support is IST hours only, WhatsApp any time.
const FEATURE_TEXT = ['24/7 Support' => 'WhatsApp support any time'];
// Hosting cards the site highlights (outlined card, badge, filled button), by catalogue plan_id. This is a
// recommendation, not a sales ranking: we do not claim "most bought". Beast (cPanel), WordPress Advanced, Reseller Basic.
const HOST_FEATURED = [3 => 'For growing businesses', 10 => 'For growing businesses', 6 => 'For growing businesses'];
// Label on the highlighted KVM VPS row in the price tables (the catalogue's badge flag picks the row).
const VPS_BADGE = 'For growing businesses';

// Plain-text files the text rules apply to, by path relative to the site root: TEXT_FILES, and the AI-readable copies in
// llms/ (llms/<page>.txt page twins and llms/full-*.txt parts of llms-full.txt, built by scripts/make_llm_txt.py).
function isTextFile(string $rel): bool
{
    return in_array($rel, TEXT_FILES, true) || (bool) preg_match('#^llms/[a-z0-9][a-z0-9-]*\.txt$#', $rel);
}

// Before the state directory is known nothing can be logged: print and stop.
function usageFail(string $msg): never
{
    echo date('Y-m-d H:i:s') . " ERROR: $msg - site left unchanged\n";
    exit(1);
}

$home = getenv('HOME') ?: dirname(__DIR__);
$opts = getopt('', ['dry-run', 'root:', 'json:', 'catalog-json:', 'state:', 'token:'], $restIndex);
// getopt stops at the first positional argument and silently drops unknown or misspelt flags; either would turn a
// test run into a real run on ~/public_html, so every argument must be one of the known --name / --name=value forms.
if ($restIndex !== count($argv)) {
    usageFail('unexpected argument "' . $argv[$restIndex] . '"');
}
foreach (array_slice($argv, 1) as $arg) {
    if (!preg_match('/^--(dry-run|(root|json|catalog-json|state|token)=.+)$/', $arg)) {
        usageFail("unknown or malformed option \"$arg\" (use --name=value)");
    }
}
foreach ($opts as $k => $v) {
    if (is_array($v)) {
        usageFail("option --$k given more than once");
    }
}
$dry  = isset($opts['dry-run']);
// The production defaults (~/public_html, state in this directory) apply only to the production copy at
// ~/cloud-pricing without --state; any other copy or state directory must name its site root explicitly.
$isProd = realpath(__DIR__) !== false && realpath(__DIR__) === realpath("$home/cloud-pricing");
if (!isset($opts['root']) && (isset($opts['state']) || !$isProd)) {
    usageFail('--root is required with --state or when running a copy outside ~/cloud-pricing');
}
$root = rtrim($opts['root'] ?? "$home/public_html", '/');
if ($root === '' || !is_dir($root) || !is_file("$root/index.html")) {
    usageFail("site root $root is not a directory with an index.html");
}
$dir  = rtrim($opts['state'] ?? __DIR__, '/');
if ($dir === '' || !is_dir($dir) || !is_writable($dir)) {
    usageFail("state directory $dir is missing or not writable");
}
$tokenFile = $opts['token'] ?? "$dir/token";

function out(string $msg): void
{
    global $dir, $dry;
    $line = date('Y-m-d H:i:s') . ' ' . $msg . "\n";
    echo $line;
    if (!$dry) {
        $log = "$dir/render.log";
        if (is_file($log) && filesize($log) > 200000) {
            rename($log, "$log.1");
        }
        file_put_contents($log, $line, FILE_APPEND);
    }
}

function fail(string $msg): never
{
    out("ERROR: $msg - site left unchanged");
    exit(1);
}

// Anything uncaught (a TypeError from a failed regex, a bad value) is logged like any other failure instead of
// dying silently under cron. Every write happens after all files are computed, so the site is still untouched here.
set_exception_handler(static function (Throwable $t): void {
    fail(get_class($t) . ': ' . $t->getMessage() . ' at line ' . $t->getLine());
});

// One run at a time, per state directory and per site root (a test run with its own state dir pointed at the
// live root must still wait for the cron run).
$lock = fopen("$dir/render.lock", 'c');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
    out('another run is in progress, skipping');
    exit(0);
}
$rootLock = fopen(sys_get_temp_dir() . '/bigdomainhost-render-' . md5((string) realpath($root)) . '.lock', 'c');
if (!$rootLock || !flock($rootLock, LOCK_EX | LOCK_NB)) {
    out('another run on this site root is in progress, skipping');
    exit(0);
}

// ---------------------------------------------------------------- 1. read the catalogues
// Both responses are fetched and validated before any site file is read; a failure of either one stops the run.
$token = null;
$fetchJson = static function (string $url) use (&$token, $tokenFile): array {
    if ($token === null) {
        $token = trim((string) @file_get_contents($tokenFile));
    }
    if ($token === '') {
        fail('no API token in the token file');
    }
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_HTTPHEADER     => ["Authorization: Bearer $token", 'Accept: application/json'],
        CURLOPT_USERAGENT      => 'bigdomainhost-pricing/1.0',
    ]);
    $raw  = (string) curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    $path = (string) parse_url($url, PHP_URL_PATH);
    if ($code !== 200) {
        fail("API $path returned HTTP $code $err");
    }
    $json = json_decode($raw, true);
    if (!is_array($json)) {
        fail("API $path response is not JSON");
    }
    return $json;
};
$loadJson = static function (?string $file, string $url) use ($fetchJson): array {
    if ($file === null) {
        return $fetchJson($url);
    }
    $json = json_decode((string) @file_get_contents($file), true);
    if (!is_array($json)) {
        fail("saved response $file is not JSON");
    }
    return $json;
};

$data = $loadJson($opts['json'] ?? null, API_BASE . '/deploy/config')['data'] ?? null;
if (!is_array($data)) {
    fail('API response is not the expected JSON');
}
$catalog = $loadJson($opts['catalog-json'] ?? null, API_BASE . '/catalog/plans')['data'] ?? null;

// ---------------------------------------------------------------- 2. validate and compute
$validPrice = static fn ($p): bool => is_int($p) && $p >= 10000 && $p <= 100000000; // ₹100 .. ₹10,00,000 in paise

$types = [];
foreach ($data['types'] ?? [] as $t) {
    if (isset($t['code'])) {
        $types[$t['code']] = $t;
    }
}
if (!isset($types['vps'])) {
    fail('catalogue has no vps server type');
}

$plans = array_values(array_filter($data['plans'] ?? [], static fn ($p) => ($p['type'] ?? '') === 'vps'));
if (!$plans) {
    fail('catalogue has no vps plans');
}
foreach ($plans as $p) {
    if (!$validPrice($p['price'] ?? null) || !isset($p['id'], $p['name'], $p['cpu'], $p['ram_gb'], $p['disk_gb'])) {
        fail('a vps plan has a missing or out-of-range price/size: ' . json_encode($p));
    }
}
usort($plans, static fn ($a, $b) => $a['price'] <=> $b['price']);

$roundRule = (string) ($data['rounding'] ?? 'rupee');
$roundPaise = static function (float $paise) use ($roundRule): int {
    $p = (int) ceil($paise - 1e-6);
    return match ($roundRule) {
        'rupee' => (int) (ceil($p / 100) * 100),
        'ten'   => (int) (ceil($p / 1000) * 1000),
        default => max(0, $p),
    };
};

$rupees = static fn (int $paise): int => (int) ceil($paise / 100);
$inr    = static fn (int $r): string => '₹' . number_format($r);
$usd    = static fn (int $r): string => '$' . number_format($r / USD_RATE, 2, '.', '');
$e      = static fn (string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');

$from = $rupees($plans[0]['price']);

$rows = [];
foreach ($plans as $p) {
    $r = $rupees($p['price']);
    $rows[] = [
        'name'  => (string) $p['name'],
        'badge' => !empty($p['highlight']),
        'type'  => 'KVM VPS',
        'cpu'   => (int) $p['cpu'],
        'ram'   => (int) $p['ram_gb'],
        'disk'  => (int) $p['disk_gb'],
        'bw'    => (string) ($types['vps']['bandwidth_label'] ?? ''),
        'inr'   => $r,
        'url'   => DEPLOY_URL . '?type=vps&plan=' . (int) $p['id'],
    ];
}
if (isset($types['vds']['units']['cpu'], $types['vds']['units']['ram'], $types['vds']['units']['disk'])) {
    $u = $types['vds']['units'];
    foreach (VDS_SIZES as [$c, $m, $d]) {
        $paise = $roundPaise($c * $u['cpu'] + $m * $u['ram'] + $d * $u['disk']);
        if (!$validPrice($paise)) {
            fail("computed VDS $c price out of range: $paise");
        }
        $rows[] = [
            'name' => "VDS $c", 'badge' => false, 'type' => 'Dedicated cores',
            'cpu' => $c, 'ram' => $m, 'disk' => $d,
            'bw' => (string) ($types['vds']['bandwidth_label'] ?? ''),
            'inr' => $rupees($paise),
            'url' => DEPLOY_URL . '?type=vds',
        ];
    }
}
$high = max(array_column($rows, 'inr'));

// The enquiry-form label for a row (must match the option values in enquiry.html).
$label = static fn (array $r): string => $r['type'] === 'KVM VPS'
    ? "KVM VPS - {$r['cpu']} vCPU / {$r['ram']} GB — " . $inr($r['inr']) . '/mo'
    : "VDS - {$r['cpu']} dedicated cores — " . $inr($r['inr']) . '/mo';

$renderRows = static function (string $indent, bool $withCta) use ($rows, $e, $inr, $usd, $label): string {
    $html = [];
    foreach ($rows as $r) {
        $badge = $r['badge'] ? ' <span class="table-badge">' . $e(VPS_BADGE) . '</span>' : '';
        $cta = '';
        if ($withCta) {
            $l = $label($r);
            // Order opens the cloud panel's deploy page on this exact plan; Enquire keeps the form for anyone who wants to
            // talk first. A row whose link names no plan (VDS: the deploy page cannot preselect a size) gets an inert Order
            // button and Enquire, so no Order button ever opens a different machine from the one in the row.
            $enq = 'href="enquiry.html#plan=' . rawurlencode($l) . '" data-plan="' . $e($l) . '">Enquire</a>';
            $cta = str_contains($r['url'], 'plan=')
                ? '<td class="plan-cta"><a class="btn btn--row" href="' . $e($r['url']) . '" aria-label="Order ' . $e($r['name']) . '">Order</a>'
                    . ' <a class="btn btn--row btn--row-ghost" ' . $enq . '</td>'
                : '<td class="plan-cta"><span class="btn btn--row is-disabled" role="button" aria-disabled="true" title="Online ordering coming soon. Use Enquire for now.">Order</span>'
                    . ' <a class="btn btn--row btn--row-ghost" ' . $enq . '</td>';
        }
        // A row whose link names no plan (VDS: enquiry only) links its name to the product page, not the order page.
        $nameHref = str_contains($r['url'], 'plan=') ? $r['url'] : ($r['type'] === 'Dedicated cores' ? 'vds-hosting.html' : $r['url']);
        $html[] = $indent . '<tr><th><a href="' . $e($nameHref) . '">' . $e($r['name']) . '</a>' . $badge . '</th>'
            . '<td>' . $e($r['type']) . '</td><td>' . $r['cpu'] . '</td><td>' . $r['ram'] . ' GB</td>'
            . '<td>' . $r['disk'] . ' GB</td><td>' . $e($r['bw']) . '</td>'
            . '<td><span data-cur="inr">' . $inr($r['inr']) . '</span><span data-cur="usd"><span class="cur-sep"> (US</span>' . $usd($r['inr']) . '<span class="cur-sep">)</span></span></td>' . $cta . '</tr>';
    }
    return implode("\n", $html);
};

// Find the live row for a server type and vCPU count ('vps' or 'vds').
$rowFor = static function (string $type, int $cpu) use ($rows): ?array {
    $want = $type === 'vds' ? 'Dedicated cores' : 'KVM VPS';
    foreach ($rows as $r) {
        if ($r['type'] === $want && $r['cpu'] === $cpu) {
            return $r;
        }
    }
    return null;
};
// ... and by RAM for KVM VPS (the RAM sizing guide talks in GB): the smallest plan with at least that much RAM.
$vpsByRam = static function (int $ram) use ($rows): ?array {
    $best = null;
    foreach ($rows as $r) {
        if ($r['type'] === 'KVM VPS' && $r['ram'] >= $ram && ($best === null || $r['ram'] < $best['ram'])) {
            $best = $r;
        }
    }
    return $best;
};

// ---------------------------------------------------------------- 2b. hosting catalogue: validate and compute
// Not $validPrice: its ₹100 floor is for VPS, hosting per-month equivalents go well below it.
$chars = static fn (string $s): int => (int) preg_match_all('/./su', $s);
// Text that would break a line of the llms-full.txt tables or nest a marker comment there.
$unsafe = static fn (string $s): bool => (bool) preg_match('/[\r\n]|<!--|-->/', $s);
$validateCatalog = static function ($list) use ($chars, $unsafe): array {
    $bad = static fn (string $why) => fail("catalogue invalid: $why");
    if (!is_array($list) || !$list || !array_is_list($list)) {
        $bad('data is not a non-empty list');
    }
    $cats = array_fill_keys(HOST_CATS, []);
    $ignored = [];
    $seen = [];
    foreach ($list as $i => $p) {
        if (!is_array($p)) {
            $bad("plan #$i is not an object");
        }
        $id = $p['plan_id'] ?? null;
        if (!is_int($id) || $id <= 0 || isset($seen[$id])) {
            $bad("plan #$i has a missing, invalid or duplicate plan_id");
        }
        $seen[$id] = true;
        $name = is_string($p['name'] ?? null) ? trim($p['name']) : '';
        if ($name === '' || $chars($name) > 80 || $unsafe($name)) {
            $bad("plan $id has a missing, too long or multi-line name");
        }
        $cat = $p['hosting_type']['id'] ?? null;
        if (!is_string($cat)) {
            $bad("plan $id has no hosting_type.id");
        }
        $tag = $p['tag'] ?? null;
        if ($tag !== null && (!is_string($tag) || $chars($tag) > 80 || $unsafe($tag))) {
            $bad("plan $id has an invalid tag");
        }
        $popular = $p['popular'] ?? false;
        if (!is_bool($popular)) {
            $bad("plan $id has a non-boolean popular flag");
        }
        $features = $p['features'] ?? null;
        if (!is_array($features) || !$features || !array_is_list($features)) {
            $bad("plan $id has no features");
        }
        foreach ($features as $f) {
            if (!is_string($f) || trim($f) === '' || $chars($f) > 120 || $unsafe($f)) {
                $bad("plan $id has an empty, non-text, too long or multi-line feature");
            }
        }
        $url = $p['order_url'] ?? null;
        if (!is_string($url) || !str_starts_with($url, HOST_ORDER) || preg_match('/[\s"<>]/', $url)) {
            $bad("plan $id has an invalid order_url");
        }
        // Every card says "+ GST" and llms-full.txt says "Prices exclude GST": only tax-exclusive prices can be shown.
        if (($p['tax_inclusive'] ?? null) !== false) {
            $bad("plan $id is not marked tax_inclusive:false");
        }
        $prices = $p['prices'] ?? null;
        if (!is_array($prices) || !$prices) {
            $bad("plan $id has no prices");
        }
        $pers = [];
        foreach ($prices as $pr) {
            $m = $pr['months'] ?? null;
            $minor = $pr['price']['amount_minor'] ?? null;
            if (!is_int($m) || !isset(HOST_MONTHS[$m]) || isset($pers[$m])) {
                $bad("plan $id has an unsupported or duplicate billing period");
            }
            if (($pr['price']['currency'] ?? null) !== 'INR') {
                $bad("plan $id has a non-INR price");
            }
            if (!is_int($minor) || $minor < 100 || $minor > 100000000) {
                $bad("plan $id has a missing or out-of-range price");
            }
            $mo = (int) round($minor / ($m * 100));
            if ($mo < 1) {
                $bad("plan $id has a per-month price below ₹1");
            }
            $tot = $minor / 100;
            $pers[$m] = [
                'months'   => $m,
                'minor'    => $minor,
                'mo'       => $mo,
                'moInr'    => number_format($mo),
                'moUsd'    => number_format($mo / USD_RATE, 2, '.', ''),
                'totInr'   => '₹' . number_format($tot, $minor % 100 ? 2 : 0),
                'totUsd'   => '$' . number_format($tot / USD_RATE, 2, '.', ''),
                'cycle'    => $m === 1 ? 'billed monthly' : "billed every $m months",
                'label'    => HOST_MONTHS[$m],
            ];
        }
        ksort($pers);
        if (!in_array($cat, HOST_CATS, true)) {
            $ignored[] = "$id ($cat)";
            continue;
        }
        $badge = HOST_FEATURED[(int) $id] ?? ($popular ? 'Popular' : null);
        $tagText = is_string($tag) && trim($tag) !== '' ? trim($tag) : null;
        $cats[$cat][] = [
            'id'       => $id,
            'name'     => $name,
            'tag'      => $tagText === $badge ? null : $tagText,   // never show the same words twice on one card
            'popular'  => $badge !== null,
            'badge'    => $badge,
            'features' => array_map(fn ($f) => FEATURE_TEXT[trim($f)] ?? trim($f), $features),
            'url'      => $url,
            'pers'     => $pers,
            'default'  => array_key_last($pers),
        ];
    }
    $out = [];
    foreach ($cats as $cat => $plans) {
        if (count($plans) < 1 || count($plans) > 12) {
            $bad("category $cat has " . count($plans) . ' plans (expected 1-12)');
        }
        $from = PHP_INT_MAX;
        $fromM = 0;      // the billing period (months) that gives the "from" price
        $pay = [];
        $monthly = [];   // 1-month prices: the pages say "or ₹Y/mo billed monthly"
        $periods = [];
        foreach ($plans as $p) {
            foreach ($p['pers'] as $m => $pr) {
                if ($pr['mo'] < $from) {
                    $from = $pr['mo'];
                    $fromM = $m;
                }
                $periods[$m] = true;
            }
            $pay[] = ($p['pers'][1] ?? reset($p['pers']))['minor'];   // the real payable price: monthly, else the shortest period
            if (isset($p['pers'][1])) {
                $monthly[] = $p['pers'][1]['minor'];
            }
        }
        // With no monthly-billed plan, "billed monthly" on the pages would be untrue: stop rather than print it.
        if (!$monthly) {
            $bad("category $cat has no plan with monthly billing");
        }
        $lowR = (int) round(min($monthly) / 100);   // rounded like "from" (whole rupees)
        ksort($periods);
        $fmt = static fn (int $minor): string => $minor % 100 ? number_format($minor / 100, 2, '.', '') : (string) intdiv($minor, 100);
        $out[$cat] = [
            'plans'   => $plans,
            'periods' => array_keys($periods),
            'from'    => $from,
            'fromInr' => '₹' . number_format($from),
            'fromUsd' => '$' . number_format($from / USD_RATE, 2, '.', ''),
            'fromTerm' => $fromM === 36 ? '3-year' : "$fromM-month",
            'lowInr'  => '₹' . number_format($lowR),
            'lowUsd'  => '$' . number_format($lowR / USD_RATE, 2, '.', ''),
            'low'     => $fmt(min($pay)),
            'high'    => $fmt(max($pay)),
            'count'   => count($plans),
        ];
    }
    return [$out, $ignored];
};
[$hosting, $hostIgnored] = $validateCatalog($catalog);

// The plan cards of one category, as lines (without the block's indent).
$hostCards = static function (string $cat, string $nl, string $indent) use ($hosting, $e): string {
    $l = ['<div class="grid grid--plans hplans">'];
    foreach ($hosting[$cat]['plans'] as $p) {
        $d = $p['pers'][$p['default']];
        $l[] = '  <div class="plan hplan' . ($p['popular'] ? ' plan--popular' : '') . '" data-hplan="' . $p['id'] . '">';
        if ($p['popular']) {
            $l[] = '    <span class="plan__badge">' . $e($p['badge']) . '</span>';
        }
        $l[] = '    <div class="plan__name">' . $e($p['name']) . '</div>';
        if ($p['tag'] !== null) {
            $l[] = '    <span class="hplan__tag">' . $e($p['tag']) . '</span>';
        }
        if (count($p['pers']) >= 2) {
            $l[] = '    <div class="hplan__periods" role="group" aria-label="Billing period for ' . $e($p['name']) . '" hidden>';
            foreach ($p['pers'] as $m => $pr) {
                $on = $m === $p['default'];
                $l[] = '      <button ' . ($on ? 'class="active" ' : '') . 'type="button" aria-pressed="' . ($on ? 'true' : 'false') . '"'
                    . ' data-hp-months="' . $m . '" data-hp-mo-inr="' . $e($pr['moInr']) . '" data-hp-mo-usd="' . $e($pr['moUsd']) . '"'
                    . ' data-hp-total-inr="' . $e($pr['totInr']) . '" data-hp-total-usd="' . $e($pr['totUsd']) . '"'
                    . ' data-hp-cycle="' . $e($pr['cycle']) . '">' . $e($pr['label']) . '</button>';
            }
            $l[] = '    </div>';
        }
        // Dual currency in the site-wide pattern: plain text reads "₹49 (US$0.56)/mo"; CSS shows one currency at a time.
        $l[] = '    <div class="plan__price"><sup data-cur="inr">&#8377;</sup><span data-cur="inr" data-hp="mo-inr">' . $e($d['moInr']) . '</span>'
            . '<span data-cur="usd"><span class="cur-sep"> (US</span><sup>$</sup><span data-hp="mo-usd">' . $e($d['moUsd']) . '</span><span class="cur-sep">)</span></span><small>/mo</small></div>';
        $l[] = '    <div class="plan__renew hplan__billed"><span data-cur="inr" data-hp="total-inr">' . $e($d['totInr']) . '</span>'
            . '<span data-cur="usd"><span class="cur-sep"> (US</span><span data-hp="total-usd">' . $e($d['totUsd']) . '</span><span class="cur-sep">)</span></span> <span data-hp="cycle">' . $e($d['cycle']) . '</span> + GST</div>';
        $l[] = '    <div class="plan__renew">Renews at the same price</div>';
        $l[] = '    <ul class="plan__specs hplan__features">';
        foreach ($p['features'] as $f) {
            $l[] = '      <li>' . $e($f) . '</li>';
        }
        $l[] = '    </ul>';
        $l[] = '    <a class="plan__cta' . ($p['popular'] ? ' plan__cta--primary' : '') . '" href="' . $e($p['url']) . '" aria-label="Order ' . $e($p['name']) . '">Order now</a>';
        $l[] = '  </div>';
    }
    $l[] = '</div>';
    return implode($nl, array_map(static fn ($x) => $indent . $x, $l));
};

// The plan specification table of one category (<!--hosting:table:<cat>-->), as lines (without the block's indent).
// Columns come from the catalogue's feature strings; a feature no column recognises goes to "Also includes", and a
// column no plan has is left out, so a renamed or new feature can never drop out of the table.
$hostTable = static function (string $cat, string $nl, string $indent) use ($hosting, $e): string {
    $dual = static fn (string $inrTxt, string $usdTxt): string => '<span data-cur="inr">' . $e($inrTxt) . '</span><span data-cur="usd"><span class="cur-sep"> (US</span>'
        . $e($usdTxt) . '<span class="cur-sep">)</span></span>';
    $cols = [
        'cPanel accounts' => ['/^(\d[\d,]*|Unlimited)\s+cPanel(?:\s+accounts?)?$/i', static fn ($m) => $m[1]],
        'Websites'        => ['/^(\d[\d,]*|Unlimited)\s+Domains?$/i', static fn ($m) => $m[1]],
        'Storage'         => ['/^(.+?)\s+Storage$/i', static fn ($m) => $m[1]],
        'Databases'       => ['/^(\d[\d,]*|Unlimited)\s+Databases?$/i', static fn ($m) => $m[1]],
        'CPU and RAM'     => ['/^(\d+)\s*CPU\s*&\s*(\d+)\s*GB\s+RAM$/i', static fn ($m) => $m[1] . ' CPU, ' . $m[2] . ' GB RAM'],
        'Free backups'    => ['/^(\d+)\s+Days?\s+Free\s+Backups?$/i', static fn ($m) => $m[1] . ' days'],
    ];
    $termTxt = static fn (int $m): string => $m === 1 ? '1 month' : ($m >= 24 && $m % 12 === 0 ? intdiv($m, 12) . ' years' : "$m months");
    $grid = [];
    $used = [];
    foreach ($hosting[$cat]['plans'] as $p) {
        $cells = [];
        $rest = [];
        foreach ($p['features'] as $f) {
            foreach ($cols as $head => [$re, $fmt]) {
                if (!isset($cells[$head]) && preg_match($re, $f, $m)) {
                    $cells[$head] = $fmt($m);
                    $used[$head] = true;
                    continue 2;
                }
            }
            $rest[] = $f;
        }
        $grid[] = [$p, $cells, $rest];
    }
    $heads = array_values(array_filter(array_keys($cols), static fn ($h) => isset($used[$h])));
    $l = ['<div class="table-wrap">',
          '  <table class="compare hplan-table">',
          '    <caption>' . $e(HOST_LABELS[$cat]) . ' plans compared. Prices exclude GST; every plan renews at the same price.</caption>',
          '    <thead>',
          '      <tr><th scope="col">Plan</th><th scope="col">Billed monthly</th><th scope="col">Longest term</th>'
            . implode('', array_map(static fn ($h) => '<th scope="col">' . $e($h) . '</th>', $heads)) . '<th scope="col">Also includes</th></tr>',
          '    </thead>',
          '    <tbody>'];
    foreach ($grid as [$p, $cells, $rest]) {
        $mo = $p['pers'][1] ?? null;
        $lt = $p['pers'][$p['default']];
        $row = '      <tr><th scope="row"><a href="' . $e($p['url']) . '">' . $e($p['name']) . '</a></th>'
            . '<td>' . ($mo === null ? '—' : $dual('₹' . $mo['moInr'], '$' . $mo['moUsd']) . '/mo') . '</td>'
            . '<td>' . $dual('₹' . $lt['moInr'], '$' . $lt['moUsd']) . '/mo for ' . $termTxt($lt['months']) . ' (' . $dual($lt['totInr'], $lt['totUsd']) . ' upfront)</td>';
        foreach ($heads as $h) {
            $row .= '<td>' . (isset($cells[$h]) ? $e($cells[$h]) : '—') . '</td>';
        }
        $l[] = $row . '<td>' . ($rest ? $e(implode(', ', $rest)) : '—') . '</td></tr>';
    }
    array_push($l, '    </tbody>', '  </table>', '</div>');
    return implode($nl, array_map(static fn ($x) => $indent . $x, $l));
};

// The plan table of one category in Markdown (llms-full.txt).
$hostMd = static function (string $cat) use ($hosting): string {
    $h = $hosting[$cat];
    $cell = static fn (string $s): string => str_replace('|', '\|', $s);
    $l = ['| Plan | ' . implode(' | ', array_map(static fn ($m) => HOST_MONTHS[$m], $h['periods'])) . ' | Includes |',
          '|' . str_repeat('---|', count($h['periods']) + 2)];
    foreach ($h['plans'] as $p) {
        $row = '| [' . $cell(strtr($p['name'], ['[' => '\[', ']' => '\]'])) . '](' . strtr($p['url'], ['(' => '%28', ')' => '%29']) . ') |';
        foreach ($h['periods'] as $m) {
            $pr = $p['pers'][$m] ?? null;
            $row .= ' ' . ($pr === null ? '—' : ($m === 1 ? $pr['totInr'] : $pr['totInr'] . ' (₹' . $pr['moInr'] . '/mo)')) . ' |';
        }
        $l[] = $row . ' ' . $cell(implode(', ', $p['features'])) . ' |';
    }
    $l[] = 'Prices exclude GST. Every plan renews at the same price.';
    return implode("\n", $l);
};

// ---------------------------------------------------------------- 3. apply to the site
$fromInr = $inr($from);
$fromUsd = $usd($from);
$fromNum = (string) $from;
$fromUsdNum = number_format($from / USD_RATE, 2, '.', '');

// A rupee amount as written on the site: 674, 1,348, 14,499 (never swallows a following comma).
const AMOUNT = '₹\d{1,3}(?:,\d{3})*(?!\d)';

// Replace with a literal value (callbacks, so "$" in "$7.66" is never read as a group reference).
function put(string $pattern, string $value, string $s): string
{
    $r = preg_replace_callback($pattern, static fn ($m) => $m[1] . $value . ($m[2] ?? ''), $s);
    if ($r === null) {
        fail("a replacement failed ($pattern): " . preg_last_error_msg());
    }
    return $r;
}

// Write a date that only moves forward: group 1 is kept, group 2 is the old date (or lastmod value) and is replaced
// by $today unless it is already later (set by hand, or by a run in another timezone), group 3 (optional) is kept.
function bump(string $pattern, string $today, string $s, int $limit = -1): string
{
    $r = preg_replace_callback($pattern,
        static fn ($m) => $m[1] . (strcmp(substr($m[2], 0, 10), $today) > 0 ? $m[2] : $today) . ($m[3] ?? ''), $s, $limit);
    if ($r === null) {
        fail("a date replacement failed ($pattern): " . preg_last_error_msg());
    }
    return $r;
}

// Hosting edits, applied after all VPS edits. Every region is value-based, so a second run changes nothing.
$hostEdits = static function (string $file, string $s) use ($hosting, $hostCards, $hostTable, $hostMd): string {
    $isHtml = str_ends_with($file, '.html');
    $isText = isTextFile($file);
    $catOf = static fn (string $kw): string => match (strtolower($kw)) {
        'cpanel' => 'shared', 'wordpress' => 'wordpress', default => 'reseller',
    };

    // 1. inline "from" spans: data-hosting="from-<cat>" (INR) and "from-<cat>-usd"
    foreach ($hosting as $cat => $h) {
        $s = put('/(<span\b[^>]*\bdata-hosting="from-' . $cat . '"[^>]*>)[^<]*(<\/span>)/u', $h['fromInr'], $s);
        $s = put('/(<span\b[^>]*\bdata-hosting="from-' . $cat . '-usd"[^>]*>)[^<]*(<\/span>)/u', $h['fromUsd'], $s);
        // the cheapest monthly-billed price, and the term that gives the "from" price ("3-year", "12-month")
        $s = put('/(<span\b[^>]*\bdata-hosting="monthly-' . $cat . '"[^>]*>)[^<]*(<\/span>)/u', $h['lowInr'], $s);
        $s = put('/(<span\b[^>]*\bdata-hosting="monthly-' . $cat . '-usd"[^>]*>)[^<]*(<\/span>)/u', $h['lowUsd'], $s);
        $s = put('/(<span\b[^>]*\bdata-hosting="term-' . $cat . '"[^>]*>)[^<]*(<\/span>)/u', $h['fromTerm'], $s);
    }

    // 2. plan-card blocks
    if ($isHtml) {
        $want = substr_count($s, '<!--hosting:cards:');
        $s = preg_replace_callback('/<!--hosting:cards:(shared|wordpress|reseller)-->(\R)([ \t]*)(.*?)\R[ \t]*<!--\/hosting:cards:\1-->/su',
            static fn ($m) => '<!--hosting:cards:' . $m[1] . '-->' . $m[2] . $hostCards($m[1], $m[2], $m[3]) . $m[2] . $m[3] . '<!--/hosting:cards:' . $m[1] . '-->',
            $s, -1, $got);
        if ($s === null || $got !== $want) {
            fail("malformed hosting marker in $file");
        }
        // 2b. plan specification tables
        $want = substr_count($s, '<!--hosting:table:');
        $s = preg_replace_callback('/<!--hosting:table:(shared|wordpress|reseller)-->(\R)([ \t]*)(.*?)\R[ \t]*<!--\/hosting:table:\1-->/su',
            static fn ($m) => '<!--hosting:table:' . $m[1] . '-->' . $m[2] . $hostTable($m[1], $m[2], $m[3]) . $m[2] . $m[3] . '<!--/hosting:table:' . $m[1] . '-->',
            $s, -1, $got);
        if ($s === null || $got !== $want) {
            fail("malformed hosting table marker in $file");
        }
    }

    // 3. Markdown plan tables (llms-full.txt)
    if ($isText) {
        $want = substr_count($s, '<!--hosting:md:');
        $s = preg_replace_callback('/<!--hosting:md:(shared|wordpress|reseller)-->\R.*?\R<!--\/hosting:md:\1-->/su',
            static fn ($m) => '<!--hosting:md:' . $m[1] . "-->\n" . $hostMd($m[1]) . "\n<!--/hosting:md:" . $m[1] . '-->',
            $s, -1, $got);
        if ($s === null || $got !== $want) {
            fail("malformed hosting marker in $file");
        }
    }

    // 4. plain-text canonical phrase: "<cPanel|WordPress|reseller> hosting from ₹X" (titles, meta, JSON-LD, .txt)
    $s = preg_replace_callback('/(\b(cpanel|wordpress|reseller)[ _]hosting[ _]?from\s*)₹\d{1,3}(?:,\d{3})*(?!\d)/iu',
        static fn ($m) => $m[1] . $hosting[$catOf($m[2])]['fromInr'], $s);
    // 4b. "<kw> hosting monthly from ₹Y" and the ai.txt key "<kw>_hosting_monthly_from ₹Y": the cheapest monthly-billed
    //     price. Rule 4 never matches these ("hosting" must be followed directly by "from" there).
    $s = preg_replace_callback('/(\b(cpanel|wordpress|reseller)[ _]hosting[ _]monthly[ _]from\s*)₹\d{1,3}(?:,\d{3})*(?!\d)/iu',
        static fn ($m) => $m[1] . $hosting[$catOf($m[2])]['lowInr'], $s);
    // 4c. the term after the "from" price: "<kw> hosting from ₹X/mo on a 3-year term", and the ai.txt key "<kw>_hosting_from_term 3-year"
    $s = preg_replace_callback('/(\b(cpanel|wordpress|reseller) hosting from ₹\d{1,3}(?:,\d{3})*\/mo on a )\d+-(?:month|year)(?= term\b)/iu',
        static fn ($m) => $m[1] . $hosting[$catOf($m[2])]['fromTerm'], $s);
    $s = preg_replace_callback('/^((cpanel|wordpress|reseller)_hosting_from_term[ \t]+)\d+-(?:month|year)(?=[ \t]*$)/mu',
        static fn ($m) => $m[1] . $hosting[$catOf($m[2])]['fromTerm'], $s);
    if ($s === null) {
        fail("a hosting text replacement failed on $file: " . preg_last_error_msg());
    }

    // 5. Markdown rows that name a hosting category, and the guide's "Starting price" row (text files)
    if ($isText) {
        foreach (['Web & cPanel hosting' => 'shared', 'WordPress hosting' => 'wordpress', 'Managed WordPress hosting' => 'wordpress', 'Reseller hosting' => 'reseller'] as $label => $cat) {
            $s = put('/^(\| ' . preg_quote($label, '/') . ' \|[^\n]*?)' . AMOUNT . '(?=[^₹\n]*$)()/mu', $hosting[$cat]['fromInr'], $s);
        }
        $s = put('/(Starting price \| )₹\d{1,3}(?:,\d{3})*(\/mo \| ₹)/u', $hosting['shared']['fromInr'], $s);
    }

    // 6. JSON-LD Product offers of the hosting products (real payable prices)
    if ($isHtml) {
        $want = preg_match_all('/"sku":\s*"hosting-/', $s);
        $s = preg_replace_callback('/("sku":\s*"hosting-(shared|wordpress|reseller)",\s*"offers":\s*\{\s*"@type":\s*"AggregateOffer",\s*"priceCurrency":\s*"INR",\s*"lowPrice":\s*")[0-9.]+(",\s*"highPrice":\s*")[0-9.]+(",\s*"offerCount":\s*)\d+/u',
            static fn ($m) => $m[1] . $hosting[$m[2]]['low'] . $m[3] . $hosting[$m[2]]['high'] . $m[4] . $hosting[$m[2]]['count'],
            $s, -1, $got);
        if ($s === null || $got !== $want) {
            fail("malformed hosting marker in $file");
        }
    }
    return $s;
};

// Server builder (server-builder.html): per-unit rates and slider limits for custom sizes, from the same catalogue.
// Written into <script type="application/json" id="builder-rates"> so the page never holds its own price list.
$builderRates = null;
$res = $data['resources'] ?? [];
$okRange = static fn ($r) => is_array($r) && isset($r['min'], $r['max'], $r['step']) && is_numeric($r['min']) && is_numeric($r['max'])
    && is_numeric($r['step']) && $r['min'] > 0 && $r['max'] > $r['min'] && $r['step'] > 0;
if (isset($types['vds']['units']) && $okRange($res['cpu'] ?? null) && $okRange($res['ram'] ?? null) && $okRange($res['disk'] ?? null)) {
    $b = ['round' => (string) $roundRule, 'gst' => 18];
    foreach (['vps', 'vds'] as $code) {
        $u = $types[$code]['units'] ?? [];
        foreach (['cpu', 'ram', 'disk'] as $k) {
            if (!isset($u[$k]) || !is_numeric($u[$k]) || $u[$k] <= 0 || $u[$k] > 1000000) {
                fail("builder: $code unit $k missing or out of range");
            }
        }
        $b[$code] = ['cpu' => $u['cpu'] / 100, 'ram' => $u['ram'] / 100, 'disk' => $u['disk'] / 100,
                     'bw' => (string) ($types[$code]['bandwidth_label'] ?? '')];
    }
    foreach (['cpu', 'ram', 'disk'] as $k) {
        $b['limits'][$k] = ['min' => (int) $res[$k]['min'], 'max' => (int) $res[$k]['max'], 'step' => (int) $res[$k]['step']];
    }
    $builderRates = json_encode($b, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
}

$edits = static function (string $file, string $s) use ($builderRates, $renderRows, $fromInr, $fromUsd, $fromNum, $fromUsdNum, $from, $high, $rows, $inr, $usd, $rowFor, $vpsByRam, $hostEdits): string {
    // a0. server builder rates (server-builder.html)
    if ($builderRates !== null) {
        $s = put('/(<script type="application\/json" id="builder-rates">)[^<]*(<\/script>)/u', $builderRates, $s);
    }
    // a. tagged spans
    $s = put('/(<span\b[^>]*\bdata-cloud="vps-from"[^>]*>)[^<]*(<\/span>)/u', $fromInr, $s);
    $s = put('/(<span\b[^>]*\bdata-cloud="vps-from-usd"[^>]*>)[^<]*(<\/span>)/u', $fromUsd, $s);
    $s = preg_replace_callback('/<span\b([^>]*\bdata-cloud="vps-from(-usd)?-num"[^>]*)>[^<]*<\/span>/u', static function ($m) use ($fromNum, $fromUsdNum) {
        $v = $m[2] ? $fromUsdNum : $fromNum;
        $attrs = preg_replace('/\bdata-(monthly|yearly)="[^"]*"/', 'data-$1="' . $v . '"', $m[1]);
        return '<span' . $attrs . '>' . $v . '</span>';
    }, $s);

    // a2. homepage plan cards, matched to the live VPS plan with the same vCPU count
    $planByCpu = [];
    foreach ($rows as $r) {
        if ($r['type'] === 'KVM VPS') {
            $planByCpu[$r['cpu']] ??= $r;
        }
    }
    $s = preg_replace_callback('/<(span|div|a)\b([^>]*\bdata-cloud="(plan-num|plan-usd-num|plan-name|plan-cta)"[^>]*\bdata-plan-cpu="(\d+)"[^>]*)>([^<]*)<\/\1>/u',
        static function ($m) use ($planByCpu) {
            $p = $planByCpu[(int) $m[4]] ?? null;
            if (!$p) {
                return $m[0];                       // no live plan of that size: leave the card as it is
            }
            $attrs = $m[2];
            $text  = $m[5];
            switch ($m[3]) {
                case 'plan-num':
                    $v = number_format($p['inr']);
                    $attrs = preg_replace('/\bdata-(monthly|yearly)="[^"]*"/', 'data-$1="' . $v . '"', $attrs);
                    $text = $v;
                    break;
                case 'plan-usd-num':
                    $v = number_format($p['inr'] / USD_RATE, 2, '.', '');
                    $attrs = preg_replace('/\bdata-(monthly|yearly)="[^"]*"/', 'data-$1="' . $v . '"', $attrs);
                    $text = $v;
                    break;
                case 'plan-name':
                    $text = htmlspecialchars($p['name'], ENT_QUOTES, 'UTF-8');
                    break;
                case 'plan-cta':
                    $attrs = preg_replace('/\bhref="[^"]*"/', 'href="' . htmlspecialchars($p['url'], ENT_QUOTES, 'UTF-8') . '"', $attrs);
                    $text = 'Deploy ' . htmlspecialchars($p['name'], ENT_QUOTES, 'UTF-8');
                    break;
            }
            return '<' . $m[1] . $attrs . '>' . $text . '</' . $m[1] . '>';
        }, $s);

    // a3. single prices of a specific plan anywhere in a page: data-cloud="plan-price[-usd]" data-plan-type data-plan-cpu
    $s = preg_replace_callback('/(<span\b[^>]*\bdata-cloud="(plan-price|plan-price-usd)"[^>]*\bdata-plan-type="(vps|vds)"[^>]*\bdata-plan-cpu="(\d+)"[^>]*>)[^<]*(<\/span>)/u',
        static function ($m) use ($rowFor, $inr, $usd) {
            $r = $rowFor($m[3], (int) $m[4]);
            if (!$r) {
                return $m[0];
            }
            return $m[1] . ($m[2] === 'plan-price' ? $inr($r['inr']) : $usd($r['inr'])) . $m[5];
        }, $s);

    // b. plan-row blocks (keep the "Enquire" column where the table has one)
    $s = preg_replace_callback('/<!--cloud:vps-rows-->(\R)([ \t]*)(.*?)\R[ \t]*<!--\/cloud:vps-rows-->/su', static function ($m) use ($renderRows) {
        $withCta = str_contains($m[3], 'class="plan-cta"');
        return '<!--cloud:vps-rows-->' . $m[1] . $renderRows($m[2], $withCta) . $m[1] . $m[2] . '<!--/cloud:vps-rows-->';
    }, $s);

    // c. text-only places: meta tags, JSON-LD strings, FAQ sentences, .txt files ("from" price)
    $s = put('/(KVM VPS(?: hosting)?(?: in India)?,?(?: at| from| around)? )' . AMOUNT . '()/u', $fromInr, $s);
    $s = put('/(KVM VPS hostingFrom )' . AMOUNT . '()/u', $fromInr, $s);                                  // llms-full nav chips
    $s = put('/(KVM VPS \| [^|\n]+\| [A-Z]+-1 \| )' . AMOUNT . '()/u', $fromInr, $s);                     // llms-full city tables
    $s = put('/(From \| ₹\d{1,3}(?:,\d{3})*\/mo \| ₹249\/mo \| )' . AMOUNT . '()/u', $fromInr, $s);                       // llms-full cloud comparison
    $s = put('/(kvm_vps_from\s+)' . AMOUNT . '()/u', $fromInr, $s);
    $s = put('/(\[KVM VPS hosting\]\([^)]*\):[^\n₹]*?from )' . AMOUNT . '()/u', $fromInr, $s);

    // VDS prices quoted in sentences (dedicated FAQ, contact, GPU page) and in the enquiry form
    $vds = static fn (int $cpu, string $keep) => ($r = $rowFor('vds', $cpu)) ? $inr($r['inr']) : $keep;
    $s = preg_replace_callback('/(A VDS with (\d+) pinned physical cores and \d+ GB RAM is )(' . AMOUNT . ')/u', static fn ($m) => $m[1] . $vds((int) $m[2], $m[3]), $s);
    $s = preg_replace_callback('/(VDS - (\d+) dedicated cores — )(' . AMOUNT . ')/u', static fn ($m) => $m[1] . $vds((int) $m[2], $m[3]), $s);
    $s = preg_replace_callback('/(If a )(' . AMOUNT . ')( VDS does the job)/u', static fn ($m) => $m[1] . $vds(4, $m[2]) . $m[3], $s);
    $s = preg_replace_callback('/(including saying when a )(' . AMOUNT . ')(\/mo CPU box)/u', static fn ($m) => $m[1] . $vds(8, $m[2]) . $m[3], $s);
    // vds-hosting FAQ JSON-LD (the visible FAQ uses data-cloud="plan-price" spans, so these only match the JSON-LD copy):
    //   "VDS 4 (4 dedicated cores, 16 GB RAM, ...) is ₹X/mo"  and  "VDS 8, with 8 pinned physical cores and 32 GB RAM, is ₹X/mo"
    $s = preg_replace_callback('/(VDS \d+ \((\d+) dedicated cores, [^)]*\) is )(' . AMOUNT . ')/u', static fn ($m) => $m[1] . $vds((int) $m[2], $m[3]), $s);
    $s = preg_replace_callback('/(VDS \d+, with (\d+) pinned physical cores and \d+ GB RAM, is )(' . AMOUNT . ')/u', static fn ($m) => $m[1] . $vds((int) $m[2], $m[3]), $s);

    // text tables (llms-full.txt, llms/*.txt): VPS/VDS rows matched by size "| cpu | ram GB | disk GB | bw TB | ₹X |" (+ optional
    // empty Enquire column). Group 1 is the leading "| " of the page twins' pipe tables; llms-full rows have none.
    $s = preg_replace_callback('/^(\| )?(?:(VM \d+(?: Popular)?|[A-Z][A-Za-z]+(?: Popular)?|VDS \d+(?: Cheaper option)?) \| )?((?:KVM VPS|Dedicated cores) \| )?(\d+)( dedicated cores)? \| (\d+) GB \| (\d+) GB( NVMe)? \| (\d+ TB) \| (' . AMOUNT . ') \|((?: \|)*)$/mu',
        static function ($m) use ($rows, $inr) {
            foreach ($rows as $r) {
                if ($r['cpu'] === (int) $m[4] && $r['ram'] === (int) $m[6] && $r['disk'] === (int) $m[7]
                    && ($m[3] === '' || str_starts_with($m[3], $r['type']))) {
                    // Keep " Popular" only where the row already carried it (product-page twins); a guide's own table never gets it added.
                    $badged = str_ends_with($m[2], ' Popular') && $r['badge'];
                    $name = $m[2] === '' ? '' : ($r['type'] === 'KVM VPS' ? $r['name'] . ($badged ? ' Popular' : '') : $m[2]) . ' | ';
                    return $m[1] . $name . $m[3] . $m[4] . $m[5] . ' | ' . $m[6] . ' GB | ' . $m[7] . ' GB' . $m[8] . ' | ' . $r['bw'] . ' | ' . $inr($r['inr']) . ' |' . $m[11];
                }
            }
            return $m[0];
        }, $s);

    // llms-full.txt mirrors of the homepage VPS cards, identified by their spec lines (never by name):
    //   <name>\n\n<description>\n\n₹X/mo\n\n18% GST extra\n\nvCPU<n>\n\nMemory<m> GB\n\nStorage<d> GB NVMe
    $s = preg_replace_callback('/^([^\r\n]+)(\R\R[^\r\n]+\R\R)(' . AMOUNT . ')(\/mo\R\R18% GST extra\R\RvCPU(\d+)\R\RMemory(\d+) GB\R\RStorage(\d+) GB NVMe)$/mu',
        static function ($m) use ($rows, $inr) {
            foreach ($rows as $r) {
                if ($r['type'] === 'KVM VPS' && $r['cpu'] === (int) $m[5] && $r['ram'] === (int) $m[6] && $r['disk'] === (int) $m[7]) {
                    return $r['name'] . $m[2] . $inr($r['inr']) . $m[4];
                }
            }
            return $m[0];
        }, $s);
    // llms-full.txt mirrors of headings and single cells that show the "from" price
    // (anchored to text unique to the VPS sections: every product page has its own "### Plan comparison / From ₹X")
    $s = put('/^(From )' . AMOUNT . '(\/mo · excl\. GST\R\RPlan \| Type \| vCPU \| RAM \| NVMe \| Transfer \| Monthly \|)$/mu', $fromInr, $s);
    $s = put('/(### VPS, VDS &(?:amp;)? dedicated\R\RFrom )' . AMOUNT . '()/u', $fromInr, $s);
    $s = put('/(Starting price \| ₹\d{1,3}(?:,\d{3})*\/mo \| )' . AMOUNT . '()/u', $fromInr, $s);
    $s = put('/(kvm vps from \| )' . AMOUNT . '()/u', $fromInr, $s);
    $s = preg_replace_callback('/(We would rather sell you the )(' . AMOUNT . ')( plan that fits than the )(' . AMOUNT . ')/u',
        static fn ($m) => $m[1] . $inr($rows[0]['inr']) . $m[3] . (($r = $rowFor('vps', 8)) ? $inr($r['inr']) : $m[4]), $s);
    // RAM guide text (llms-full.txt, llms/*.txt): "| 8 GB | ₹X/mo |", "| 8–16 GB | ₹X–₹Y/mo |", "| 16 GB+ | ₹X/mo |"
    // (a twin row may open with "| ", as in "| Small site | 8 GB | ₹X/mo |": group 1 allows that one leading pipe)
    $s = preg_replace_callback('/^((?:\| )?[^|\r\n]*)(\| (\d+)(?:–(\d+))? GB\+? \| )(' . AMOUNT . ')(?:–(' . AMOUNT . '))?(\/mo \|)$/mu',
        static function ($m) use ($vpsByRam, $inr) {
            if (preg_match('/Tally|Windows/i', $m[1])) {
                return $m[0];                    // other products in the same guide keep their own prices
            }
            $m = [$m[0], $m[1] . $m[2], $m[3], $m[4], $m[5], $m[6] ?? '', $m[7]];
            $a = $vpsByRam((int) $m[2]);
            if (!$a) {
                return $m[0];
            }
            $out = $m[1] . $inr($a['inr']);
            if (($m[5] ?? '') !== '') {
                $b = $m[3] !== '' ? $vpsByRam((int) $m[3]) : null;
                $out .= '–' . ($b ? $inr($b['inr']) : $m[5]);
            }
            return $out . $m[6];
        }, $s);

    // enquiry form options name a specific size: price each one from the live plan of that size
    $s = preg_replace_callback('/(KVM VPS - (\d+) vCPU \/ (\d+) GB — )' . AMOUNT . '/u', static function ($m) use ($rows, $inr) {
        foreach ($rows as $r) {
            if ($r['type'] === 'KVM VPS' && $r['cpu'] === (int) $m[2] && $r['ram'] === (int) $m[3]) {
                return $m[1] . $inr($r['inr']);
            }
        }
        return $m[0];   // no live plan of that size: leave as is
    }, $s);

    // links that preselect an enquiry-form plan, enquiry.html#plan=<rawurlencoded label> (older pages: ?plan=): re-price the label like the
    // <option> values above, so the link keeps matching an option (enquiry.js looks the value up exactly)
    $s = preg_replace_callback('/(enquiry\.html[?#]plan=)([^"\'&#\s<>]+)/u', static function ($m) use ($rows, $rowFor, $inr) {
        $old = rawurldecode($m[2]);
        $new = preg_replace_callback('/^(VDS - (\d+) dedicated cores — )(' . AMOUNT . ')(\/mo)$/u',
            static fn ($n) => $n[1] . (($r = $rowFor('vds', (int) $n[2])) ? $inr($r['inr']) : $n[3]) . $n[4], $old);
        $new = $new === null ? null : preg_replace_callback('/^(KVM VPS - (\d+) vCPU \/ (\d+) GB — )(' . AMOUNT . ')(\/mo)$/u', static function ($n) use ($rows, $inr) {
            foreach ($rows as $r) {
                if ($r['type'] === 'KVM VPS' && $r['cpu'] === (int) $n[2] && $r['ram'] === (int) $n[3]) {
                    return $n[1] . $inr($r['inr']) . $n[5];
                }
            }
            return $n[0];
        }, $new);
        if ($new === null) {
            fail('an enquiry link replacement failed: ' . preg_last_error_msg());
        }
        return $new === $old ? $m[0] : $m[1] . rawurlencode($new);
    }, $s);

    // d. the VPS product's price markup for Google
    if ($file === 'vps-hosting.html') {
        $s = put('/("lowPrice":\s*")\d+(")/', (string) $from, $s);
        $s = put('/("offerCount":\s*)\d+()/', (string) count($rows), $s);
        if (preg_match('/"highPrice":\s*"\d+"/', $s)) {
            $s = put('/("highPrice":\s*")\d+(")/', (string) $high, $s);
        } else {
            $s = preg_replace_callback('/(\R([ \t]*)"lowPrice":\s*"\d+",)/', static fn ($m) => $m[1] . "\n" . $m[2] . '"highPrice": "' . $high . '",', $s, 1);
        }
    }
    return $hostEdits($file, $s);
};

// Boilerplate the renderer also edits (the site-wide "KVM VPS hosting - From ₹X" cross-link chips, and the
// "KVM VPS ... from ₹X" line in the header's Cloud dropdown on every page).
// A change there alone is not a content change: Google wants lastmod to follow the main content only.
$withoutBoilerplate = static fn (string $html): string => (string) preg_replace(
    ['/<a class="region"[^>]*>.*?<\/a>/su', '/<nav class="nav-links"[^>]*>.*?<\/nav>/su'], '', $html);

$changed = [];
$mainChanged = [];   // pages whose main content changed: they get a new lastmod and dateModified
$today = date('Y-m-d');
$todayText = date('j F Y');   // "13 November 2026", the visible text of <time data-updated>
$files = array_merge(glob("$root/*.html") ?: [], array_map(static fn ($f) => "$root/$f", TEXT_FILES), glob("$root/llms/*.txt") ?: []);
foreach ($files as $path) {
    if (!is_file($path)) {
        continue;
    }
    $name = substr($path, strlen($root) + 1);   // relative to the site root: "vps-hosting.html", "llms/vps-hosting.txt"
    $old = (string) file_get_contents($path);
    $new = $edits($name, $old);
    if ($new === null || $new === '') {
        fail('a replacement failed on ' . $name . ' (' . preg_last_error_msg() . ')');
    }
    if ($new === $old) {
        continue;
    }
    if (str_ends_with($name, '.html') && $withoutBoilerplate($new) !== $withoutBoilerplate($old)) {
        $mainChanged[] = $name;
        // keep the page's structured data, article meta and visible "Updated" date in step with its sitemap lastmod
        // dates only move forward (bump): a run never writes a date older than the one already on the page
        $new = bump('/("dateModified":\s*")(\d{4}-\d{2}-\d{2})/', $today, $new);
        $new = bump('/(<meta\s+property="article:modified_time"\s+content=")(\d{4}-\d{2}-\d{2})/', $today, $new);
        $new = preg_replace_callback('/<time\b([^>]*\bdata-updated(?=[\s>=])[^>]*)>[^<]*<\/time>/u',
            static fn ($m) => preg_match('/\bdatetime="(\d{4}-\d{2}-\d{2})/', $m[1], $d) && strcmp($d[1], $today) > 0
                ? $m[0]
                : '<time' . preg_replace('/\bdatetime="[^"]*"/', 'datetime="' . $today . '"', $m[1]) . '>' . $todayText . '</time>', $new);
        if ($new === null) {
            fail("a date replacement failed on $name");
        }
    }
    // the "last updated" line of llms.txt / llms-full.txt / llms/*.txt ("Updated: YYYY-MM-DD", first one only) and ai.txt ("last_updated  YYYY-MM-DD")
    if (isTextFile($name)) {
        $new = bump('/^(Updated:[ \t]+)(\d{4}-\d{2}-\d{2})(?=[ \t]*$)/m', $today, $new, 1);
        $new = bump('/^(last_updated[ \t]+)(\d{4}-\d{2}-\d{2})(?=[ \t]*$)/m', $today, $new);
    }
    $changed[$name] = [$path, $new];
}

// sitemap lastmod for pages whose content changed.
// Works with a flat sitemap.xml or with sitemap.xml as a <sitemapindex> over sitemap-*.xml category files:
// a changed page gets today's <lastmod> in whichever <urlset> lists it, and the index entry of that file follows.
if ($mainChanged) {
    $pageLocs = array_map(static fn ($f) => 'https://bigdomainhost.in/' . ($f === 'index.html' ? '' : $f), $mainChanged);
    $touchedChildren = [];
    foreach (glob("$root/sitemap*.xml") ?: [] as $smPath) {
        $sm = $oldSm = (string) file_get_contents($smPath);
        if (!str_contains($sm, '<urlset')) {
            continue;
        }
        foreach ($pageLocs as $loc) {
            $sm = bump('/(<loc>' . preg_quote($loc, '/') . '<\/loc>\s*<lastmod>)([^<]*)/', $today, $sm);
        }
        if ($sm !== $oldSm) {
            $changed[basename($smPath)] = [$smPath, $sm];
            $touchedChildren[] = basename($smPath);
        }
    }
    $indexPath = "$root/sitemap.xml";
    if ($touchedChildren && is_file($indexPath)) {
        $idx = $oldIdx = (string) file_get_contents($indexPath);
        if (str_contains($idx, '<sitemapindex')) {
            foreach ($touchedChildren as $child) {
                // the index lastmod of a category = its newest page lastmod
                preg_match_all('/<lastmod>(\d{4}-\d{2}-\d{2})/', $changed[$child][1], $lm);
                $newest = $lm[1] ? max($lm[1]) : $today;
                $idx = put('/(<loc>https:\/\/bigdomainhost\.in\/' . preg_quote($child, '/') . '<\/loc>\s*<lastmod>)[^<]*()/', $newest, $idx);
            }
            if ($idx !== $oldIdx) {
                $changed['sitemap.xml'] = [$indexPath, $idx];
            }
        }
    }
}

$summary = sprintf('from %s (%s), %d rows, high %s', $fromInr, $fromUsd, count($rows), $inr($high))
    . sprintf('; hosting from %s/%s/%s (%d plans)', $hosting['shared']['fromInr'], $hosting['wordpress']['fromInr'], $hosting['reseller']['fromInr'],
        array_sum(array_column($hosting, 'count')))
    . ($hostIgnored ? '; ignored plans ' . implode(', ', $hostIgnored) : '');
if (!$changed) {
    out("no change - $summary");
    exit(0);
}
if ($dry) {
    out('DRY RUN would update ' . count($changed) . ' file(s): ' . implode(', ', array_keys($changed)) . " - $summary");
    exit(0);
}
// Two phases: write every temp file first (a failure here removes them all and leaves the site untouched),
// then rename them into place one after another, pages before the sitemaps.
$tmps = [];
foreach ($changed as $name => [$path, $content]) {
    $tmp = "$path.tmp-render";
    $tmps[$name] = $tmp;
    if (file_put_contents($tmp, $content) === false || !chmod($tmp, fileperms($path) & 0777)) {
        array_map(static fn ($t) => @unlink($t), $tmps);
        fail("could not write $name");
    }
}
uksort($tmps, static fn ($a, $b) => (int) str_starts_with($a, 'sitemap') <=> (int) str_starts_with($b, 'sitemap'));
foreach ($tmps as $name => $tmp) {
    if (!rename($tmp, $changed[$name][0])) {
        array_map(static fn ($t) => @unlink($t), $tmps);
        out("ERROR: could not move $name into place - files before it in this list were updated: " . implode(', ', array_keys($tmps)));
        exit(1);
    }
}
@file_put_contents("$dir/last.json", json_encode(['at' => date('c'), 'from' => $from, 'high' => $high, 'rows' => $rows, 'hosting' => array_map(static fn ($h) => [
    'from'  => $h['from'],
    'low'   => $h['low'],
    'high'  => $h['high'],
    'plans' => array_map(static fn ($p) => ['plan_id' => $p['id'], 'name' => $p['name'], 'prices' => array_map(static fn ($pr) => $pr['minor'] / 100, $p['pers'])], $h['plans']),
], $hosting)], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
out('updated ' . count($changed) . ' file(s): ' . implode(', ', array_keys($changed)) . " - $summary");
