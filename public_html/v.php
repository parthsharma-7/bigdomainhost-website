<?php
// Bigdomainhost first-party analytics collector. Receives small beacons from
// assets/js/main.js. Stores no IP address and sets no cookie; the visitor id is
// a hash of (daily random salt + IP + browser), so it changes every day.
declare(strict_types=1);
require __DIR__ . '/stats/lib.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    exit;
}

// Only accept beacons from our own pages.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !preg_match('#^https://(www\.)?bigdomainhost\.(com|in)$#', $origin)) {
    http_response_code(403);
    exit;
}

$ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
if (bdh_is_bot($ua) || bdh_is_bot_ip(bdh_client_ip())) {
    http_response_code(204);
    exit;
}

$raw = file_get_contents('php://input', false, null, 0, 8192);
$d = json_decode((string) $raw, true);
if (!is_array($d)) {
    http_response_code(400);
    exit;
}

$type = in_array($d['t'] ?? '', ['pageview', 'leave', 'click'], true) ? $d['t'] : null;
$path = bdh_clip(is_string($d['p'] ?? null) ? $d['p'] : null, 300);
if ($type === null || $path === null || $path[0] !== '/') {
    http_response_code(400);
    exit;
}
// Drop query strings except the plan on enquiry links; they can carry personal data.
$path = preg_replace('/\?(?!plan=).*$/', '', $path);

$now = time();
$vid = substr(hash('sha256', bdh_daily_salt() . '|' . bdh_client_ip() . '|' . $ua), 0, 20);

try {
    $db = bdh_db();

    // Basic flood control: at most 400 events per visitor per day.
    $st = $db->prepare('SELECT COUNT(*) FROM events WHERE vid = ? AND day = ?');
    $st->execute([$vid, bdh_today_ist($now)]);
    if ((int) $st->fetchColumn() >= 400) {
        http_response_code(204);
        exit;
    }

    $ref = bdh_clip(is_string($d['r'] ?? null) ? $d['r'] : null, 500);
    $refHost = '';
    if ($ref !== null) {
        $refHost = strtolower((string) parse_url($ref, PHP_URL_HOST));
        if ($refHost === '' || preg_match('/(^|\.)bigdomainhost\.(com|in)$/', $refHost) && $refHost !== 'cloud.bigdomainhost.com') {
            $ref = null;
            $refHost = '';
        } else {
            // Keep the search query for search engines that still pass it; strip everything else after "?".
            $q = (string) parse_url($ref, PHP_URL_QUERY);
            parse_str($q, $qs);
            $keep = array_intersect_key($qs, ['q' => 1, 'p' => 1, 'query' => 1]);
            $ref = preg_replace('/\?.*$/', '', $ref) . ($keep ? '?' . http_build_query($keep) : '');
        }
    }
    $utmS = bdh_clip(is_string($d['us'] ?? null) ? $d['us'] : null, 80) ?? '';
    $utmM = bdh_clip(is_string($d['um'] ?? null) ? $d['um'] : null, 80);
    $utmC = bdh_clip(is_string($d['uc'] ?? null) ? $d['uc'] : null, 120);
    [$source, $channel] = bdh_classify($refHost, $utmS, (string) $utmM);

    // For "leave" and "click" events, inherit where this visit came from.
    if ($type !== 'pageview') {
        $prev = $db->prepare("SELECT source, channel, ref, ref_host FROM events WHERE vid = ? AND type = 'pageview' AND ts > ? ORDER BY ts DESC LIMIT 1");
        $prev->execute([$vid, $now - 1800]);
        if ($row = $prev->fetch()) {
            [$source, $channel, $ref, $refHost] = [$row['source'], $row['channel'], $row['ref'], $row['ref_host']];
        }
    } elseif ($channel === 'Direct') {
        // An internal page view inside an ongoing visit keeps the visit's original source.
        $prev = $db->prepare("SELECT source, channel FROM events WHERE vid = ? AND type = 'pageview' AND ts > ? ORDER BY ts DESC LIMIT 1");
        $prev->execute([$vid, $now - 1800]);
        if (($row = $prev->fetch()) && !empty($d['in'])) {
            [$source, $channel] = [$row['source'], $row['channel']];
        }
    }

    [$device, $browser, $os] = bdh_parse_ua($ua);
    $country = strtoupper(substr((string) ($_SERVER['HTTP_CF_IPCOUNTRY'] ?? ''), 0, 2));
    if ($country === 'XX' || $country === 'T1') {
        $country = '';
    }
    $region = bdh_clip($_SERVER['HTTP_CF_REGION'] ?? null, 80);
    $city = bdh_clip($_SERVER['HTTP_CF_IPCITY'] ?? null, 80);

    $target = in_array($d['k'] ?? '', ['order', 'login', 'register', 'whatsapp', 'call', 'email', 'enquiry', 'outbound'], true) ? $d['k'] : null;
    $targetUrl = bdh_clip(is_string($d['ku'] ?? null) ? preg_replace('/^(mailto:|tel:).*/', '$1', $d['ku']) : null, 300);
    $duration = isset($d['s']) ? max(0, min(7200, (int) $d['s'])) : null;

    $ins = $db->prepare('INSERT INTO events (ts, day, vid, type, path, title, ref, ref_host, source, channel, utm_source, utm_medium, utm_campaign,
        country, region, city, device, browser, os, screen, lang, target, target_url, duration)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    $ins->execute([
        $now, bdh_today_ist($now), $vid, $type, $path,
        bdh_clip(is_string($d['ti'] ?? null) ? $d['ti'] : null, 160),
        $ref, $refHost ?: null, $source, $channel,
        $utmS ?: null, $utmM, $utmC,
        $country ?: null, $region, $city,
        $device, $browser, $os,
        isset($d['w']) ? max(0, min(10000, (int) $d['w'])) : null,
        bdh_clip(is_string($d['l'] ?? null) ? $d['l'] : null, 12),
        $type === 'click' ? $target : null, $type === 'click' ? $targetUrl : null,
        $type === 'leave' ? $duration : null,
    ]);
    // Retention: delete events older than 13 months (checked on about 1 in 200 requests).
    if (random_int(1, 200) === 1) {
        $db->prepare('DELETE FROM events WHERE ts < ?')->execute([$now - 396 * 86400]);
    }
} catch (Throwable $e) {
    error_log('bdh analytics: ' . $e->getMessage());
}
http_response_code(204);
