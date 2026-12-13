# cloud.bigdomainhost.com: Bigdomainhost's changes to the panel

The panel's code is **weby-dev/cloud-resell** (private; only the parthsharma-7 GitHub login can read it). This folder holds only what is specific to Bigdomainhost, so the panel can be rebuilt or updated without losing it. Nothing here is ever pushed to cloud-resell.

| Path | What it is |
|---|---|
| `overlay/public/.htaccess` | Live `public/.htaccess`: the upstream rules plus our blocks. Those are: force HTTPS, the installer locked to the owner's IP, noindex for the whole panel, HSTS, and hiding `error_log`/backup files. |
| `overlay/public/.user.ini`, `php.ini` | cPanel PHP settings (error log path) |
| `overlay/public/robots.txt` | `Disallow: /`. The panel must stay out of search engines. |
| `config.example.php` | Shape of `config.php`. The real file (app key, DB password) stays on the server only. |
| `settings-snapshot.json` | Redacted export of the panel's settings and plan tables (`tools/export-settings.php`) |
| `custom.css` | The look that matches bigdomainhost.com (16 Nov 2026). It lives in the panel's database, not in code, so panel updates keep it. |

## Look (matches the website)
Set in Admin → Settings:
- **Themes:** Mono.
- **Branding:** brand colour `#0891B2`, accent `#06B6D4`, and Custom CSS set to the contents of `custom.css`.

The CSS copies the site's tokens from `public_html/assets/css/app.css`:
- fonts: Inter, with Space Grotesk headings and JetBrains Mono
- slate light mode and pure-black dark mode
- slate primary buttons in light mode and cyan in dark mode
- flatter sign-in tiles

If the site's colours change, update `custom.css` and paste it into the panel again. To undo: theme Ocean, brand colour `#0284C7`, Custom CSS empty.

## Where it lives
- Server: `~/cloud.bigdomainhost.com` (document root `public/`). Cron: `0,30 * * * * php ~/cloud.bigdomainhost.com/cron.php`.
- The server folder is a git clone of cloud-resell, but it is pinned at an old commit (6aded45). Later updates were copied in from a zip, so `git status` there shows upstream changes as "modified". That is expected; don't commit on the server.
- **Live version:** cloud-resell `main` at **fab5eaa** (6 Dec 2026), database schema 34. Backup before it: `~/deploy-backups/cloud-panel-20261206-175831`. Before that: 4a43999 (17 Nov 2026: Sign in with Google, button follows light/dark mode, "Ask Google sign-ups for their mobile number" box, ticked here), schema 32. Before that: 0cfea26 (15 Nov), schema 31; bcddefc (12 Nov), schema 28. Each update's backup (files.tgz plus a db.sql.gz database dump) is in `~/deploy-backups/cloud-panel-<date>`. The 15 Nov one is `cloud-panel-20261115-150735`.
- To find which upstream commit is live, compare md5s of the live files (excluding `.git`, `storage`, `config.php` and `error_log`) against `git archive <commit>`. Only `public/.htaccess`, `.user.ini` and `php.ini` should differ.

## Updating the panel to a new cloud-resell version
1. Get the code into `~/tmp/cloud-stage-<commit>` on the server. Either route works:
   - Clone weby-dev/cloud-resell on this PC; its git login can read the repo. Run `git config core.autocrlf false` in the clone, or `git archive` writes CRLF line endings. Then run `git archive --format=tar main | ssh … 'tar -x -C ~/tmp/cloud-stage-<commit>'`.
   - Or download `main.zip` (browser signed in as parthsharma-7) and unpack it there.
2. Copy in `config.php` from the live folder, plus `public/.user.ini` and `public/php.ini` from `overlay/`.
3. Merge `public/.htaccess`: take upstream's file and re-add our blocks from `overlay/public/.htaccess` (HTTPS, installer IP lock, X-Robots noindex, HSTS, private files).
4. Lint the PHP files with `find … -name '*.php' -exec php -l {} \;`. The jailed shell has no `<(...)`.
5. Back up the live folder and the database (`mysqldump --single-transaction --no-tablespaces`) to `~/deploy-backups/cloud-panel-<date>`.
6. `rsync -a --delete` the stage into place, excluding `.git`, `/config.php`, `/storage`, `/public/.well-known` and `error_log`.
7. Migrations run on the first request. Check that `schema_version` in `settings` matches `DB::SCHEMA_VERSION`, and check `storage/logs/error.log` and `cron.log`.
8. Check that `public/robots.txt` is still `Disallow: /`, that `/login` sends `X-Robots-Tag: noindex`, and that `~/cloud-pricing/render.php` still reads the catalogue ("no change" in render.log).

## What fab5eaa added (deployed 6 Dec 2026, 27 commits after 4a43999)
- **Passkeys (schema 34):** customers can add up to 3 under Account > Security, staff and owners under My account. E-mail/password and Google keep working; a passkey sign-in skips the two-step code. Nothing changes until someone adds one.
- **Reply check:** staff and AI replies, e-mails and drafts are held once if they contain another brand's name, a placeholder, Markdown or a second signature ("Send Anyway" overrides). The list is Settings > Email > "Names Never Used in Replies". AI support (`ai_enabled` = 1 here) gets a read-only `get_catalog` tool built from our own prices.
- **WHM:** the SpidyHost listpkgs fallback (602a1ce) is now upstream, so the hot patch is no longer needed. A new order whose server lacks the package or is full goes to another server of the plan.
- **Legal report** for government or abuse requests (/admin/legal-report), Sync with WHM handles renamed accounts, Google sign-in is customers-only, console paste fixes.
- **White-label:** the provider API address has no built-in default. It is stored here in `settings.upstream_base_url`; keep it set.

## What 5386d09 added (deployed 17 Nov 2026)
- **Sign in with Google** (Admin > Settings > Sign-up & accounts): **off** until the box is ticked and a Google OAuth client ID (type Web application, authorised JavaScript origin `https://cloud.bigdomainhost.com`) is added. It shows Google's button and One Tap on sign-in and sign-up.
- An existing account is linked only for Gmail/Workspace addresses and only after its password is given once. A new password or e-mail ends the link.
- Customers who sign up with Google are not asked for a phone number, even though `require_phone` is on here.
- Schema 32 adds `users.google_sub` (unique) and `users.google_link_fp`. Backup before the update: `~/deploy-backups/cloud-panel-20261117-005949`. `public/.well-known` exists only on the live server; keep it out of `rsync --delete`.

## What 0cfea26 added (deployed 15 Nov 2026)
- **Sync with provider** (Admin): compares every server, disk and IPv4 address with the provider, offers fixes, keeps a history and runs a daily check.
- **Renewal at the provider:** new servers, and servers imported by staff, renew there only when the customer has paid here.
- **Out of Stock switch per location** (Admin > OS & apps): customers still see the location but can't order there. Staff can set it too.
- **Part refunds:** an invoice can be refunded in part, and a refund e-mails the customer.
- **Owner-only changes:** only the owner can change pricing, plans and catalogue; staff have a money limit.
- **Saved ticket replies, Notifications page, full e-mail/SMS log.**
- **Provider outages:** staff get one "Provider not reachable" e-mail after 10 minutes, not one per customer action.
- **WHM reseller login at its account limit:** shown as such, and that server is skipped for a while.
- **New setting** `balance_due_reminders` = 0: weekly balance-due e-mails are off until the owner turns them on.
- **Unchanged:** server billing is still 30 days in advance (`Billing::PERIOD_DAYS = 30`). The website's "billed hourly" wording is still wrong; see Billing cycle below.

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

## Hot patch 13 Dec 2026: order links go to sign-up (cloud-resell 629a52a)
- Live is still fab5eaa plus this one change: 8 files (Router.php, helpers.php, Settings.php, Admin/SettingsController.php, views/admin/settings.php, views/auth/login.php, views/auth/register.php, new views/partials/order_intent.php). Backup of the replaced files: `~/deploy-backups/cloud-panel-order-signup-20261213-201454.tgz`.
- Setting `order_links_to_signup` = 1 (Admin > Settings > Sign-up & accounts > "Send signed-out visitors from order links to sign-up"). Untick it to go back to the old Sign in page at once.
- A panel update to ≥629a52a keeps it, so no re-patching is needed.
- Note: the panel's `currency_symbol` setting is empty here, so panel prices (and this banner) show "79.00" with no ₹.
