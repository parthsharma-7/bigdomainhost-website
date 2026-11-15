# cloud.bigdomainhost.com: Bigdomainhost's changes to the panel

The panel's code is **weby-dev/cloud-resell** (private; only the parthsharma-7 GitHub login can read it). This folder holds only what is specific to Bigdomainhost, so the panel can be rebuilt or updated without losing it. Nothing here is ever pushed to cloud-resell.

| Path | What it is |
|---|---|
| `overlay/public/.htaccess` | Live `public/.htaccess`: the upstream rules plus our blocks. Those are: force HTTPS, the installer locked to the owner's IP, noindex for the whole panel, HSTS, and hiding `error_log`/backup files. |
| `overlay/public/.user.ini`, `php.ini` | cPanel PHP settings (error log path) |
| `overlay/public/robots.txt` | `Disallow: /`. The panel must stay out of search engines. |
| `config.example.php` | Shape of `config.php`. The real file (app key, DB password) stays on the server only. |
| `settings-snapshot.json` | Redacted export of the panel's settings and plan tables (`tools/export-settings.php`) |

## Where it lives
- Server: `~/cloud.bigdomainhost.com` (document root `public/`). Cron: `0,30 * * * * php ~/cloud.bigdomainhost.com/cron.php`.
- The server folder is a git clone of cloud-resell, but it is pinned at an old commit (6aded45). Later updates were copied in from a zip, so `git status` there shows upstream changes as "modified". That is expected; don't commit on the server.

## Updating the panel to a new cloud-resell version
1. Download `main.zip` of weby-dev/cloud-resell (browser signed in as parthsharma-7) and unpack it to `~/tmp/cloud-stage` on the server.
2. Copy in `config.php` from the live folder, plus `public/.user.ini` and `public/php.ini` from `overlay/`.
3. Merge `public/.htaccess`: take upstream's file and re-add our blocks from `overlay/public/.htaccess` (HTTPS, installer IP lock, X-Robots noindex, HSTS, private files).
4. `php -l` the PHP files, back up the live folder to `~/deploy-backups/cloud-panel-<date>`, then `rsync -a --delete` the stage into place, excluding `.git`, `config.php`, `storage` and `error_log`.
5. Open the admin panel once so database migrations run, and check `storage/logs/error.log`.

## How the panel is set up (database, as of 14 Nov 2026)
- **Hosting categories:** `shared` (Web & cPanel), `wordpress` and `reseller`. Website Order buttons use `/hosting/order?plan=<id>` (plans 1–12), so keep these ids.
- **Hosting plans 1–12** use server group 2, "Set up by staff" (manual setup). Orders are paid and queued, admins are alerted, and staff create the account in WHM and enter the login on the service page. Group 1, "Bigdomainhost" (automatic), has no WHM server yet. To switch: add the WHM server to group 1, then move each plan to group 1.
- **VPS plans 1–4** match the website's KVM VPS table. The website prices come from the panel API (`cloud-pricing/render.php`).
- **Payments (15 Nov 2026):** Razorpay (live: UPI, cards, net banking, wallets), Paytm UPI QR and bank transfer are ON; Cashfree, PayU, Stripe and PayPal are OFF. Minimum top-up ₹100, maximum ₹5,00,000. The website lists "UPI, cards, net banking, wallets and bank transfer"; if a method is switched off, update that wording too.
- **Billing cycle:** cloud servers are charged 30 days in advance from the wallet and renewed every 30 days; destroying a server early gives no credit back. Hosting renews per its term. Renewal invoices: servers 3 days before due, hosting 14; suspend after 2 / 7 days unpaid; terminate after 7 / 30 days. The website currently says servers are "billed hourly, capped at the monthly price", which the panel does not do.
- **Locations (14 Nov 2026):** hosting category descriptions and the first feature line of every hosting plan state the server location. Web & cPanel and WordPress plans say "Server location: Mumbai, India", and reseller plans say "Server location: Germany". The website's plan cards are rendered from these features. The deploy page highlights list Mumbai (BOM-1) and Delhi NCR (DEL-1), with Chennai and Bengaluru "coming soon". The previous values are in ~/deploy-backups/panel-locations-before-*.json.
- **Sign-up bonus:** 0. The website makes no free-credit promise.
- **Sign-up rules:** email verification and phone number are required. Orders are queued (`queue_orders = 1`).

To refresh `settings-snapshot.json`, run the commands at the top of `tools/export-settings.php`.
