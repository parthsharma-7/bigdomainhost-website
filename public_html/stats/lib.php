<?php
// Bigdomainhost first-party analytics: shared helpers for the collector (/v.php)
// and the dashboard (/stats/). No cookies on visitors, no IP addresses stored.
declare(strict_types=1);

if (PHP_SAPI !== 'cli' && basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'lib.php') {
    http_response_code(404);
    exit;
}

/** Folder outside the web root that holds the database, daily salt and dashboard password hash. */
function bdh_data_dir(): string
{
    $home = getenv('HOME') ?: dirname(__DIR__, 2);
    foreach ([dirname(__DIR__, 2) . '/bdh-analytics', $home . '/bdh-analytics'] as $dir) {
        if (is_dir($dir) || @mkdir($dir, 0700, true)) {
            if (!is_file($dir . '/.htaccess')) {
                @file_put_contents($dir . '/.htaccess', "Require all denied\n");
            }
            return $dir;
        }
    }
    throw new RuntimeException('analytics data folder is not writable');
}

function bdh_db(): PDO
{
    static $pdo = null;
    if ($pdo) {
        return $pdo;
    }
    $pdo = new PDO('sqlite:' . bdh_data_dir() . '/analytics.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; PRAGMA synchronous=NORMAL;');
    $pdo->exec('CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY,
        ts INTEGER NOT NULL,          -- unix seconds, UTC
        day TEXT NOT NULL,            -- YYYY-MM-DD in IST
        vid TEXT NOT NULL,            -- daily visitor hash (rotates every day, not reversible)
        type TEXT NOT NULL,           -- pageview | leave | click
        path TEXT NOT NULL,
        title TEXT,
        ref TEXT,                     -- referrer URL (external only)
        ref_host TEXT,
        source TEXT,                  -- classified source, e.g. Google, ChatGPT, Direct
        channel TEXT,                 -- Search | AI | Social | Referral | Direct | Campaign
        utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
        country TEXT, region TEXT, city TEXT,
        device TEXT, browser TEXT, os TEXT,
        screen INTEGER, lang TEXT,
        target TEXT,                  -- click: what was clicked (order, whatsapp, call, email, enquiry, outbound)
        target_url TEXT,
        duration INTEGER              -- leave: seconds on page
    )');
    $pdo->exec('CREATE INDEX IF NOT EXISTS ev_day ON events(day)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS ev_ts ON events(ts)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS ev_vid ON events(vid, ts)');
    return $pdo;
}

function bdh_today_ist(?int $ts = null): string
{
    return (new DateTimeImmutable('@' . ($ts ?? time())))->setTimezone(new DateTimeZone('Asia/Kolkata'))->format('Y-m-d');
}

/** Random salt that changes every IST day; yesterday's is deleted, so old hashes cannot be recomputed. */
function bdh_daily_salt(): string
{
    $dir = bdh_data_dir();
    $day = bdh_today_ist();
    $file = "$dir/salt-$day.key";
    if (!is_file($file)) {
        foreach (glob("$dir/salt-*.key") ?: [] as $old) {
            @unlink($old);
        }
        $fh = @fopen($file, 'x');
        if ($fh) {
            fwrite($fh, bin2hex(random_bytes(32)));
            fclose($fh);
            @chmod($file, 0600);
        }
    }
    return (string) @file_get_contents($file);
}

function bdh_client_ip(): string
{
    return (string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '');
}

function bdh_is_bot(string $ua): bool
{
    if ($ua === '' || strlen($ua) < 20) {
        return true;
    }
    return (bool) preg_match('/bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|phantom|puppeteer|playwright|selenium|curl|wget|python|httpclient|java\/|go-http|axios|node-fetch|monitor|uptime|scan|semrush|ahrefs|mj12|dataforseo|facebookexternalhit|whatsapp\/|telegram|discord|skype|validator|externalagent|externalfetcher|webindexer|bytespider|petalsearch|\(\+https?:|; \+https?:/i', $ua);
}

// Networks that only serve bots: proxy-rental and cloud ranges that sent fake
// browser visits (checked against ARIN, 17 Dec 2026). Add ranges here as found.
const BDH_BOT_NETS = [
    '147.53.112.0/20', '152.44.101.0/24', '168.91.11.0/24', '209.163.117.0/24', '24.235.12.0/23', // Blazing SEO (proxies)
    '149.57.0.0/16',    // LogicWeb (hosting)
    '136.162.156.0/24', '151.245.171.0/24', '160.202.107.0/24', '161.114.102.0/24', '172.82.158.0/24',
    '192.132.155.0/24', '192.6.127.0/24', '198.29.81.0/24', '64.69.120.0/24', // leased proxy blocks, 16 Dec burst
    '2a03:2880::/29',   // Meta crawlers
    '2600:1900::/28',   // Google Cloud
];

function bdh_is_bot_ip(string $ip): bool
{
    $bin = @inet_pton($ip);
    if ($bin === false) {
        return false;
    }
    foreach (BDH_BOT_NETS as $cidr) {
        [$net, $len] = explode('/', $cidr);
        $nb = inet_pton($net);
        if (strlen($nb) !== strlen($bin)) {
            continue;
        }
        $bytes = intdiv((int) $len, 8);
        $bits = (int) $len % 8;
        if (substr($bin, 0, $bytes) !== substr($nb, 0, $bytes)) {
            continue;
        }
        if ($bits === 0) {
            return true;
        }
        $mask = (0xff << (8 - $bits)) & 0xff;
        if ((ord($bin[$bytes]) & $mask) === (ord($nb[$bytes]) & $mask)) {
            return true;
        }
    }
    return false;
}

/** @return array{0:string,1:string,2:string} device, browser, os */
function bdh_parse_ua(string $ua): array
{
    $device = preg_match('/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i', $ua) ? 'Tablet'
        : (preg_match('/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i', $ua) ? 'Mobile' : 'Desktop');
    $browser = match (true) {
        (bool) preg_match('/Edg\//', $ua) => 'Edge',
        (bool) preg_match('/OPR\/|Opera/', $ua) => 'Opera',
        (bool) preg_match('/SamsungBrowser/', $ua) => 'Samsung Internet',
        (bool) preg_match('/UCBrowser/', $ua) => 'UC Browser',
        (bool) preg_match('/Firefox\/|FxiOS/', $ua) => 'Firefox',
        (bool) preg_match('/Chrome\/|CriOS/', $ua) => 'Chrome',
        (bool) preg_match('/Safari\//', $ua) => 'Safari',
        default => 'Other',
    };
    $os = match (true) {
        (bool) preg_match('/Windows/', $ua) => 'Windows',
        (bool) preg_match('/Android/', $ua) => 'Android',
        (bool) preg_match('/iPhone|iPad|iPod/', $ua) => 'iOS',
        (bool) preg_match('/Mac OS X|Macintosh/', $ua) => 'macOS',
        (bool) preg_match('/CrOS/', $ua) => 'ChromeOS',
        (bool) preg_match('/Linux/', $ua) => 'Linux',
        default => 'Other',
    };
    return [$device, $browser, $os];
}

/**
 * Work out where a visit came from.
 * @return array{0:string,1:string} source, channel
 */
function bdh_classify(string $refHost, string $utmSource, string $utmMedium): array
{
    $h = strtolower(preg_replace('/^www\./', '', $refHost));
    $u = strtolower($utmSource);
    $map = [
        // AI assistants
        '/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/' => ['ChatGPT', 'AI'],
        '/(^|\.)perplexity\.ai$/' => ['Perplexity', 'AI'],
        '/(^|\.)claude\.ai$|(^|\.)anthropic\.com$/' => ['Claude', 'AI'],
        '/(^|\.)copilot\.microsoft\.com$|(^|\.)copilot\.cloud\.microsoft$/' => ['Copilot', 'AI'],
        '/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$/' => ['Gemini', 'AI'],
        '/(^|\.)you\.com$|(^|\.)phind\.com$|(^|\.)meta\.ai$|(^|\.)deepseek\.com$|(^|\.)grok\.com$|(^|\.)x\.ai$/' => ['Other AI', 'AI'],
        // Search engines
        '/(^|\.)google\.[a-z.]+$/' => ['Google', 'Search'],
        '/(^|\.)bing\.com$/' => ['Bing', 'Search'],
        '/(^|\.)duckduckgo\.com$/' => ['DuckDuckGo', 'Search'],
        '/(^|\.)search\.brave\.com$/' => ['Brave Search', 'Search'],
        '/(^|\.)yahoo\.[a-z.]+$/' => ['Yahoo', 'Search'],
        '/(^|\.)yandex\.[a-z.]+$/' => ['Yandex', 'Search'],
        '/(^|\.)ecosia\.org$/' => ['Ecosia', 'Search'],
        // Social and communities
        '/(^|\.)(facebook\.com|fb\.com|m\.facebook\.com|l\.facebook\.com|lm\.facebook\.com)$/' => ['Facebook', 'Social'],
        '/(^|\.)instagram\.com$|(^|\.)l\.instagram\.com$/' => ['Instagram', 'Social'],
        '/(^|\.)(t\.co|x\.com|twitter\.com)$/' => ['X (Twitter)', 'Social'],
        '/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/' => ['LinkedIn', 'Social'],
        '/(^|\.)youtube\.com$|(^|\.)youtu\.be$/' => ['YouTube', 'Social'],
        '/(^|\.)reddit\.com$/' => ['Reddit', 'Social'],
        '/(^|\.)quora\.com$/' => ['Quora', 'Social'],
        '/(^|\.)pinterest\.[a-z.]+$/' => ['Pinterest', 'Social'],
        '/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/' => ['WhatsApp', 'Social'],
        '/(^|\.)t\.me$|(^|\.)telegram\.org$/' => ['Telegram', 'Social'],
        '/(^|\.)mastodon\.social$/' => ['Mastodon', 'Social'],
        '/(^|\.)dev\.to$/' => ['dev.to', 'Referral'],
        '/(^|\.)medium\.com$/' => ['Medium', 'Referral'],
        '/(^|\.)hashnode\.(dev|com)$/' => ['Hashnode', 'Referral'],
        '/(^|\.)github\.com$/' => ['GitHub', 'Referral'],
        '/(^|\.)substack\.com$/' => ['Substack', 'Referral'],
        '/(^|\.)hostadvice\.com$/' => ['HostAdvice', 'Referral'],
        '/(^|\.)hostingseekers\.com$/' => ['HostingSeekers', 'Referral'],
        '/(^|\.)trustpilot\.com$/' => ['Trustpilot', 'Referral'],
        '/(^|\.)cloud\.bigdomainhost\.com$/' => ['Client area', 'Referral'],
    ];
    if ($u !== '') {
        foreach ($map as $re => $hit) {
            if (preg_match($re, $u) || stripos($hit[0], $u) === 0) {
                return [$hit[0], $hit[1]];
            }
        }
        if (preg_match('/chatgpt|openai/', $u)) {
            return ['ChatGPT', 'AI'];
        }
        return [$utmSource, 'Campaign'];
    }
    if ($h === '') {
        return ['Direct', 'Direct'];
    }
    foreach ($map as $re => $hit) {
        if (preg_match($re, $h)) {
            return $hit;
        }
    }
    return [$h, 'Referral'];
}

function bdh_clip(?string $s, int $max): ?string
{
    if ($s === null) {
        return null;
    }
    $s = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '');
    return $s === '' ? null : mb_substr($s, 0, $max);
}

function h(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
