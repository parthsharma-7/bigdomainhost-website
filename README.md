# bigdomainhost.com — marketing website

The source of the public website at https://bigdomainhost.com: static HTML, CSS and JS, plus one PHP form handler. It is served from cPanel `~/public_html`, behind Cloudflare.

The customer panel (cloud.bigdomainhost.com) is a separate project and is not in this repo.

## Layout

| Path | What it is |
|---|---|
| `public_html/` | Exactly what is deployed to `~/public_html` on the server |
| `public_html/assets/` | CSS, JS, self-hosted fonts and images (logos, OG cards) |
| `public_html/enquiry.php` | Contact/enquiry form handler (mails the enquiry; optional Turnstile) |
| `public_html/.htaccess` | Redirects (including the retired city pages and products), caching, security headers, ErrorDocument |
| `public_html/sitemap.xml`, `robots.txt`, `feed.xml` | Crawl files |
| `public_html/llms.txt`, `llms-full.txt`, `ai.txt`, `answers.html` | Answer-engine (GEO) layer for ChatGPT, Claude, Copilot and similar |
| `public_html/<32-hex>.txt` | IndexNow / verification key files. Keep them |
| `cloud-pricing/render.php` | Hourly price renderer (see below) |
| `cloud-pricing/catalog-sample.json` | Sample panel catalogue response, for testing the renderer offline |
| `scripts/deploy.sh` | Deploy script |
| `scripts/minify.py` | Rebuilds `app.min.css` and `main.min.js` from `app.css` / `main.js` and updates page links. Run it after editing either source file. |
| `cloud-panel/` | Bigdomainhost-specific files and settings for the cloud.bigdomainhost.com panel (code is weby-dev/cloud-resell). See its README. |
| `public_html/v.php`, `public_html/stats/` | Own visit statistics: `v.php` collects (no cookies, no IPs stored), `/stats/` is the private dashboard. Data lives in `~/bdh-analytics/` on the server (outside the web root). Set the dashboard password with `ssh -t -p 1988 bigdomai@148.113.35.111 /usr/local/bin/php ~/public_html/stats/set-password.php`. |

## Prices are rendered from the panel

Do not hand-edit prices inside these markers. The renderer overwrites them:

- VPS: `<!--cloud:vps-rows-->` blocks and `data-cloud` spans
- Hosting: `<!--hosting:cards:shared|wordpress|reseller-->` blocks and `data-hosting="from-*"` spans

`render.php` runs from cron at minute 7 of every hour on the server (`~/cloud-pricing/render.php`). It reads the read-only panel API (`/api/v1/catalog/plans`) using the token in `~/cloud-pricing/token`. That token file is **never** committed.

To test the renderer locally against a copy of the site:

```bash
php cloud-pricing/render.php --dry-run --root=public_html --state=/tmp/cp-state --token=/path/to/token
```

The live server edits these files every hour, so the copy here can lag behind live prices. That is expected: the next cron run corrects any price you deploy.

## Local preview

```bash
python -m http.server 8000 --directory public_html
```

Then open http://localhost:8000. `enquiry.php` needs PHP, so the form will not submit in this preview.

## Deploying

```bash
scripts/deploy.sh                       # upload, back up live, extract, renderer dry-run
scripts/deploy.sh --rm removed-page.html   # also delete files removed from the repo
```

After every deploy:
1. Cloudflare: Caching → Configuration → Purge Everything.
2. Submit new or changed URLs to IndexNow (api.indexnow.org).
3. If you changed `render.php`, copy it to `~/cloud-pricing/render.php` on the server.

## Content rules

- India-wide positioning. Do not add city pages; the old `web-hosting-<city>` pages 301 to `locations.html`.
- Retired products must not reappear: Windows hosting, cloud hosting, business email, domain registration.
- n8n has one page, n8n-hosting-india.html (owner yes, 1 Jan 2027). It sells n8n on a KVM VPS only, not the ₹749 instance.
- VPS uses fair-share vCPU; VDS uses whole reserved cores.
- The cloud panel stays `noindex`.
