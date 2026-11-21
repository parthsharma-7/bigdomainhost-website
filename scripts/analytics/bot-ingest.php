<?php
// Reads the site's access log and records visits from AI and search bots into
// analytics.sqlite (table bot_hits). Run hourly from cron; pass --backfill once
// to also read this month's archived log.
declare(strict_types=1);

$home = getenv('HOME') ?: '/home/bigdomai';
$dbFile = $home . '/bdh-analytics/analytics.sqlite';
$live = $home . '/access-logs/bigdomainhost.com-ssl_log';

// [display name, UA regex, kind]  kind: user = fetched live for a person's question,
// search = building an AI/search index, training = model training crawler
const BOTS = [
    ['ChatGPT', '/ChatGPT-User/i', 'user'],
    ['OpenAI search', '/OAI-SearchBot/i', 'search'],
    ['OpenAI training', '/GPTBot/i', 'training'],
    ['Claude', '/Claude-User/i', 'user'],
    ['Claude search', '/Claude-SearchBot/i', 'search'],
    ['Claude training', '/ClaudeBot/i', 'training'],
    ['Perplexity', '/Perplexity-User/i', 'user'],
    ['Perplexity search', '/PerplexityBot/i', 'search'],
    ['DuckDuckGo AI', '/DuckAssistBot/i', 'user'],
    ['Mistral', '/MistralAI-User/i', 'user'],
    ['Meta AI', '/meta-externalfetcher/i', 'user'],
    ['Meta AI training', '/meta-externalagent/i', 'training'],
    ['Bing / Copilot', '/bingbot/i', 'search'],
    ['Google', '/Googlebot/i', 'search'],
    ['Apple (Siri, Spotlight)', '/Applebot/i', 'search'],
    ['Amazon', '/Amazonbot/i', 'search'],
    ['You.com', '/YouBot/i', 'search'],
    ['Common Crawl', '/CCBot/i', 'training'],
    ['ByteDance', '/Bytespider/i', 'training'],
];

$db = new PDO('sqlite:' . $dbFile);
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
$db->exec('CREATE TABLE IF NOT EXISTS bot_hits (
    ts INTEGER NOT NULL, day TEXT NOT NULL, bot TEXT NOT NULL, kind TEXT NOT NULL,
    path TEXT NOT NULL, status INTEGER NOT NULL, ip TEXT NOT NULL,
    UNIQUE(ts, ip, path, bot))');
$db->exec('CREATE INDEX IF NOT EXISTS bh_day ON bot_hits(day)');
$db->exec('CREATE TABLE IF NOT EXISTS bot_state (file TEXT PRIMARY KEY, ino INTEGER, pos INTEGER)');

$ins = $db->prepare('INSERT OR IGNORE INTO bot_hits (ts, day, bot, kind, path, status, ip) VALUES (?,?,?,?,?,?,?)');
$ist = new DateTimeZone('Asia/Kolkata');
$re = '/^(\S+) \S+ \S+ \[([^\]]+)\] "(?:GET|HEAD|POST) (\S+)[^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"/';

function ingest_line(string $line): int
{
    global $re, $ins, $ist;
    if (!preg_match($re, $line, $m)) {
        return 0;
    }
    [, $ip, $time, $path, $status, $ua] = $m;
    if (str_starts_with($ip, '127.') || $ip === '::1') {
        return 0; // local requests with spoofed bot names
    }
    foreach (BOTS as [$name, $rx, $kind]) {
        if (preg_match($rx, $ua)) {
            $dt = DateTime::createFromFormat('d/M/Y:H:i:s O', $time);
            if (!$dt) {
                return 0;
            }
            $path = strtok($path, '?') ?: '/';
            if (preg_match('/\.(css|js|png|jpe?g|webp|svg|ico|woff2?|xml|txt)$/i', $path) && $path !== '/llms.txt' && $path !== '/llms-full.txt') {
                return 0; // only pages and the llms files
            }
            $ts = $dt->getTimestamp();
            $ins->execute([$ts, $dt->setTimezone($ist)->format('Y-m-d'), $name, $kind, substr($path, 0, 300), (int) $status, $ip]);
            return $ins->rowCount();
        }
    }
    return 0;
}

$added = 0;
$db->beginTransaction();

if (in_array('--backfill', $argv, true)) {
    foreach (glob($home . '/logs/bigdomainhost.com-ssl_log-*.gz') ?: [] as $gz) {
        $fh = gzopen($gz, 'r');
        while ($fh && ($line = gzgets($fh)) !== false) {
            $added += ingest_line($line);
        }
        if ($fh) {
            gzclose($fh);
        }
    }
}

if (is_readable($live)) {
    $st = stat($live);
    $q = $db->prepare('SELECT ino, pos FROM bot_state WHERE file = ?');
    $q->execute([$live]);
    $state = $q->fetch(PDO::FETCH_ASSOC) ?: ['ino' => 0, 'pos' => 0];
    $pos = ((int) $state['ino'] === $st['ino'] && (int) $state['pos'] <= $st['size']) ? (int) $state['pos'] : 0;
    $fh = fopen($live, 'r');
    fseek($fh, $pos);
    while (($line = fgets($fh)) !== false) {
        $added += ingest_line($line);
    }
    $pos = ftell($fh);
    fclose($fh);
    $db->prepare('INSERT OR REPLACE INTO bot_state (file, ino, pos) VALUES (?,?,?)')->execute([$live, $st['ino'], $pos]);
}

$db->commit();
echo "added $added\n";
