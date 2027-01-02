from PIL import Image, ImageDraw, ImageFont
import pathlib, json
SCR = pathlib.Path(r'C:\Users\parth\AppData\Local\Temp\claude\1d51ac5ef84fe861\f1623d0b-7e61-4086-a739-b34c1c581c63\scratchpad')
IMG = pathlib.Path('C:/Users/parth/Downloads/bigdomainhost-seo/bigdomainhost-website/public_html/assets/img')
T = pathlib.Path('C:/Users/parth/Downloads/bigdomainhost-seo/brand/ttf')  # TTFs converted from public_html/assets/fonts/*.woff2

# v2 name -> (eyebrow, topic). No prices, no Bangalore region, no uptime or other stats.
TOPICS = {
    'guide-this-site-cant-be-reached': ('Guide', "This site can't be reached: what each Chrome error means"),
    'guide-err-address-unreachable': ('Guide', 'ERR_ADDRESS_UNREACHABLE: causes and fixes'),
    'guide-err-connection-timed-out': ('Guide', 'ERR_CONNECTION_TIMED_OUT: causes and fixes'),
    'guide-err-connection-closed': ('Guide', 'ERR_CONNECTION_CLOSED: causes and fixes'),
    'guide-err-name-not-resolved': ('Guide', 'ERR_NAME_NOT_RESOLVED: causes and fixes'),
    'guide-err-network-changed': ('Guide', 'ERR_NETWORK_CHANGED: causes and fixes'),
    'guide-err-quic-protocol-error': ('Guide', 'ERR_QUIC_PROTOCOL_ERROR: causes and fixes'),
    'guide-503-service-unavailable': ('Guide', '503 Service Unavailable: causes and fixes'),
    'guide-err-empty-response': ('Guide', 'ERR_EMPTY_RESPONSE: causes and fixes'),
    'guide-err-cert-authority-invalid': ('Guide', 'ERR_CERT_AUTHORITY_INVALID: causes and fixes'),
    'guide-err-ssl-version-or-cipher-mismatch': ('Guide', 'ERR_SSL_VERSION_OR_CIPHER_MISMATCH explained'),
    'guide-err-http2-protocol-error': ('Guide', 'ERR_HTTP2_PROTOCOL_ERROR: causes and fixes'),
    'cover':  ('Indian hosting company', 'Web hosting, KVM VPS and dedicated servers in India'),
    'index':  ('Indian hosting company', 'Web hosting and KVM VPS in India'),
    'about':  ('About us', 'An Indian hosting company that answers the phone'),
    'answers': ('Company facts', 'Bigdomainhost, answered directly'),
    'aup':    ('Policy', 'Acceptable use policy'),
    'blog':   ('Guides', 'Guides and engineering notes'),
    'contact': ('Contact', 'Phone in IST hours, WhatsApp any time'),
    'cookies': ('Policy', 'Cookie policy'),
    'cpanel-hosting': ('Hosting', 'Web & cPanel hosting in India'),
    'dedicated-servers': ('Servers', 'Dedicated servers in India'),
    'disclaimer': ('Policy', 'Disclaimer'),
    'dmca':   ('Policy', 'DMCA, copyright & abuse policy'),
    'docs':   ('Documentation', 'Everything, written down'),
    'gpu-server-hosting': ('Servers', 'GPU dedicated servers in India'),
    'guide-best-dns-india': ('Guide', 'The fastest DNS resolvers for India'),
    'guide-best-vps-hosting-india': ('Guide', 'Best VPS hosting in India: an honest comparison'),
    'guide-best-web-hosting-india': ('Guide', 'Best web hosting in India: cPanel, WordPress and reseller compared'),
    'guide-com-vs-in-domain': ('Guide', '.com vs .in: which domain should an Indian business buy?'),
    'guide-cron-jobs': ('Guide', 'Cron jobs explained, and how to set one up'),
    'guide-email-port-numbers': ('Guide', 'IMAP, POP3 and SMTP port numbers'),
    'guide-gst-on-web-hosting-india': ('Guide', 'GST on web hosting in India, explained'),
    'guide-how-much-ram-does-a-vps-need': ('Guide', 'How much RAM does a VPS actually need?'),
    'guide-migrate-website-to-new-host': ('Guide', 'How to migrate a website to a new host without downtime'),
    'guide-vps-vs-shared-hosting': ('Guide', 'VPS vs shared hosting: which one do you actually need?'),
    'guide-pay-for-web-hosting-india': ('Guide', 'How to pay for web hosting in India'),
    'guide-what-is-vps': ('Guide', 'VPS full form: what a virtual private server is'),
    'guide-tallyprime-cloud-access-vs-tally-on-cloud': ('Guide', 'TallyPrime Cloud Access or a Tally server on cloud?'),
    'guide-how-to-host-a-website': ('Guide', 'How to host a website in India, step by step'),
    'guide-tally-on-mobile': ('Guide', 'How to use Tally on mobile'),
    'guide-what-is-whm': ('Guide', 'WHM full form: what WebHost Manager does'),
    'guide-server-cost-india': ('Guide', 'What a server costs in India, in rupees'),
    'guide-ai-server-india': ('Guide', 'AI servers in India: training and inference'),
    'guide-tally-remote-access': ('Guide', 'Tally remote access: four ways to reach your books'),
    'windows-vps-india': ('Windows VPS', 'Windows VPS hosting in India, over RDP'),
    'vps-for-trading-india': ('Guide', 'A VPS for trading: what your terminal needs'),
    'guide-install-cpanel-on-vps': ('Guide', 'How to install cPanel and WHM on a VPS'),
    'guide-cpanel-port-numbers': ('Guide', 'cPanel port numbers: the full list'),
    'guide-best-dedicated-server-india': ('Guide', 'Best dedicated servers in India, compared'),
    'guide-dedicated-server-management': ('Guide', 'Dedicated server management, explained'),
    'guide-web-hosting-vs-web-publishing': ('Guide', 'Web hosting vs web publishing'),
    'guide-web-hosting-kya-hai': ('Guide (Hindi)', 'Web hosting kya hai? Hindi mein samjhiye'),
    'guide-502-bad-gateway': ('Guide', '502 Bad Gateway: causes and fixes'),
    'guide-504-gateway-timeout': ('Guide', '504 Gateway Timeout: find the slow part'),
    'guide-connection-reset': ('Guide', 'ERR_CONNECTION_RESET: find who sent the reset'),
    'guide-deploy-python-app-vps': ('Guide', 'Deploy Flask, Django or FastAPI on a VPS'),
    'guide-dns-probe-finished-nxdomain': ('Guide', 'Fix DNS_PROBE_FINISHED_NXDOMAIN'),
    'guide-err-connection-refused': ('Guide', 'Fix ERR_CONNECTION_REFUSED'),
    'guide-err-too-many-redirects': ('Guide', 'Fix ERR_TOO_MANY_REDIRECTS for good'),
    'guide-ssh-connection-refused': ('Guide', 'SSH connection refused: causes and fixes'),
    'guide-403-forbidden': ('Guide', "403 Forbidden: causes and fixes"),
    'guide-500-internal-server-error': ('Guide', "500 Internal Server Error: causes and fixes"),
    'guide-err-ssl-protocol-error': ('Guide', "ERR_SSL_PROTOCOL_ERROR: causes and fixes"),
    'guide-error-establishing-database-connection': ('Guide', "Fix: error establishing a database connection"),
    'guide-net-err-cert-date-invalid': ('Guide', "NET::ERR_CERT_DATE_INVALID: how to fix it"),
    'guide-point-domain-to-vps': ('Guide', "Point a domain to a VPS"),
    'guide-ubuntu-vps-initial-setup': ('Guide', "Ubuntu 24.04 VPS initial setup"),
    'guide-wordpress-white-screen-of-death': ('Guide', "WordPress white screen of death: the fix"),
    'guide-check-ubuntu-version': ('Guide', "How to check your Ubuntu version"),
    'guide-fix-slow-mysql-queries': ('Guide', "How to fix slow MySQL queries"),
    'guide-how-to-ssh-into-server': ('Guide', "How to SSH into a server"),
    'guide-sftp-scp': ('Guide', "What is SFTP? SFTP and SCP explained"),
    'guide-ssh-keys': ('Guide', "SSH keys explained: generate and use one"),
    'guide-ssh-tunnel': ('Guide', "What is an SSH tunnel? Port forwarding"),
    'guide-who-hosts-a-website': ('Guide', "How to check website hosting details"),
    'guide-wordpress-plugin-not-working': ('Guide', "WordPress plugin not working? Fix it"),
    'guide-ssl-tls-handshake': ('Guide', "What is an SSL/TLS handshake?"),
    'guide-install-wordpress': ('Guide', "How to install WordPress on cPanel or a VPS"),
    'guide-what-is-web-server': ('Guide', "What is a web server? Apache, Nginx, LiteSpeed"),
    'guide-domain-vs-hosting': ('Guide', "Domain vs hosting: what is the difference?"),
    'guide-minecraft-server-ram': ('Guide', "How much RAM does a Minecraft server need?"),
    'guide-make-minecraft-server': ('Guide', "How to make a Minecraft server on a VPS"),
    'guide-tally-backup': ('Guide', "How to back up and restore Tally Prime"),
    'guide-tally-multi-user': ('Guide', "Tally multi-user: Silver vs Gold, office setup"),
    'guide-tally-on-cloud-price-india': ('Guide', 'Tally on Cloud price in India, per user and per server'),
    'guide-website-kaise-banaye': ('Guide', "Website kaise banaye: step by step"),
    'guide-operating-system-kya-hai': ('Guide (Hindi)', "Operating system kya hai? Types and examples"),
    'guide-what-is-php': ('Guide', "What is PHP? Full form, uses and a simple program"),
    'guide-ecommerce-kya-hai': ('Guide (Hindi)', "E-commerce kya hai, aur business kaise shuru kare"),
    'guide-url-kya-hota-hai': ('Guide (Hindi)', "URL kya hota hai? Full form and parts"),
    'guide-database-kya-hai': ('Guide (Hindi)', "Database kya hai? DBMS, SQL and types"),
    'guide-npm-cache-clean': ('Guide', "npm cache clean: when and how to clear it"),
    'guide-ftp-vs-sftp-vs-ftps': ('Guide', "FTP vs SFTP vs FTPS: which should you use?"),
    'guide-protocol-kya-hai': ('Guide (Hindi)', "Protocol kya hai? HTTP, TCP/IP, DNS and ports"),
    'guide-linux-dedicated-server': ('Guide', "Linux dedicated server: distro, hardware, first day"),
    'guide-web-server-kya-hai': ('Guide (Hindi)', "Web server kya hai? Apache, Nginx, LiteSpeed"),
    'guide-npm-vs-pnpm': ('Guide', "npm vs pnpm: differences that matter"),
    'guide-website-cost-india': ('Guide', "What a website costs in India"),
    'guide-python-hosting-india': ('Guide', "Python hosting in India: Django, Flask, FastAPI"),
    'guide-proxy-server-kya-hai': ('Guide (Hindi)', "Proxy server kya hai? Forward vs reverse proxy"),
    'guide-html-vs-html5': ('Guide', "HTML vs HTML5, and how XML compares"),
    'guide-what-is-woocommerce': ('Guide', "What is WooCommerce, and is it right for you?"),
    'guide-white-label-reseller-hosting': ('Guide', "White-label reseller hosting, explained"),
    'guide-free-vs-paid-ssl': ('Guide', "Free SSL vs paid SSL: DV, OV and EV"),
    'guide-what-does-99-9-uptime-mean': ('Guide', "What 99.9% uptime really means"),
    'guide-tier-3-data-centre': ('Guide', "What is a Tier III data centre?"),
    'guide-n8n-self-host-vps-india': ('Guide', "Self-host n8n on a VPS in India"),
    'guide-install-docker-ubuntu': ('Guide', "Install Docker on Ubuntu, the right way"),
    'guide-deploy-nodejs-app-vps': ('Guide', "Deploy a Node.js app on a VPS"),
    'guide-413-request-entity-too-large': ('Guide', "413 Request Entity Too Large: fixes"),
    'guide-wordpress-japanese-keyword-hack': ('Guide', "WordPress Japanese keyword hack: clean up"),
    'guide-clear-dns-cache': ('Guide', "How to clear your DNS cache"),
    'guide-streak-shutdown-alternatives': ('Guide', "Streak is shutting down: what to use next"),
    'guide-vds-vs-vps': ('Guide', "VDS vs VPS: dedicated cores vs shared vCPU"),
    'guide-what-is-mcp-server': ('Guide', "What is an MCP server? Self-host one in India"),
    'guide-what-is-dns': ('Guide', "What is DNS, and what does a DNS server do?"),
    'guide-what-is-a-server': ('Guide', "What is a server? Types and how to choose"),
    'guide-what-is-windows-server': ('Guide', "What is Windows Server? Editions, licensing, IIS"),
    'guide-check-sql-server-version': ('Guide', "How to check your SQL Server version"),
    'guide-private-dns-doh': ('Guide', "Private DNS, DoH and DoT explained"),
    'guide-what-is-a-host-hostname': ('Guide', "What is a host, and what is a hostname?"),
    'guide-what-is-ntp-server': ('Guide', "What is an NTP server? Time sync on Linux"),
    'guide-what-is-proxy-server': ('Guide', "What is a proxy server? Forward vs reverse"),
    'guide-dns-kya-hai': ('Guide (Hindi)', "DNS kya hai? Domain se IP tak"),
    'guide-server-kya-hai': ('Guide (Hindi)', "Server kya hai? Types aur kaise chunein"),
    'guide-dedicated-server-kya-hai': ('Guide (Hindi)', "Dedicated server kya hai? Kab chahiye"),
    'guide-cpanel-kya-hai': ('Guide (Hindi)', "cPanel kya hai? Hosting control panel"),
    'guide-ssh-kaise-kare': ('Guide (Hindi)', "SSH kaise kare? Server se connect karein"),
    'guide-what-is-bare-metal-server': ('Guide', "What is a bare metal server?"),
    'guide-what-is-web-hosting': ('Guide', "What is web hosting? Types and prices in India"),
    'guide-couldnt-open-connection-to-server': ('Guide', "Couldn't open connection to server: fixes"),
    'windows-dedicated-server': ('Servers', "Windows dedicated server in India"),
    'india-vps-server-price-index': ('Data', "India VPS & dedicated server price index, Dec 2026"),
    'guide-vps-server-kya-hai': ('Guide (Hindi)', "VPS server kya hai? Kab chahiye?"),
    'guide-ssl-certificate-kya-hai': ('Guide (Hindi)', "SSL certificate kya hai? HTTPS explained"),
    'guide-what-is-cdn': ('Guide', "What is a CDN, and do you need one?"),
    'guide-dpdp-act-data-localisation-hosting': ('Guide', "DPDP Act: must data stay in India?"),
    'guide-what-is-cpanel': ('Guide', 'What is cPanel, and do you need it?'),
    'guide-wordpress-speed-optimization-india': ('Guide', 'WordPress speed optimization for an Indian audience'),
    'locations': ('Data centres', 'Data centre regions in Mumbai and Delhi NCR'),
    'minecraft-server-hosting': ('Game servers', 'Minecraft server hosting in India'),
    'post-disk-resize-without-reboot': ('Engineering note', 'Disk resize without a reboot'),
    'post-fast-provisioning': ('Engineering note', 'Why a new server is ready in seconds, not minutes'),
    'post-how-we-bill-cloud-servers': ('Engineering note', 'How we bill cloud servers: 30-day prepaid periods'),
    'post-incremental-snapshots': ('Engineering note', 'How incremental snapshots work'),
    'post-third-region-latency-south-india': ('Engineering note', 'What hosting in the south actually costs you'),
    'post-when-an-ip-pool-runs-dry': ('Engineering note', 'What happens when an IP pool runs dry'),
    'post-why-port-25-is-closed': ('Engineering note', 'Why port 25 is closed by default'),
    'pricing': ('Pricing', 'Every plan and price, in one place'),
    'privacy': ('Policy', 'Privacy policy'),
    'refund': ('Policy', 'Refund & cancellation policy'),
    'reseller-hosting': ('Hosting', 'Reseller hosting in India'),
    'sla':    ('Policy', 'Service level agreement'),
    'tally-on-cloud': ('Applications', 'Tally on Cloud in India'),
    'terms':  ('Policy', 'Terms of service'),
    'guide-hostinger-vps-alternative-india': ('Guide', "Hostinger VPS alternative: India prices compared"),
    'guide-aws-lightsail-mumbai-alternative': ('Guide', "AWS Lightsail Mumbai alternative in rupees"),
    'guide-digitalocean-bangalore-alternative': ('Guide', "DigitalOcean Bangalore alternative: INR VPS"),
    'guide-milesweb-vps-alternative': ('Guide', "MilesWeb VPS alternative: Indian VPS compared"),
    'guide-vps-india-3-year-cost': ('Guide', "Cheap VPS in India: true 3-year cost"),
    'guide-kvm-vs-qemu': ('Guide', "KVM vs QEMU: what KVM VPS means"),
    'guide-managed-vs-unmanaged-vps': ('Guide', "Managed vs unmanaged VPS: which one?"),
    'guide-static-ip-algo-trading-india': ('Guide', "Static IP for algo trading in India"),
    'guide-what-is-cloud-server': ('Guide', "What is a cloud server? vs a VPS"),
    'guide-windows-server-licensing-setup': ('Guide', "Windows Server licensing and RDP setup"),
    'guide-tally-on-cloud-for-mac': ('Guide', "Tally on Cloud on a Mac: setup guide"),
    'guide-contabo-vps-alternative-india': ('Compare', "Contabo alternative in India"),
    'guide-vultr-mumbai-alternative': ('Compare', "Vultr Mumbai alternative"),
    'guide-hetzner-alternative-india': ('Compare', "Hetzner alternative with servers in India"),
    'guide-e2e-networks-alternative': ('Compare', "E2E Networks alternative"),
    'linux-vps-india': ('Servers', "Linux VPS hosting in India"),
    'rdp-server-india': ('Servers', "RDP server in India: your own Windows Server"),
    'cloud-server-india': ('Servers', "Cloud servers in Mumbai and Delhi NCR"),
    'vps-for-agencies': ('Hosting', "Hosting for agencies and freelancers"),
    'guide-what-is-smtp': ('Guide', "What is SMTP? How email travels"),
    'guide-what-is-ssh': ('Guide', "What is SSH? Secure Shell explained"),
    'guide-what-is-nginx': ('Guide', "What is Nginx? Web server and proxy"),
    'guide-what-is-iis': ('Guide', "What is IIS? The Windows web server"),
    'guide-what-is-shared-hosting': ('Guide', "What is shared hosting?"),
    'guide-bastion-host-ssh-jump': ('Guide', "Bastion host and SSH ProxyJump"),
    'guide-ssh-permission-denied-publickey': ('Guide', 'Fix SSH "Permission denied (publickey)"'),
    'guide-secure-rdp-windows-vps': ('Guide', 'How to secure RDP on a Windows Server VPS'),
    'guide-wordpress-on-vps': ('Guide', 'Host WordPress on a VPS: Ubuntu 24.04 setup'),
    'guide-vps-out-of-memory-oom-swap': ('Guide', 'VPS out of memory: OOM killer and swap'),
    'guide-mysql-too-many-connections': ('Guide', 'MySQL Too many connections (ERROR 1040)'),
    'guide-dns-propagation-time': ('Guide', 'DNS propagation time: how long it takes'),
    'guide-vps-vs-dedicated-server': ('Guide', 'VPS vs dedicated server: which to choose'),
    'guide-free-rdp-free-windows-vps': ('Guide', 'Free RDP and free Windows VPS: what is real'),
    'guide-rdp-kya-hai': ('Guide', 'RDP kya hai? Remote Desktop ka matlab'),
    'guide-cloud-server-kya-hai': ('Guide', 'Cloud server kya hai? Matlab aur use'),
    'guide-tally-on-cloud-kya-hai': ('Guide', 'Tally on Cloud kya hai? Matlab aur fayde'),
    'guide-install-lemp-stack-ubuntu-vps': ('Guide', 'Install a LEMP stack on an Ubuntu VPS'),
    'guide-404-not-found': ('Guide', '404 Not Found: what it means and how to fix it'),
    'guide-hosting-kaise-kharide': ('Guide', 'Hosting kaise kharide? India mein 5 steps'),
    'guide-host-multiple-websites-one-vps-nginx': ('Guide', 'Host multiple websites on one VPS with Nginx'),
    'guide-vps-kaise-use-kare': ('Guide', 'VPS kaise use kare? Login se website deploy tak'),
    'guide-fail2ban-ssh-ubuntu': ('Guide', 'fail2ban for SSH on Ubuntu 24.04'),
    'windows-vps-price-india': ('Windows VPS', 'Windows VPS price in India, licence included'),
    'guide-vps-high-cpu-load-average': ('Guide', 'High CPU and load average on a VPS: find and fix the cause'),
    'guide-ssl-kaise-lagaye': ('Hinglish guide', 'SSL kaise lagaye: website par HTTPS kaise kare'),
    'guide-linux-vs-windows-vps': ('Guide', 'Linux vs Windows VPS: which should you choose?'),
    'guide-windows-vps-kya-hai': ('Hinglish guide', 'Windows VPS kya hai? RDP, licence aur Linux se farq'),
    'guide-website-google-par-kaise-dale': ('Hinglish guide', 'Website ko Google par kaise dale? Search Console aur indexing'),
    'guide-email-going-to-spam-spf-dkim-dmarc': ('Guide', 'Email going to spam? Fix SPF, DKIM and DMARC'),
    'guide-lets-encrypt-certbot-nginx': ('Guide', "Free SSL with Let's Encrypt and Certbot on Nginx"),
    'guide-ufw-firewall-ubuntu': ('Guide', 'Set up a UFW firewall on Ubuntu'),
    'guide-mysql-access-denied-for-user-root': ('Guide', "MySQL: Access denied for user 'root'"),
    'guide-no-space-left-on-device': ('Guide', 'Fix "No space left on device" on Linux'),
    'guide-rdp-cant-connect': ('Guide', "Remote Desktop can't connect: fixes"),
    'guide-cloudflare-521-522-error': ('Guide', 'Cloudflare error 521 and 522: causes and fixes'),
    'guide-wordpress-memory-exhausted': ('Guide', 'WordPress: allowed memory size exhausted'),
    'guide-domain-kya-hai': ('Guide (Hindi)', 'Domain kya hai? Naam, prakar aur hosting se farq'),
    'guide-ip-address-kya-hai': ('Guide (Hindi)', 'IP address kya hai? IPv4, IPv6 aur kaise pata kare'),
    'guide-firewall-kya-hai': ('Guide (Hindi)', 'Firewall kya hai? Prakar, upyog aur settings'),
    'guide-data-center-kya-hai': ('Guide (Hindi)', 'Data center kya hai? Tier, power aur cooling'),
    'guide-404-error-kya-hai': ('Guide (Hindi)', '404 error kya hai? Matlab aur theek kaise kare'),
    'guide-cloud-computing-kya-hai': ('Guide (Hindi)', 'Cloud computing kya hai? Prakar aur udaharan'),
    'guide-linux-kya-hai': ('Guide (Hindi)', 'Linux kya hai? Ubuntu, distros aur upyog'),
    'guide-wordpress-kya-hai': ('Guide (Hindi)', 'WordPress kya hai? Upyog, fayde aur seemaen'),
    'guide-business-email-id-kaise-banaye': ('Guide (Hindi)', 'Business email ID kaise banaye? Step by step'),
    'guide-vpn-kya-hai': ('Guide (Hindi)', 'VPN kya hai? Kaise kaam karta hai aur prakar'),
    'guide-this-site-cant-be-reached-hindi': ('Guide (Hindi)', "This site can't be reached: matlab aur hal"),
    'guide-common-port-numbers': ('Guide', 'Common port numbers: FTP, SSH, DNS, RDP and more'),
    'guide-server-networking-full-forms': ('Guide', 'Server and networking full forms with meanings'),
    'guide-server-down-ka-matlab': ('Guide (Hindi)', 'Server down ka matlab, wajah aur kya kare'),
    'apps': ('Servers', 'One-click apps on a VPS or VDS in India'),
    'vds-hosting': ('Servers', 'VDS hosting in India: dedicated CPU cores'),
    'vps-hosting': ('Servers', 'KVM VPS hosting in India'),
    'web-development': ('Services', 'Websites we build, host and keep running'),
    'wordpress-hosting': ('Hosting', 'WordPress hosting in India'),
    'busy-on-cloud': ('Windows', 'BUSY on cloud: Windows VPS price'),
    'cpanel-vps-india': ('VPS', 'cPanel VPS hosting in India'),
    'nodejs-hosting-india': ('VPS', 'Node.js hosting in India'),
    'n8n-hosting-india': ('VPS', 'n8n hosting in India'),
    'tally-on-cloud-multi-user': ('Tally', 'Tally on Cloud for 2 to 20 users'),
    'windows-rdp-noida': ('Windows', 'Windows RDP for Noida and Delhi NCR offices'),
    'xeon-platinum-8269cy-dedicated-server-india': ('Dedicated', 'Xeon Platinum 8269CY dedicated server'),
}

W, H = 1200, 630
BG = (0, 0, 0); ACCENT = (8, 145, 178); INK = (248, 250, 252); MUTED = (163, 163, 163); LINE = (42, 42, 42)
f = lambda n, s: ImageFont.truetype(str(T / f'{n}.ttf'), s)
mark = Image.open('C:/Users/parth/Downloads/bigdomainhost-seo/brand/mark-white.png').convert('RGBA')

def wrap(draw, text, font, maxw):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    lines.append(cur)
    return lines

def make(name, eyebrow, topic):
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 6], fill=ACCENT)
    X, MAXW = 80, W - 160
    # brand
    m = mark.copy(); m.thumbnail((60, 52), Image.LANCZOS)
    im.paste(m, (X, 64 + (44 - m.height) // 2), m)
    d.text((X + m.width + 16, 64 + 22), 'Bigdomainhost', font=f('space-grotesk-600', 36), fill=INK, anchor='lm')
    # eyebrow
    ey = f('jetbrains-mono-500', 22)
    d.text((X, 160), eyebrow.upper(), font=ey, fill=ACCENT)
    # topic: largest size whose wrapped lines fit the band; never truncated
    top, bottom = 200, 418
    for size in range(72, 23, -2):
        tf = f('space-grotesk-600', size)
        lines = wrap(d, topic, tf, MAXW)
        lh = int(size * 1.14)
        if len(lines) * lh <= bottom - top and all(d.textlength(l, font=tf) <= MAXW for l in lines):
            break
    else:
        raise SystemExit('topic does not fit: ' + name)
    y = top
    for l in lines:
        d.text((X, y), l, font=tf, fill=INK)
        y += lh
    # footer band
    d.line([X, 452, X + 120, 452], fill=ACCENT, width=3)
    d.text((X, 478), 'Mumbai BOM-1  ·  Delhi NCR DEL-1', font=f('inter-500', 28), fill=MUTED)
    d.text((X, 524), 'NOC, IST hours: 7599450220', font=f('inter-500', 28), fill=MUTED)
    d.text((X, 570), 'bigdomainhost.in', font=f('inter-600', 28), fill=INK)
    out = IMG / f'og-{name}-v3.png'
    im.save(out, optimize=True)
    return out, len(lines), size

res = {}
for name, (eb, tp) in TOPICS.items():
    out, n, size = make(name, eb, tp)
    res[name] = [out.name, n, size, out.stat().st_size]
print(json.dumps(res, indent=0))
