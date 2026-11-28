// Hero search — jump to any section or page.
//
// The index below is the whole site's table of contents. Entries pointing at a
// '#anchor' on the current page smooth-scroll; everything else navigates.
// Keyboard: "/" or Cmd/Ctrl-K focuses, arrows move, Enter goes, Esc closes.

const INDEX = [
  // --- landing sections ---
  { title: 'Features', desc: 'KVM, NVMe, 30-day billing and the API', kind: 'Section', href: 'index.html#features', keys: 'kvm nvme ssd api root access security ddos deploy' },
  { title: 'Which service is right for you?', desc: 'What each product is for, in one line each', kind: 'Section', href: 'pricing.html#which-service', keys: 'which plan choose compare difference shared vps reseller dedicated wordpress need help decide' },
  { title: 'Plans', desc: 'Every hosting, VPS and dedicated plan at a glance', kind: 'Section', href: 'pricing.html', keys: 'price cost cheap plan tier catalogue gst' },
  { title: 'Regions', desc: 'Mumbai and Delhi NCR, with latency', kind: 'Section', href: 'locations.html', keys: 'mumbai delhi bangalore bom del blr latency ping location datacentre data center map globe' },

  // --- pages ---
  { title: 'Pricing', desc: 'Full plan comparison, add-ons and billing FAQ', kind: 'Page', href: 'pricing.html', keys: 'cost billing invoice gst compare refund trial credit' },
  { title: 'Documentation', desc: 'Guides, CLI reference and the REST API', kind: 'Page', href: 'docs.html', keys: 'docs guide manual reference help sdk' },
  { title: 'Blog', desc: 'Engineering notes and product updates', kind: 'Page', href: 'blog.html', keys: 'articles news posts writing updates changelog post-mortem' },

  // --- service pages ---
  { title: 'KVM VPS hosting', desc: 'Full root access, KVM with its own kernel, fair-share vCPU and NVMe', kind: 'Page', href: 'vps-hosting.html', keys: 'vps kvm vds virtual private server root linux windows unmanaged managed cheap india vps india cheap vps india linux vps ubuntu debian almalinux mumbai delhi' },
  { title: 'One-click apps', desc: 'WordPress, n8n, Nextcloud, Odoo and 60-odd more on a VPS or VDS', kind: 'Page', href: 'apps.html', keys: 'one click apps one-click app images marketplace preinstalled wordpress woocommerce n8n nextcloud odoo gitlab docker portainer lamp lemp laravel django supabase grafana uptime kuma immich jitsi minecraft tally metatrader self hosted apps vps vds' },
  { title: 'VPS hosting in Mumbai', desc: 'KVM VPS and VDS in the Mumbai (BOM-1) region, with latency by city', kind: 'Page', href: 'vps-hosting-mumbai.html', keys: 'vps mumbai bom bom-1 maharashtra pune west india kvm vds latency mumbai vps vps in mumbai vps hosting mumbai' },
  { title: 'VPS hosting in Delhi NCR', desc: 'KVM VPS and VDS in the Delhi NCR (DEL-1) region, same price as Mumbai', kind: 'Page', href: 'vps-hosting-delhi.html', keys: 'vps delhi ncr del del-1 noida gurgaon gurugram jaipur lucknow chandigarh north india kvm vds latency vps in delhi delhi vps vps hosting delhi' },
  { title: 'Dedicated server in Mumbai or Delhi NCR', desc: 'Bare-metal servers in the Mumbai (BOM-1) or Delhi NCR (DEL-1) region, with latency by city', kind: 'Page', href: 'dedicated-server-mumbai.html', keys: 'dedicated server mumbai delhi ncr bom bom-1 del del-1 bare metal noida gurgaon pune ipmi latency india' },
  { title: 'VPS for Chennai, Bangalore and South India', desc: 'Served from Mumbai today; Chennai and Bengaluru regions planned', kind: 'Page', href: 'vps-hosting-chennai-bangalore.html', keys: 'vps chennai bangalore bengaluru hyderabad kochi coimbatore south india tamil nadu karnataka blr maa latency' },
  { title: 'Web hosting in Mumbai', desc: 'cPanel and managed WordPress hosting on Mumbai servers', kind: 'Page', href: 'web-hosting-mumbai.html', keys: 'web hosting mumbai cpanel wordpress shared litespeed india server location' },
  { title: 'Web & cPanel hosting', desc: 'LiteSpeed, NVMe, cPanel and free SSL', kind: 'Page', href: 'cpanel-hosting.html', keys: 'cpanel shared web hosting unlimited litespeed whm softaculous cheap linux india cheap web hosting web hosting india cheap cpanel hosting business web hosting small business renewal' },
  { title: 'WordPress hosting', desc: 'Managed WordPress on LiteSpeed with LSCache', kind: 'Page', href: 'wordpress-hosting.html', keys: 'wordpress wp woocommerce managed lscache litespeed staging cheap india cheap wordpress hosting wordpress hosting india wordpress hosting plans price' },
  { title: 'Reseller hosting', desc: 'White-label WHM reseller plans', kind: 'Page', href: 'reseller-hosting.html', keys: 'reseller whm white label nameservers whmcs agency oversell india linux reseller hosting reseller hosting india cpanel' },
  { title: 'Dedicated servers', desc: 'Bare metal, Linux or Windows; see current prices', kind: 'Page', href: 'dedicated-servers.html', keys: 'dedicated bare metal server windows linux ipmi unmetered price india dedicated server india cheap dedicated server linux dedicated server windows dedicated server ubuntu debian rocky almalinux rdp' },
  { title: 'Data centre locations', desc: 'Mumbai and Delhi NCR, with latency', kind: 'Page', href: 'locations.html', keys: 'location region mumbai delhi bangalore bom del blr latency data centre residency' },
  { title: 'Contact us', desc: 'Phone, WhatsApp, email and our office address', kind: 'Page', href: 'contact.html', keys: 'contact support phone number email whatsapp address help call 7599450220 agra' },
  { title: 'About us', desc: 'Who runs Bigdomainhost, and how', kind: 'Page', href: 'about.html', keys: 'about company indian hosting who' },

  // --- applications ---
  { title: 'Tally on Cloud', desc: 'Tally Prime on a Windows server; see current prices', kind: 'Page', href: 'tally-on-cloud.html', keys: 'tally prime cloud accounting rdp windows multi user gold silver ca books gst tally on cloud price tally cloud price tally server hosting tally on aws aws mac' },
  { title: 'Minecraft & game servers', desc: 'Indian ping, any modpack; see current prices', kind: 'Page', href: 'minecraft-server-hosting.html', keys: 'minecraft game server modpack forge fabric paper pterodactyl valheim rust ark ping minecraft server hosting india minecraft server price cheap minecraft server hosting minecraft vps' },

  // --- products ---
  { title: 'Web development', desc: 'Websites designed, built and hosted, on a fixed quote', kind: 'Page', href: 'web-development.html', keys: 'website development design designer build web developer agency wordpress ecommerce store landing page redesign seo quote' },
  { title: 'GPU servers', desc: 'NVIDIA cards for AI and rendering; see current prices', kind: 'Page', href: 'gpu-server-hosting.html', keys: 'gpu nvidia cuda a100 h100 rtx l40s vram ai ml training inference llm rendering blender pytorch tensorflow gpu server gpu server india gpu dedicated server gpu server price rtx 4090 l4 a6000' },

  // --- guides ---
  { title: 'Best VPS hosting in India', desc: 'Six providers compared, written by us', kind: 'Guide', href: 'guide-best-vps-hosting-india.html', keys: 'best vps india cheap vps price compare comparison kvm linux virtual private server hostinger milesweb domainracer ovhcloud webyne managed vps unmanaged vps' },
  { title: 'Best web hosting in India', desc: 'Best hosting by use case: cPanel, WordPress and reseller compared, written by us', kind: 'Guide', href: 'guide-best-web-hosting-india.html', keys: 'best web hosting india cheap hosting provider compare comparison cpanel wordpress reseller hostinger milesweb bigrock godaddy bluehost domainracer hostingraja best hosting in india best hosting india best cpanel hosting best cpanel web hosting small business' },
  { title: 'WordPress speed for India', desc: 'What actually moves the number', kind: 'Guide', href: 'guide-wordpress-speed-optimization-india.html', keys: 'speed slow performance ttfb lcp core web vitals cache litespeed images fonts' },
  { title: 'VPS vs shared hosting', desc: 'Which one you actually need', kind: 'Guide', href: 'guide-vps-vs-shared-hosting.html', keys: 'vps shared difference compare upgrade managed unmanaged when move' },
  { title: 'How much RAM does a VPS need?', desc: 'Sizing by workload, with numbers', kind: 'Guide', href: 'guide-how-much-ram-does-a-vps-need.html', keys: 'ram memory size sizing oom swap wordpress woocommerce minecraft tally' },
  { title: 'Switching web hosts', desc: 'When to switch web hosts, and a zero-downtime checklist', kind: 'Guide', href: 'guide-migrate-website-to-new-host.html', keys: 'migrate migration move transfer dns ttl cutover email cron rollback switch web hosts changing web hosts change host free migration zero downtime' },
  { title: 'GST on web hosting', desc: 'Rate, input credit and foreign hosts', kind: 'Guide', href: 'guide-gst-on-web-hosting-india.html', keys: 'gst tax invoice input credit gstin reverse charge oidar 18%' },
  { title: 'What is a VPS?', desc: 'VPS full form, meaning and uses', kind: 'Guide', href: 'guide-what-is-vps.html', keys: 'vps full form meaning what is vps virtual private server kvm hypervisor vps vs shared vds dedicated' },
  { title: 'TallyPrime Cloud Access vs Tally on Cloud', desc: 'Tally’s own cloud vs a Tally server', kind: 'Guide', href: 'guide-tallyprime-cloud-access-vs-tally-on-cloud.html', keys: 'tally prime cloud access tallyprime cloud tally on cloud compare comparison rdp server price licence' },
  { title: 'How to host a website', desc: 'Step by step, for India', kind: 'Guide', href: 'guide-how-to-host-a-website.html', keys: 'how to host a website hosting steps upload dns ssl cpanel wordpress go live publish' },
  { title: 'Tally on mobile', desc: 'TallyPrime on Android and iPhone', kind: 'Guide', href: 'guide-tally-on-mobile.html', keys: 'tally mobile phone android iphone ios app remote desktop rdp tallyprime reports' },
  { title: 'What is WHM?', desc: 'WebHost Manager vs cPanel', kind: 'Guide', href: 'guide-what-is-whm.html', keys: 'whm full form webhost manager what is whm whm vs cpanel reseller root packages accounts' },
  { title: 'Server cost in India', desc: 'VPS, dedicated and GPU prices in rupees', kind: 'Guide', href: 'guide-server-cost-india.html', keys: 'server cost price india how much does a server cost vps dedicated gpu rent buy colocation' },
  { title: 'AI server in India', desc: 'Hardware for training and inference', kind: 'Guide', href: 'guide-ai-server-india.html', keys: 'ai server gpu llm inference training vram machine learning ml deep learning' },
  { title: 'Tally remote access', desc: 'Four ways to use TallyPrime remotely', kind: 'Guide', href: 'guide-tally-remote-access.html', keys: 'tally remote access login remote user tally.net rdp vpn anywhere' },
  { title: 'Windows VPS India', desc: 'Windows Server over RDP', kind: 'Guide', href: 'windows-vps-india.html', keys: 'windows vps rdp windows server 2019 2022 remote desktop vds licence' },
  { title: 'VPS for trading', desc: 'MT5, algo bots and broker APIs', kind: 'Guide', href: 'vps-for-trading-india.html', keys: 'trading vps forex mt4 mt5 metatrader algo bot api always on' },
  { title: 'Install cPanel on a VPS', desc: 'cPanel and WHM, step by step', kind: 'Guide', href: 'guide-install-cpanel-on-vps.html', keys: 'install cpanel whm vps installation licence license setup' },
  { title: 'cPanel port numbers', desc: '2083, 2087, 2096 and the rest', kind: 'Guide', href: 'guide-cpanel-port-numbers.html', keys: 'cpanel port 2083 2082 whm 2087 2086 webmail 2096 2095 firewall' },
  { title: 'Best dedicated server in India', desc: 'Providers compared', kind: 'Guide', href: 'guide-best-dedicated-server-india.html', keys: 'best dedicated server india compare comparison providers bare metal' },
  { title: 'Dedicated server management', desc: 'Managed vs unmanaged', kind: 'Guide', href: 'guide-dedicated-server-management.html', keys: 'dedicated server management managed unmanaged patching monitoring backups ipmi' },
  { title: 'Web hosting vs web publishing', desc: 'The difference explained', kind: 'Guide', href: 'guide-web-hosting-vs-web-publishing.html', keys: 'web hosting web publishing difference cms publish' },
  { title: 'Web hosting kya hai', desc: 'Hindi mein web hosting', kind: 'Guide', href: 'guide-web-hosting-kya-hai.html', keys: 'web hosting kya hai hindi hosting kya hai vps kya hai' },
  { title: 'Paying for hosting in India', desc: 'UPI, cards, net banking and bank transfer', kind: 'Guide', href: 'guide-pay-for-web-hosting-india.html', keys: 'pay payment upi card debit credit net banking netbanking wallet bank transfer neft imps rtgs razorpay autopay mandate refund failed forex international' },
  { title: '502 Bad Gateway: causes and fixes', desc: 'Fix Nginx, PHP-FPM, socket and Cloudflare 502 errors', kind: 'Guide', href: 'guide-502-bad-gateway.html', keys: '502 bad gateway nginx php-fpm proxy upstream cloudflare error fix gateway' },
  { title: '504 Gateway Timeout explained', desc: 'Causes, logs to check, and Nginx/PHP-FPM fixes', kind: 'Guide', href: 'guide-504-gateway-timeout.html', keys: '504 gateway timeout error nginx php-fpm proxy_read_timeout fastcgi_read_timeout cloudflare 524 502 503 slow query' },
  { title: 'ERR_CONNECTION_RESET fix', desc: 'Causes of connection resets and how to fix them', kind: 'Guide', href: 'guide-connection-reset.html', keys: 'err_connection_reset connection reset by peer tcp rst ssh git curl nginx php-fpm firewall' },
  { title: 'Deploy a Python app on a VPS', desc: 'Gunicorn, Uvicorn, systemd, Nginx and HTTPS on Ubuntu', kind: 'Guide', href: 'guide-deploy-python-app-vps.html', keys: 'python flask django fastapi gunicorn uvicorn nginx systemd deploy vps ubuntu certbot 502' },
  { title: 'DNS_PROBE_FINISHED_NXDOMAIN fix', desc: 'What the Chrome NXDOMAIN error means and how to fix it', kind: 'Guide', href: 'guide-dns-probe-finished-nxdomain.html', keys: 'dns_probe_finished_nxdomain nxdomain dns chrome flush cache dig nslookup whois servfail dnssec nameservers domain expired' },
  { title: 'ERR_CONNECTION_REFUSED fix', desc: 'Why a site refuses to connect and how to fix it', kind: 'Guide', href: 'guide-err-connection-refused.html', keys: 'err_connection_refused connection refused refused to connect localhost chrome firefox unable to connect nginx apache firewall ufw ss port 80 443 cloudflare 521' },
  { title: 'ERR_TOO_MANY_REDIRECTS fix', desc: 'Find and fix redirect loops: Cloudflare, htaccess, WordPress', kind: 'Guide', href: 'guide-err-too-many-redirects.html', keys: 'err_too_many_redirects redirect loop too many redirects cloudflare flexible ssl htaccess nginx wordpress https www' },
  { title: 'SSH connection refused (port 22)', desc: 'Fix sshd, port, firewall and fail2ban causes', kind: 'Guide', href: 'guide-ssh-connection-refused.html', keys: 'ssh connection refused port 22 sshd vps firewall ufw firewalld fail2ban ssh.socket timed out permission denied console' },
  { title: '403 Forbidden: causes and fixes', desc: 'Fix permission, .htaccess, WAF and Cloudflare 403 errors', kind: 'Guide', href: 'guide-403-forbidden.html', keys: '403 forbidden apache nginx htaccess permissions directoryindex cloudflare waf modsecurity selinux error fix' },
  { title: '500 Internal Server Error: fixes', desc: 'Fix .htaccess, PHP, permission and WordPress 500 errors', kind: 'Guide', href: 'guide-500-internal-server-error.html', keys: '500 internal server error htaccess php fatal memory permissions suexec wordpress cpanel error log fix' },
  { title: 'ERR_SSL_PROTOCOL_ERROR fix', desc: 'Fix TLS handshake errors in Chrome, Edge and Nginx', kind: 'Guide', href: 'guide-err-ssl-protocol-error.html', keys: 'err_ssl_protocol_error ssl tls handshake https certificate nginx certbot cloudflare 525 chrome firefox' },
  { title: 'Database connection error fix', desc: 'WordPress wp-config, MySQL, MariaDB and cPanel fixes', kind: 'Guide', href: 'guide-error-establishing-database-connection.html', keys: 'error establishing database connection wordpress wp-config db_host mysql mariadb cpanel repair privileges' },
  { title: 'NET::ERR_CERT_DATE_INVALID fix', desc: 'Expired SSL certificate or wrong device clock', kind: 'Guide', href: 'guide-net-err-cert-date-invalid.html', keys: 'net err cert date invalid ssl certificate expired clock behind connection not private certbot renew autossl letsencrypt' },
  { title: 'Point a domain to a VPS', desc: 'A and AAAA records, TTL, dig checks, Nginx and Certbot', kind: 'Guide', href: 'guide-point-domain-to-vps.html', keys: 'point domain vps a record aaaa cname www dns ttl propagation dig nslookup nginx certbot cloudflare ssl' },
  { title: 'Ubuntu VPS initial setup', desc: 'Secure a new Ubuntu 24.04 server step by step', kind: 'Guide', href: 'guide-ubuntu-vps-initial-setup.html', keys: 'ubuntu vps initial setup 24.04 ssh sudo user ufw firewall unattended upgrades swap timezone hostname fail2ban secure server' },
  { title: 'WordPress white screen of death', desc: 'Fix critical errors: recovery mode, debug.log, plugins', kind: 'Guide', href: 'guide-wordpress-white-screen-of-death.html', keys: 'wordpress white screen death critical error recovery mode debug log wp_debug plugin theme memory php fatal' },
  { title: 'How to check Ubuntu version', desc: 'lsb_release, os-release, hostnamectl and support dates', kind: 'Guide', href: 'guide-check-ubuntu-version.html', keys: 'how to check ubuntu version find see know what version of ubuntu do i have command lsb_release os-release hostnamectl uname lts support' },
  { title: 'Fix slow MySQL queries', desc: 'Slow query log, EXPLAIN, indexes and buffer pool', kind: 'Guide', href: 'guide-fix-slow-mysql-queries.html', keys: 'fix slow mysql queries slow query log explain analyze mysqldumpslow pt-query-digest index composite covering innodb buffer pool import mariadb wordpress query monitor' },
  { title: 'How to SSH into a server', desc: 'SSH from Windows, Mac or Linux, plus common fixes', kind: 'Guide', href: 'guide-how-to-ssh-into-server.html', keys: 'how to ssh into server ssh command what is ssh secure shell port 22 windows powershell putty mac linux terminal ssh key ssh-keygen known_hosts host key fingerprint permission denied publickey ssh config tmux' },
  { title: 'What is SFTP? SFTP and SCP', desc: 'Use sftp, scp and rsync to move files over SSH', kind: 'Guide', href: 'guide-sftp-scp.html', keys: 'what is sftp scp command how to use sftp how to scp sftp vs ftp ftps filezilla winscp cyberduck rsync ssh key port 22 upload files' },
  { title: 'What is an SSH key?', desc: 'Create an SSH key and add it to servers and GitHub', kind: 'Guide', href: 'guide-ssh-keys.html', keys: 'what is an ssh key ssh key generate create set up ssh-keygen ed25519 rsa github authorized_keys ssh-copy-id ssh-agent passphrase windows powershell macos linux disable password login' },
  { title: 'What is an SSH tunnel', desc: 'SSH port forwarding with -L, -R and -D, step by step', kind: 'Guide', href: 'guide-ssh-tunnel.html', keys: 'ssh tunnel port forwarding local remote reverse dynamic socks proxy -L -R -D localforward mysql postgresql putty autossh allowtcpforwarding gatewayports' },
  { title: 'Who hosts a website?', desc: 'Find any site\'s host with dig, whois, RDAP and headers', kind: 'Guide', href: 'guide-who-hosts-a-website.html', keys: 'who hosts a website check website hosting details find hosting provider where is my website hosted whois rdap apnic asn ip lookup nameservers mx cloudflare' },
  { title: 'WordPress plugin not working', desc: 'Fix plugin conflicts, errors and failed updates', kind: 'Guide', href: 'guide-wordpress-plugin-not-working.html', keys: 'wordpress plugin not working conflict error fatal after update rollback health check troubleshooting debug log shortcode settings not saving cache' },
  { title: 'Domain vs hosting explained', desc: 'What a domain and hosting are and how to connect them', kind: 'Guide', href: 'guide-domain-vs-hosting.html', keys: 'what is hosting and domain web hosting domain name difference domain vs hosting registrar registry nameservers a record dns expiry renewal free domain buy separately do i need hosting' },
  { title: 'How to install WordPress', desc: 'cPanel, Softaculous, Ubuntu VPS and WP-CLI steps', kind: 'Guide', href: 'guide-install-wordpress.html', keys: 'how to install wordpress install wordpress cpanel softaculous manual install mysql database wp-config ubuntu 24.04 vps nginx apache php-fpm mariadb wp-cli certbot https permalinks create make wordpress website theme pages' },
  { title: 'How to make a Minecraft server', desc: 'Paper, Java 25, systemd and port 25565 on a VPS', kind: 'Guide', href: 'guide-make-minecraft-server.html', keys: 'how to make a minecraft server create host minecraft server setup vps linux ubuntu paper papermc vanilla server.jar java 25 eula.txt xms xmx systemd tmux ufw port 25565 server.properties whitelist online-mode op backups bedrock geyser 19132 cgnat port forwarding' },
  { title: 'Minecraft server RAM guide', desc: 'RAM sizing for Java, Bedrock and modded servers', kind: 'Guide', href: 'guide-minecraft-server-ram.html', keys: 'how much ram for minecraft server minecraft server ram requirements modded modpack forge fabric paper bedrock dedicated server java xmx aikar flags garbage collection spark chunky pre-generate view-distance simulation-distance lag fix tps' },
  { title: 'What is an SSL handshake?', desc: 'TLS 1.3 handshake steps, HTTPS, certificates and fixes', kind: 'Guide', href: 'guide-ssl-tls-handshake.html', keys: 'what is an ssl handshake tls handshake ssl vs tls what is tls what is https http vs https certificate ca clienthello serverhello key share 1-rtt 0-rtt session resumption sni intermediate expired certificate openssl s_client curl ssl handshake failed' },
  { title: 'How to take backup in Tally Prime', desc: 'Back up, schedule and restore TallyPrime company data', kind: 'Guide', href: 'guide-tally-backup.html', keys: 'how to take backup in tally prime tally backup tallyprime backup and restore how to restore tally data tally data location data path tallydrive schedule backup migrate tally.erp 9 tally on cloud' },
  { title: 'Tally multi user setup', desc: 'Share one Gold licence and data across office PCs', kind: 'Guide', href: 'guide-tally-multi-user.html', keys: 'tally multi user tallyprime multi-user setup silver vs gold gold license network setup lan gateway server data path shared folder multiple computers educational mode tvu rdp rds cal remote access cloud access vpn' },
  { title: 'What is a web server?', desc: 'How web servers work, plus Apache vs Nginx vs LiteSpeed', kind: 'Guide', href: 'guide-what-is-web-server.html', keys: 'what is web server web server nginx apache httpd litespeed lscache caddy reverse proxy php-fpm htaccess application server http request dns tls nginx vs apache' },
  { title: 'DPDP Act data localisation', desc: 'Section 16, DPDP Rules 2025, RBI rules and hosting in India', kind: 'Guide', href: 'guide-dpdp-act-data-localisation-hosting.html', keys: 'dpdp act data localisation data localization does data need to be stored in india dpdp rules 2025 section 16 cross-border transfer rule 15 rule 13 significant data fiduciary rbi data localisation payment data storage cert-in logs 180 days breach 72 hours hosting data in india compliance can indian company host data outside india' },
  { title: 'Free SSL vs paid SSL', desc: 'DV, OV, EV, warranty, wildcards and 2026 lifetimes', kind: 'Guide', href: 'guide-free-vs-paid-ssl.html', keys: 'free ssl vs paid ssl dv ov ev ssl difference is lets encrypt safe ssl certificate india wildcard ssl certificate do i need a paid ssl certificate autossl acme certificate validity 200 days 47 days warranty openssl x509 ev indicator' },
  { title: 'What is a Tier 3 data center?', desc: 'Tier III vs IV, N+1, certification and how to verify', kind: 'Guide', href: 'guide-tier-3-data-centre.html', keys: 'what is a tier 3 data center tier iii data centre tier 3 vs tier 4 uptime institute tier levels tier i tier ii tier iv concurrently maintainable fault tolerant n+1 99.982 tcdd tccf tcos tia-942 rated-3 certified facilities list mumbai delhi ncr' },
  { title: 'Website kaise banaye?', desc: 'डोमेन, होस्टिंग, WordPress, SSL और SEO हिंदी में', kind: 'Guide', href: 'guide-website-kaise-banaye.html', keys: 'website kaise banaye website banane ka tarika free website kaise banaye wordpress website kaise banaye apni website kaise banaye business website kaise banaye वेबसाइट कैसे बनाएँ domain hosting cpanel softaculous wordpress theme ssl seo backup nameservers hindi' },
  { title: 'What does 99.9% uptime mean?', desc: 'Downtime table, uptime SLAs, credits and monitoring', kind: 'Guide', href: 'guide-what-does-99-9-uptime-mean.html', keys: 'what does 99.9 uptime mean 99.9 uptime downtime per month 99.9 vs 99.99 uptime uptime sla hosting uptime guarantee how to calculate uptime nines availability 99.95 99.999 five nines service credit scheduled maintenance composite availability status page monitoring' },
  { title: 'What is a CDN?', desc: 'Edge caching, TTLs, CDN vs hosting and Cloudflare setup', kind: 'Guide', href: 'guide-what-is-cdn.html', keys: 'what is a cdn content delivery network how does a cdn work do i need a cdn cdn vs hosting cloudflare cdn india cdn for wordpress edge cache pop origin cache hit ratio ttl cache-control cf-cache-status purge full strict flexible ssl redirect loop cf-connecting-ip ddos waf' },
  { title: 'What is WooCommerce?', desc: 'Costs, requirements, vs Shopify, Indian gateways', kind: 'Guide', href: 'guide-what-is-woocommerce.html', keys: 'what is woocommerce is woocommerce free woocommerce requirements php mysql mariadb memory limit woocommerce vs shopify woocommerce hosting india woocommerce payment gateway india razorpay payu cashfree upi inr currency shipping zones pin code object cache redis action scheduler wp-cron vps' },
  { title: 'White label reseller hosting', desc: 'WHM reseller accounts, private nameservers, limits, VPS', kind: 'Guide', href: 'guide-white-label-reseller-hosting.html', keys: 'white label reseller hosting what is reseller hosting whm reseller hosting private nameservers reseller glue records ns1 ns2 cpanel branding whmcs blesta hostbill reseller hosting vs vps start web hosting business india overselling inodes abuse backups' },
  { title: '503 Service Unavailable fix', desc: 'What HTTP 503 means and how to fix it on your server', kind: 'Guide', href: 'guide-503-service-unavailable.html', keys: '503 service unavailable http error 503 temporarily unavailable wordpress maintenance php-fpm entry processes retry-after rate limit' },
  { title: 'ERR_ADDRESS_UNREACHABLE fix', desc: 'Why Chrome cannot reach an IP address and how to fix it', kind: 'Guide', href: 'guide-err-address-unreachable.html', keys: 'err_address_unreachable net::err_address_unreachable chrome android router 192.168.1.1 admin page vpn ipv6 aaaa no route to host destination unreachable gateway lan' },
  { title: 'ERR_CERT_AUTHORITY_INVALID fix', desc: 'Why a certificate is not trusted and how to fix it', kind: 'Guide', href: 'guide-err-cert-authority-invalid.html', keys: 'err_cert_authority_invalid net::err_cert_authority_invalid your connection is not private self-signed certificate intermediate chain fullchain openssl s_client showcerts let\'s encrypt autossl cloudflare origin ca antivirus https scanning android' },
  { title: 'ERR_CONNECTION_CLOSED fix', desc: 'Why Chrome says the site unexpectedly closed the connection, and how to fix it', kind: 'Guide', href: 'guide-err-connection-closed.html', keys: 'err_connection_closed net::err_connection_closed android chrome unexpectedly closed the connection tls handshake nginx worker_connections cloudflare' },
  { title: 'ERR_CONNECTION_TIMED_OUT fix', desc: 'Why a site took too long to respond and how to fix it', kind: 'Guide', href: 'guide-err-connection-timed-out.html', keys: 'err_connection_timed_out connection timed out took too long to respond chrome android firefox firewall drop reject ufw nc curl traceroute mtr tcpdump fail2ban cloudflare 522' },
  { title: 'ERR_EMPTY_RESPONSE fix', desc: 'Why a site sends no data and how to fix it', kind: 'Guide', href: 'guide-err-empty-response.html', keys: 'err_empty_response net::err_empty_response no data received didn\'t send any data this page isn\'t working chrome empty reply from server curl 52 nginx 444 php-fpm segfault cookies vpn proxy' },
  { title: 'ERR_HTTP2_PROTOCOL_ERROR fix', desc: 'What the HTTP/2 protocol error means and how to fix it', kind: 'Guide', href: 'guide-err-http2-protocol-error.html', keys: 'err_http2_protocol_error net::err_http2_protocol_error http2 chrome nginx headers curl rst_stream antivirus cookies' },
  { title: 'ERR_NAME_NOT_RESOLVED fix', desc: 'Why a site\'s name will not resolve and how to fix it', kind: 'Guide', href: 'guide-err-name-not-resolved.html', keys: 'err_name_not_resolved net::err_name_not_resolved android chrome dns lookup failed private dns flush dns 1.1.1.1 8.8.8.8 nxdomain nameservers a record expired domain dnssec servfail dig nslookup whois' },
  { title: 'ERR_NETWORK_CHANGED fix', desc: 'Why Chrome says a network change was detected and how to stop it', kind: 'Guide', href: 'guide-err-network-changed.html', keys: 'err_network_changed a network change was detected net::err_network_changed connection interrupted chrome vpn wi-fi mobile data ipv6 hyper-v virtualbox windows android mac' },
  { title: 'ERR_QUIC_PROTOCOL_ERROR fix', desc: 'Why Chrome\'s HTTP/3 over QUIC fails and how to fix it', kind: 'Guide', href: 'guide-err-quic-protocol-error.html', keys: 'err_quic_protocol_error net::err_quic_protocol_error quic http3 udp 443 chrome flags alt-svc cloudflare nginx' },
  { title: 'ERR_SSL_VERSION_OR_CIPHER_MISMATCH fix', desc: 'Why browser and server share no TLS version or cipher, and the fix', kind: 'Guide', href: 'guide-err-ssl-version-or-cipher-mismatch.html', keys: 'err_ssl_version_or_cipher_mismatch ssl version cipher mismatch secure connection tls 1.2 tls 1.3 tls 1.0 rc4 3des sni cloudflare nginx ssl_protocols apache sslprotocol openssl s_client ssl labs' },
  { title: 'This site can\'t be reached fix', desc: 'What each Chrome error code means and how to fix it', kind: 'Guide', href: 'guide-this-site-cant-be-reached.html', keys: 'this site can\'t be reached site can\'t be reached chrome android took too long to respond err_connection_timed_out err_name_not_resolved dns_probe_finished_nxdomain refused reset closed quic network changed triage' },
  { title: 'Database kya hai?', desc: 'टेबल, DBMS, SQL, NoSQL और backup आसान हिंदी में', kind: 'Guide', href: 'guide-database-kya-hai.html', keys: 'database kya hai database kya hota hai dbms kya hai database ke prakar sql kya hai डेटाबेस क्या है डेटाबेस के प्रकार mysql mariadb postgresql mongodb redis sqlite table row column primary key nosql phpmyadmin backup spreadsheet hindi' },
  { title: 'Ecommerce kya hai?', desc: 'ई-कॉमर्स के प्रकार, ऑर्डर का सफ़र और शुरुआत के चरण', kind: 'Guide', href: 'guide-ecommerce-kya-hai.html', keys: 'ecommerce kya hai e commerce kya hai ecommerce business kaise kare ecommerce ke prakar online store kaise banaye ई-कॉमर्स क्या है ई कॉमर्स के प्रकार b2c b2b c2c d2c marketplace woocommerce payment gateway upi shipping cod online business hindi' },
  { title: 'FTP vs SFTP vs FTPS', desc: 'Ports, encryption, modes and which protocol to use', kind: 'Guide', href: 'guide-ftp-vs-sftp-vs-ftps.html', keys: 'ftp vs sftp sftp vs ftps ftp types ftp port 21 22 990 explicit implicit ftps active passive mode filezilla winscp econnrefused 530 login cpanel ftp accounts' },
  { title: 'Linux dedicated server guide', desc: 'Distros, RAID, IPMI, first-day setup and cost factors', kind: 'Guide', href: 'guide-linux-dedicated-server.html', keys: 'linux dedicated server india hosting best linux distro for server ubuntu lts debian rocky linux almalinux support lifecycle raid 1 5 10 nvme ipmi managed unmanaged cpanel supported os' },
  { title: 'npm cache clean --force', desc: 'Clear or verify the npm cache, and what to try instead', kind: 'Guide', href: 'guide-npm-cache-clean.html', keys: 'npm cache clean clear force verify config get cache npm ci npx yarn cache clean pnpm store prune node_modules EINTEGRITY docker' },
  { title: 'npm vs pnpm compared', desc: 'Storage, strictness, commands and how to migrate', kind: 'Guide', href: 'guide-npm-vs-pnpm.html', keys: 'npm vs pnpm yarn bun what is pnpm store hard links symlinks phantom dependencies lockfile pnpm-lock.yaml workspaces pnpm import dlx frozen-lockfile corepack' },
  { title: 'Operating system kya hai?', desc: 'OS के कार्य, प्रकार, kernel, shell और server OS हिंदी में', kind: 'Guide', href: 'guide-operating-system-kya-hai.html', keys: 'operating system kya hai operating system kya hai in hindi os ke prakar operating system ke karya os kya hai kernel shell ऑपरेटिंग सिस्टम क्या है ऑपरेटिंग सिस्टम के प्रकार windows linux macos android ios batch time-sharing real-time 32-bit 64-bit server os ubuntu hindi' },
  { title: 'Protocol kya hai?', desc: 'TCP/IP, HTTP, DNS, port number और प्रकार हिंदी में', kind: 'Guide', href: 'guide-protocol-kya-hai.html', keys: 'protocol kya hai protocol kya hota hai internet protocol kya hai protocol ke prakar tcp ip kya hai प्रोटोकॉल क्या है इंटरनेट प्रोटोकॉल http https ftp sftp ssh smtp imap pop3 dns dhcp tcp udp ipv4 ipv6 port number tls hindi' },
  { title: 'Python hosting in India', desc: 'What Django, Flask and FastAPI need from a host', kind: 'Guide', href: 'guide-python-hosting-india.html', keys: 'python hosting india django flask fastapi host python app wsgi asgi gunicorn uvicorn nginx vps gpu ram region mumbai delhi' },
  { title: 'URL kya hota hai?', desc: 'URL का full form, हिस्से, HTTPS और SEO के नियम हिंदी में', kind: 'Guide', href: 'guide-url-kya-hota-hai.html', keys: 'url kya hota hai url kya hai url ka full form url ke parts uniform resource locator यूआरएल क्या होता है यूआरएल का फुल फॉर्म scheme host domain port path query fragment http https absolute relative url encoding short url seo hindi' },
  { title: 'Web server kya hai?', desc: 'वेब सर्वर का काम, प्रकार और होस्टिंग से फ़र्क़', kind: 'Guide', href: 'guide-web-server-kya-hai.html', keys: 'web server kya hai web server kya hota hai web server ke prakar server kya hai apache kya hai nginx kya hai वेब सर्वर क्या है सर्वर क्या है apache nginx litespeed lscache caddy iis static dynamic reverse proxy htaccess application server database server web hosting curl server header hindi' },
  { title: 'Website cost in India (2026)', desc: 'Rough ranges for domain, hosting, build and upkeep', kind: 'Guide', href: 'guide-website-cost-india.html', keys: 'website cost in india website creation cost website making charges website development cost india how much does a website cost ecommerce website cost domain hosting renewal maintenance freelancer agency' },
  { title: 'What is PHP? Full form and uses', desc: 'PHP meaning, a simple program, versions and cPanel steps', kind: 'Guide', href: 'guide-what-is-php.html', keys: 'what is php full form hypertext preprocessor simple php program used for versions php -v phpinfo multiphp manager cpanel php-fpm' },
  { title: 'HTML vs HTML5', desc: 'What HTML5 changed, obsolete tags, and XML vs HTML', kind: 'Guide', href: 'guide-html-vs-html5.html', keys: 'html vs html5 html5 difference xml vs html doctype semantic elements header nav main article section audio video canvas svg forms input types web storage obsolete tags font center frameset whatwg living standard xhtml sitemap rss' },
  { title: 'Proxy server kya hai?', desc: 'Forward, reverse proxy, VPN से फ़र्क़ और सेटिंग आसान हिंदी में', kind: 'Guide', href: 'guide-proxy-server-kya-hai.html', keys: 'proxy server kya hai proxy server kya hota hai reverse proxy kya hai forward proxy transparent proxy anonymous proxy proxy vs vpn proxy kaise set kare प्रॉक्सी सर्वर क्या है रिवर्स प्रॉक्सी nginx proxy_pass cdn x-forwarded-for pac windows proxy hindi' },
  { title: 'Tally on Cloud price in India', desc: 'Per-user prices from Tally and five hosts, and what is extra', kind: 'Guide', href: 'guide-tally-on-cloud-price-india.html', keys: 'tally on cloud price india per user tallyprime cloud access price tally cloud hosting cost tally server licence tss gst silver gold checklist' },
  { title: '413 Request Entity Too Large fix', desc: 'Nginx, Apache, PHP, WordPress, Cloudflare and Express limits', kind: 'Guide', href: 'guide-413-request-entity-too-large.html', keys: '413 request entity too large payload too large content too large nginx client_max_body_size apache LimitRequestBody php upload_max_filesize post_max_size memory_limit wordpress upload size cpanel multiphp ini editor cloudflare express body-parser' },
  { title: 'Clear DNS cache (ipconfig /flushdns)', desc: 'Flush DNS on Windows, Mac, Linux, Chrome, Firefox and Android', kind: 'Guide', href: 'guide-clear-dns-cache.html', keys: 'ipconfig flushdns clear flush dns cache windows 11 mac mdnsresponder dscacheutil linux ubuntu resolvectl flush-caches nscd dnsmasq chrome net-internals clear host cache firefox about:networking android private dns iphone router ttl nslookup propagation' },
  { title: 'Deploy a Node.js app on a VPS', desc: 'Node.js LTS, PM2 or systemd, Nginx, SSL and MERN', kind: 'Guide', href: 'guide-deploy-nodejs-app-vps.html', keys: 'deploy node js nodejs app vps ubuntu 24.04 pm2 systemd startup save nginx reverse proxy websocket socket.io certbot ssl mern react vite mongodb atlas eaddrinuse eacces 502 nodesource nvm lts' },
  { title: 'Install Docker on Ubuntu', desc: 'Official repo install, docker group, ufw bypass, logs', kind: 'Guide', href: 'guide-install-docker-ubuntu.html', keys: 'install docker ubuntu 24.04 26.04 vps docker-ce docker.io compose plugin docker compose v2 v5 docker group sudo permission denied docker.sock ufw DOCKER-USER log rotation prune kvm' },
  { title: 'Self-host n8n on a VPS', desc: 'Docker Compose, HTTPS, webhook URL, backups, queue mode', kind: 'Guide', href: 'guide-n8n-self-host-vps-india.html', keys: 'n8n self hosted install ubuntu vps docker compose caddy https webhook url N8N_WEBHOOK_URL encryption key timezone Asia/Kolkata postgres sqlite queue mode redis backup sustainable use license' },
  { title: 'SSL certificate kya hai?', desc: 'SSL full form, HTTPS, DV/OV/EV और SSL लगाना आसान हिंदी में', kind: 'Guide', href: 'guide-ssl-certificate-kya-hai.html', keys: 'ssl certificate kya hai ssl full form in hindi https kya hai padlock ssl vs tls dv ov ev free ssl paid ssl let\'s encrypt autossl certbot caa not secure ssl certificate kaise lagaye एसएसएल सर्टिफ़िकेट क्या है hindi' },
  { title: 'VPS server kya hai?', desc: 'VPS का full form, KVM, shared से अंतर और कीमत', kind: 'Guide', href: 'guide-vps-server-kya-hai.html', keys: 'vps server kya hai vps kya hota hai vps full form in hindi vps hosting kya hai vps aur shared hosting mein antar vps ka use kvm hypervisor managed unmanaged ram tally trading n8n minecraft वीपीएस सर्वर क्या है hindi' },
  { title: 'WordPress Japanese keyword hack fix', desc: 'Confirm, clean, close the hole and clear Google results', kind: 'Guide', href: 'guide-wordpress-japanese-keyword-hack.html', keys: 'japanese keyword hack wordpress hacked spam redirect cloaking malware cpanel wp-cli verify-checksums search console security issues removals 404 410 nulled plugins sftp 2fa' },
  { title: 'Streak shutdown: alternatives', desc: 'Deadline, no-code platforms, Kite GTT, Kite Connect, static IP rules', kind: 'Guide', href: 'guide-streak-shutdown-alternatives.html', keys: 'streak discontinued shutting down shutdown alternative zerodha streak notice 10 december 2026 export strategies refund tradetron algotest empanelled algo provider kite gtt basket orders kite connect personal free 500 credits static ip NSE/INSP/77559 tech savvy undertaking SEBI retail algo' },
  { title: 'Couldn\'t open connection to server', desc: 'Telnet, FTP, MySQL, Minecraft and Tally connection errors', kind: 'Guide', href: 'guide-couldnt-open-connection-to-server.html', keys: 'couldn\'t open connection to server could not open connection to the host port 23 connect failed could not connect to server telnet filezilla ftp mysql error 2003 2002 postgresql connection refused minecraft failed to connect 25565 19132 tally gateway server port 9000 Test-NetConnection nc -zv ss -tlnp ufw firewall refused timed out 10061 111' },
  { title: 'VDS vs VPS', desc: 'Dedicated CPU cores vs shared vCPU, steal time and prices', kind: 'Guide', href: 'guide-vds-vs-vps.html', keys: 'vds vs vps vps vs vds difference dedicated cores shared vcpu cpu steal time st vmstat top mpstat noisy neighbour pinned cores virtual dedicated server price india' },
  { title: 'What is a bare metal server?', desc: 'Bare metal vs VPS, VDS and cloud server, and when to choose it', kind: 'Guide', href: 'guide-what-is-bare-metal-server.html', keys: 'bare metal server meaning definition dedicated server single tenant hypervisor type 1 kvm proxmox hyper-v vps vds cloud server difference noisy neighbour ipmi raid price india' },
  { title: 'What is web hosting?', desc: 'Meaning, how it works, six types and prices in India', kind: 'Guide', href: 'guide-what-is-web-hosting.html', keys: 'what is web hosting website hosting meaning definition how hosting works types shared cpanel wordpress reseller vps vds dedicated server cloud hosting free hosting github pages price india cost gst renewal domain vs hosting' },
  { title: 'Check SQL Server version (SELECT @@VERSION)', desc: 'Query, SSMS, sqlcmd, PowerShell, registry and Linux; map builds to CUs', kind: 'Guide', href: 'guide-check-sql-server-version.html', keys: 'how to check sql server version know select @@version serverproperty productversion productlevel productupdatelevel edition engineedition ssms object explorer server properties sqlcmd invoke-sqlcmd powershell errorlog registry patchlevel mssql16 linux mssql-server build number cumulative update cu gdr kb321185 sql server 2025 2022 2019' },
  { title: 'What is a server', desc: 'Client-server model, server types and ports, physical vs virtual servers', kind: 'Guide', href: 'guide-what-is-a-server.html', keys: 'what is a server meaning definition client server model architecture networking computer network types of servers web database mail file dns game application server ports 80 443 53 25 587 5432 3389 tcp three-way handshake physical virtual server vps vds cloud server vs desktop how to choose' },
  { title: 'What is DNS and what is a DNS server', desc: 'Resolver vs authoritative DNS, record types, TTL, dig and nslookup', kind: 'Guide', href: 'guide-what-is-dns.html', keys: 'what is dns server meaning how dns works domain name system recursive resolver authoritative nameserver stub resolver root servers tld lookup steps record types a aaaa cname mx txt ns caa srv soa ptr ttl propagation negative caching nxdomain dig nslookup trace public dns 1.1.1.1 8.8.8.8 9.9.9.9 doh port 53' },
  { title: 'What is an MCP server', desc: 'Model Context Protocol, transports, clients, security and self-hosting', kind: 'Guide', href: 'guide-what-is-mcp-server.html', keys: 'what is mcp server model context protocol ai tools resources prompts stdio streamable http sse claude desktop custom connector chatgpt vs code json-rpc oauth bearer token prompt injection least privilege remote mcp server self host vps caddy nginx reverse proxy tls secure mcp tunnel' },
  { title: 'What is Windows Server', desc: 'Editions, 2025 support dates, core and CAL licensing, and IIS', kind: 'Guide', href: 'guide-what-is-windows-server.html', keys: 'what is windows server os 2025 2022 2019 editions standard datacenter essentials azure edition licensing per core cal rds cal remote desktop users iis internet information services web server install-windowsfeature server core desktop experience roles tally mssql asp.net rdp windows vps dedicated 180 days licence' },
  { title: 'What is Private DNS and DNS over HTTPS', desc: 'Android Private DNS, DoH vs DoT, provider hostnames and setup', kind: 'Guide', href: 'guide-private-dns-doh.html', keys: 'what is private dns android private dns provider hostname dns over https doh dns over tls dot port 853 443 dns.google one.one.one.one dns.quad9.net chrome secure dns firefox windows 11 encrypted dns sni vpn private dns server cannot be accessed captive portal own resolver vps unbound adguard' },
  { title: 'What is a host and what is a hostname', desc: 'Host in networking, hostname vs FQDN, and how to find or change it', kind: 'Guide', href: 'guide-what-is-a-host-hostname.html', keys: 'what is host networking computer network hostname host name fqdn fully qualified domain name find check host name laptop windows mac linux hostname command hostnamectl scutil rename-computer naming rules 63 characters 15 characters etc hosts localhost 127.0.0.1 reverse dns ptr web host virtualisation host' },
  { title: 'What is an NTP server', desc: 'NTP, stratum, India\'s NPL and NIC servers, and time sync commands', kind: 'Guide', href: 'guide-what-is-ntp-server.html', keys: 'what is ntp server network time protocol port 123 stratum ntp server india time.nplindia.org samay1.nic.in samay2.nic.in in.pool.ntp.org cert-in directions chrony chronyc tracking sources timedatectl systemd-timesyncd w32tm resync time.windows.com nts sntp totp kerberos clock skew ist utc' },
  { title: 'What is a proxy server', desc: 'Forward vs reverse proxy, proxy types, proxy vs VPN and Nginx setup', kind: 'Guide', href: 'guide-what-is-proxy-server.html', keys: 'what is a proxy server forward proxy reverse proxy gateway rfc 9110 types http https socks5 transparent anonymous caching proxy vs vpn how to use set remove proxy windows android linux https_proxy squid 3128 nginx proxy_pass x-forwarded-for forwarded header 502 504' },
  { title: 'cPanel kya hai?', desc: 'cPanel का मतलब, 8 tools, WHM से अंतर और licence कीमत', kind: 'Guide', href: 'guide-cpanel-kya-hai.html', keys: 'cpanel kya hai cpanel kya hota hai cpanel in hindi cpanel ka use cpanel whm antar subdomain kaise banaye cpanel login 2083 file manager phpmyadmin softaculous jetbackup cron plesk licence price सीपैनल क्या है hindi' },
  { title: 'Dedicated server kya hai?', desc: 'Dedicated server का मतलब, bare metal, VPS और VDS से अंतर और कीमत', kind: 'Guide', href: 'guide-dedicated-server-kya-hai.html', keys: 'dedicated server kya hai dedicated server kya hota hai dedicated server meaning hindi bare metal server kya hai single tenant hypervisor kvm proxmox hyper-v vps vds cloud server antar ipmi raid managed unmanaged price india डेडिकेटेड सर्वर क्या है hindi' },
  { title: 'DNS kya hai? DNS server kya hai', desc: 'DNS का full form, resolver बनाम nameserver, records, TTL और nslookup', kind: 'Guide', href: 'guide-dns-kya-hai.html', keys: 'dns kya hai dns server kya hai dns kya hota hai dns full form in hindi domain name system resolver nameserver authoritative root server tld lookup a aaaa cname mx txt ns caa srv soa ptr ttl propagation nxdomain nslookup dig 1.1.1.1 8.8.8.8 9.9.9.9 doh डीएनएस क्या है hindi' },
  { title: 'Server kya hai?', desc: 'Client-server model, server के प्रकार, physical बनाम virtual server', kind: 'Guide', href: 'guide-server-kya-hai.html', keys: 'server kya hai server kya hota hai server meaning in hindi server ke prakar client server model client aur server mein antar port 80 443 53 25 587 5432 3389 tcp three-way handshake web database mail file dns game application server physical virtual server bare metal vps vds cloud server सर्वर क्या है सर्वर के प्रकार hindi' },
  { title: 'SSH kya hai, SSH kaise kare?', desc: 'Windows, Mac, Linux से SSH, PuTTY, keys और errors', kind: 'Guide', href: 'guide-ssh-kaise-kare.html', keys: 'ssh kya hai ssh kaise kare server me ssh kaise kare ssh full form secure shell port 22 windows powershell putty mac linux terminal ssh key ssh-keygen known_hosts host key fingerprint permission denied connection refused ssh config tmux एसएसएच क्या है hindi' },
  { title: 'AWS Lightsail Mumbai alternative', desc: 'Lightsail India price vs Bigdomainhost, Vultr and Akamai: 4 GB plans, transfer, rupee billing', kind: 'Guide', href: 'guide-aws-lightsail-mumbai-alternative.html', keys: 'aws lightsail mumbai alternative lightsail india price pricing ap-south-1 half transfer 4 gb $24 vultr akamai linode compare usd inr rupee billing upi gst cheap vps mumbai delhi ncr price per gb ram' },
  { title: 'DigitalOcean Bangalore alternative', desc: '4 GB VPS: DigitalOcean, Vultr, Akamai vs Bigdomainhost in INR', kind: 'Guide', href: 'guide-digitalocean-bangalore-alternative.html', keys: 'digitalocean india alternative bangalore blr1 droplet price inr rupees usd vultr akamai linode mumbai delhi ncr compare comparison vps 4gb upi gst per-second billing managed databases latency' },
  { title: 'Hostinger VPS India alternative', desc: 'Hostinger KVM 1 vs Bigdomainhost, MilesWeb and YouStable: 3-year cost and specs', kind: 'Guide', href: 'guide-hostinger-vps-alternative-india.html', keys: 'hostinger vps india alternative price kvm 1 renewal 999 upfront 24 months milesweb youstable bigdomainhost starter 674 2 vcpu 4 gb ram 5 tb mumbai delhi ncr monthly vps no contract compare' },
  { title: 'MilesWeb VPS alternative', desc: 'MilesWeb vs YouStable vs Cantech vs Bigdomainhost VPS: price, renewal, vCPU, city', kind: 'Guide', href: 'guide-milesweb-vps-alternative.html', keys: 'milesweb vps alternative milesweb vps price sm-l1 549 569 949 renewal youstable vstart cantech basic business cloud bigdomainhost starter 674 compare vps india 2 vcpu 4 gb 5 tb mumbai delhi ncr rupees upi ddos support' },
  { title: 'Cheap VPS India: 3-year cost', desc: '36-month cost, renewal price and price per GB RAM for 4 GB VPS plans in India', kind: 'Guide', href: 'guide-vps-india-3-year-cost.html', keys: 'cheap vps hosting india cheapest vps 3 year cost 36 months renewal price upfront term price per gb ram 4gb vps hostinger milesweb youstable bigrock domainracer webyne cantech contabo vultr lightsail digitalocean akamai monthly no lock-in rupee upi' },
  { title: 'KVM vs QEMU', desc: 'KVM vs QEMU, full virtualisation vs OpenVZ and LXC, and Docker on a KVM VPS', kind: 'Guide', href: 'guide-kvm-vs-qemu.html', keys: 'kvm vs qemu qemu kvm what is qemu what is kvm kernel-based virtual machine hypervisor full virtualization tcg emulation qemu-system-x86_64 qemu-img qcow2 libvirt virsh proxmox kvm vps openvz lxc container vps docker own kernel systemd-detect-virt nested virtualization vt-x amd-v kvm-ok' },
  { title: 'Managed vs unmanaged VPS', desc: 'Who patches, backs up and secures the server, the cPanel option and a checklist', kind: 'Guide', href: 'guide-managed-vs-unmanaged-vps.html', keys: 'managed vs unmanaged vps managed vps india managed vps hosting india self-managed vps unmanaged vps managed dedicated server shared responsibility model os patching unattended-upgrades firewall ufw ssh backups snapshots monitoring cpanel whm plesk managed support skills checklist' },
  { title: 'Static IP for algo trading in India', desc: 'Broker IP whitelisting rule, ISP static IP vs VPS, steps for each broker', kind: 'Guide', href: 'guide-static-ip-algo-trading-india.html', keys: 'static ip algo trading india api whitelisting nse sebi retail algo zerodha kite connect upstox dhan dhanhq angel one smartapi kotak neo fyers icici breeze isp static ip home broadband cgnat 100.64 vps dedicated ipv4 ipv6 gai.conf systemd bot python forex vps trading vps mumbai delhi' },
  { title: 'What is a cloud server', desc: 'Cloud server meaning, cloud server vs VPS, prices in India and first setup', kind: 'Guide', href: 'guide-what-is-cloud-server.html', keys: 'what is a cloud server cloud server meaning definition cloud server india cloud server vs vps vps vs cloud server cloud server vs dedicated server shared hosting iaas nist public private hybrid cloud kvm hypervisor ec2 droplet lightsail linode vultr cloud server price india first setup ssh ufw' },
  { title: 'Windows dedicated server', desc: 'Cost in India, Windows Server licensing, RDP, IIS and MSSQL setup', kind: 'Guide', href: 'guide-windows-server-licensing-setup.html', keys: 'windows dedicated server india price cost bare metal windows server 2019 2022 2025 licence license spla core licensing cal rds cal remote desktop rdp port 3389 firewall iis asp.net mssql sql server express standard enterprise vds vps tally' },
  { title: 'Tally on Cloud for Mac', desc: 'Use TallyPrime on a Mac with Windows App: setup, printing, exports, F-keys', kind: 'Guide', href: 'guide-tally-on-cloud-for-mac.html', keys: 'tally on cloud for mac macbook imac macos tallyprime mac windows app microsoft remote desktop rdp add pc printer redirection folder export alt+e clipboard function keys f1 f2 f12 fn globe control command option keyboard nla troubleshooting ipad iphone parallels windows 11 arm licence tallyprime cloud access browser' },
  { title: 'Cloud server India', desc: 'KVM cloud servers in Mumbai and Delhi NCR: plans, prices with GST, billing, data residency and setup', kind: 'Guide', href: 'cloud-server-india.html', keys: 'cloud server india cloud vps india price buy kvm mumbai delhi ncr bom-1 del-1 snapshots resize console ipv6 64 prepaid 30 day rupee wallet starter 674 standard 1348 performance 2696 power 5017 data residency dpdp cert-in no api bigdomainhost' },
  { title: 'Contabo alternative India', desc: 'Why teams switch from Contabo India (euro billing, €2.40 India surcharge, setup fee) to Bigdomainhost rupee VPS in Mumbai or Delhi NCR', kind: 'Guide', href: 'guide-contabo-vps-alternative-india.html', keys: 'contabo alternative india contabo india price mumbai navi mumbai surcharge 2.40 setup fee euro billing upi rupee cloud vps 4 24 months bigdomainhost starter 674 2 vcpu 4 gb 5 tb delhi ncr vds dedicated cores compare' },
  { title: 'E2E Networks alternative', desc: 'Why teams switch from E2E Cloud to Bigdomainhost: whole server for ₹674 per 30 days, IPv4 and NVMe included, WhatsApp support', kind: 'Guide', href: 'guide-e2e-networks-alternative.html', keys: 'e2e networks alternative e2e cloud pricing e1 e1lc c3 node hourly price reserved ip root storage data transfer support ticket delhi ncr chennai mumbai flat 30-day price vds dedicated cores whatsapp support indian cloud server' },
  { title: 'Hetzner alternative India', desc: 'Hetzner has no India region; Singapore CPX22 is €26.99 with 1 TB. Bigdomainhost: ₹674, 5 TB, Mumbai or Delhi NCR', kind: 'Guide', href: 'guide-hetzner-alternative-india.html', keys: 'hetzner india alternative no india region singapore cpx22 26.99 euro 1 tb traffic 7.40 per tb latency 55-70 ms upi rupees bigdomainhost starter 674 2 vcpu 4 gb 5 tb mumbai delhi ncr data in india' },
  { title: 'Vultr Mumbai alternative', desc: 'Why teams switch from Vultr Mumbai to Bigdomainhost: 4 GB for ₹674, 5 TB transfer, free DDoS filtering, rupee pricing by UPI', kind: 'Guide', href: 'guide-vultr-mumbai-alternative.html', keys: 'vultr mumbai india alternative delhi bangalore price pricing cloud compute vc2 4 gb $20 3 tb bandwidth overage $0.01 per gb ddos protection $10 hourly 672 hours usd invoice upi rupee billing cheap vps mumbai delhi ncr' },
  { title: 'Linux VPS hosting India', desc: 'Ubuntu, Debian and AlmaLinux KVM VPS in Mumbai or Delhi NCR, Starter 2 vCPU 4 GB at ₹674 per 30 days, with a first-hour hardening checklist', kind: 'Guide', href: 'linux-vps-india.html', keys: 'linux vps hosting india cheap linux vps india ubuntu debian almalinux rocky kvm vps mumbai delhi ncr root access ssh keys ufw firewalld unattended-upgrades dnf-automatic harden secure sizing starter 674 2 vcpu 4 gb standard 1348 performance 2696 power 5017' },
  { title: 'RDP server India', desc: 'Buy your own Windows RDP server in Mumbai or Delhi NCR: plans, RDS CAL licensing, sizing and security', kind: 'Guide', href: 'rdp-server-india.html', keys: 'rdp server india buy rdp cheap rdp rdp india windows server remote desktop admin rdp shared rdp rds cal two sessions tally on cloud 1899 windows vds 4499 mumbai delhi ncr nla port 3389 lockout lightsail e2e' },
  { title: 'VPS and reseller hosting for agencies in India', desc: 'Reseller WHM from ₹499/mo or a KVM VPS in Mumbai or Delhi NCR from ₹674 per 30 days: which suits your agency, plus setup, isolation, backups and client billing.', kind: 'Guide', href: 'vps-for-agencies.html', keys: 'vps for agencies, agency hosting india, hosting for web designers india, reseller hosting vs vps, client website hosting, whm, cpanel vps, cyberpanel' },
  { title: 'What is a bastion host', desc: 'SSH jump servers, ProxyJump (-J), agent forwarding risks and hardening', kind: 'Guide', href: 'guide-bastion-host-ssh-jump.html', keys: 'bastion host bastion server jump server jump host jump box ssh proxyjump ssh -J ssh config forwardagent agent forwarding allowtcpforwarding permitopen authenticationmethods mfa fido2 ed25519-sk loglevel verbose ufw private ip private network vpn wireguard session manager iap vps mumbai delhi' },
  { title: 'What is IIS server', desc: 'Internet Information Services explained: what it hosts, app pools, bindings, install, and IIS vs Nginx', kind: 'Guide', href: 'guide-what-is-iis.html', keys: 'what is iis server internet information services iis 10 windows server web server role application pool app pool w3wp was http.sys bindings host header web.config applicationhost.config install-windowsfeature web-server includemanagementtools server manager classic asp php fastcgi php-cgi asp.net core hosting bundle kestrel nginx reverse proxy linux iis vs nginx apache appcmd windows vps vds' },
  { title: 'What is Nginx', desc: 'Event-driven design, reverse proxy config, nginx -t and Nginx vs Apache', kind: 'Guide', href: 'guide-what-is-nginx.html', keys: 'what is nginx engine x web server reverse proxy load balancer cache tls termination event driven master worker process epoll server block proxy_pass upstream least_conn nginx -t nginx -T reload restart htaccess nginx vs apache litespeed install nginx ubuntu vps client_max_body_size 502' },
  { title: 'What is shared hosting and how does it work', desc: 'Shared hosting explained: accounts, resource limits, pros and cons, vs WordPress, reseller and VPS', kind: 'Guide', href: 'guide-what-is-shared-hosting.html', keys: 'what is shared hosting meaning shared web hosting how it works cpanel account resource limits cpu memory io iops entry processes nproc inodes cloudlinux lve cagefs 508 resource limit reached pros cons who should use shared vs vps wordpress reseller hosting comparison host header sni fair use unlimited bandwidth' },
  { title: 'What is SMTP and what is an SMTP server', desc: 'SMTP vs IMAP vs POP3, MX lookup, SMTP AUTH, SPF/DKIM/DMARC, port 25 on a VPS', kind: 'Guide', href: 'guide-what-is-smtp.html', keys: 'what is smtp server meaning simple mail transfer protocol rfc 5321 imap pop3 difference mua msa mta mda mx lookup relay submission 587 465 starttls implicit tls smtp auth reply codes 250 354 4xx 5xx bounce spf dkim dmarc ptr reverse dns port 25 blocked vps transactional email send mail from server wordpress smtp php mail' },
  { title: 'What is SSH (Secure Shell) and how it works', desc: 'SSH meaning, port 22, protocol layers, host keys, password vs key login and uses', kind: 'Guide', href: 'guide-what-is-ssh.html', keys: 'what is ssh what does ssh stand for ssh full form secure shell meaning ssh protocol how ssh works rfc 4251 4252 4253 4254 transport layer user authentication connection protocol channels port 22 sshd sshd_config openssh host key fingerprint known_hosts trust on first use remote host identification has changed sshfp password vs key authentication publickey ed25519 sftp scp rsync ssh tunnel port forwarding git over ssh telnet' },
  { title: 'Cloudflare error 521, 522 and 523: causes and fixes', desc: 'Web server is down, connection timed out and origin unreachable: diagnose and fix on your server', kind: 'Guide', href: 'guide-cloudflare-521-522-error.html', keys: 'cloudflare 521 522 523 524 error web server is down connection timed out origin is unreachable origin server refused cloudflare ip ranges ips-v4 ips-v6 ufw allow cloudflare iptables nftables fail2ban CF-Connecting-IP ssl tls mode flexible full strict port 80 443 nginx apache iis curl --resolve test origin directly ss -ltnp mtr traceroute a record aaaa record grey cloud dns only' },
  { title: 'Install Let\'s Encrypt SSL on Nginx with Certbot', desc: 'Certbot on Ubuntu 24.04/22.04: DNS and port 80 checks, issue, renew, fix errors', kind: 'Guide', href: 'guide-lets-encrypt-certbot-nginx.html', keys: 'certbot nginx lets encrypt ubuntu 24.04 22.04 install ssl certificate vps free ssl https snap install certbot python3-certbot-nginx certbot --nginx certonly renew dry-run systemctl list-timers http-01 dns-01 acme-challenge well-known port 80 443 ufw nginx full server_name aaaa ipv6 timeout during connect likely firewall problem connection refused invalid response 404 nxdomain caa prevents issuance rate limit too many certificates deploy hook fullchain.pem privkey.pem wildcard 90 day 64 day 45 day ari expiry email' },
  { title: 'MySQL access denied for user root', desc: 'Fix error 1045 and 1698, auth_socket, and reset the root password on Ubuntu or Windows', kind: 'Guide', href: 'guide-mysql-access-denied-for-user-root.html', keys: 'mysql mariadb access denied for user root localhost error 1045 1698 28000 using password yes no reset root password forgot root password auth_socket unix_socket sudo mysql skip-grant-tables init-file alter user flush privileges caching_sha2_password mysql_native_password anonymous user current_user no-defaults my.cnf phpmyadmin workbench remote root bind-address ssh tunnel ubuntu 24.04 22.04 windows' },
  { title: 'Fix "No space left on device" on Linux', desc: 'df -h, df -i inodes, du, journalctl vacuum, deleted open files, reserved blocks and growing the disk', kind: 'Guide', href: 'guide-no-space-left-on-device.html', keys: 'no space left on device disk full linux df -h df -i du max-depth find large files inodes full inode usage journalctl vacuum-size disk-usage journald systemmaxuse lsof +L1 deleted files still open truncate logrotate ext4 reserved blocks tune2fs docker system prune apt-get clean autoremove old kernels boot full errno 28 enospc inotify max_user_watches file watchers disk quota exceeded growpart resize2fs xfs_growfs ubuntu vps' },
  { title: 'Remote Desktop can\'t connect', desc: 'RDP fixes: port 3389 test, listener, firewall, internal error, CredSSP', kind: 'Guide', href: 'guide-rdp-cant-connect.html', keys: 'remote desktop rdp cant connect can\'t connect remote computer rdp not working port 3389 ms-wbt-server mstsc test-netconnection psping nc netcat qwinsta netstat termservice umrdpservice fdenytsconnections gpresult firewall internal error has occurred securitylayer userauthentication nla certificate machinekeys credssp encryption oracle remediation allowencryptionoracle cve-2018-0886 xfreerdp xfreerdp3 freerdp ubuntu change rdp port console windows vps windows server' },
  { title: 'SSH Permission denied (publickey)', desc: 'Diagnose with ssh -v, then fix the key, user, permissions or sshd settings', kind: 'Guide', href: 'guide-ssh-permission-denied-publickey.html', keys: 'permission denied publickey ssh key not working authorized_keys ssh -v identitiesonly identityfile chmod 600 chmod 700 strictmodes permitrootlogin allowusers sshd -T too many authentication failures no mutual signature algorithm ssh-rsa sha1 ed25519 ssh-copy-id github git@github.com windows administrators_authorized_keys icacls ubuntu 24.04 22.04 vps console' },
  { title: 'UFW firewall on Ubuntu: safe setup', desc: 'Allow SSH before ufw enable, read ufw status, delete rules, fix lockouts and Docker', kind: 'Guide', href: 'guide-ufw-firewall-ubuntu.html', keys: 'ufw ubuntu ufw allow ssh openssh ubuntu firewall setup ufw status verbose numbered ufw enable disable default deny incoming allow outgoing ufw limit brute force ufw delete rule insert ufw allow port from ip app list profile dry-run locked out console docker bypass 127.0.0.1 ipv6 v6 rules reset logging ubuntu 24.04 22.04 uncomplicated firewall test-netconnection' },
  { title: 'WordPress allowed memory size exhausted: fix the PHP memory limit', desc: 'Read the error, raise WP_MEMORY_LIMIT and memory_limit in cPanel or php.ini, find the cause', kind: 'Guide', href: 'guide-wordpress-memory-exhausted.html', keys: 'allowed memory size of bytes exhausted fatal error wordpress memory limit wp_memory_limit wp_max_memory_limit increase php memory limit cpanel multiphp ini editor php.ini memory_limit .user.ini htaccess php_value php_admin_value php-fpm ubuntu 24.04 22.04 php8.3-fpm php8.1-fpm wp-cli out of memory oom killer pm.max_children debug.log wp_debug critical error 134217728 268435456 41943040' },
  { title: 'How to secure RDP on a Windows VPS', desc: 'NLA, IP allowlist, lockout policy, port change, Event ID 4625 and updates for Remote Desktop on Windows Server', kind: 'Guide', href: 'guide-secure-rdp-windows-vps.html', keys: 'secure rdp windows server vps remote desktop security harden rdp nla network level authentication windows defender firewall allow rdp only from ip set-netfirewallrule remoteaddress change rdp port 3389 registry portnumber account lockout policy net accounts lockoutthreshold rename disable administrator event id 4625 failed logon get-winevent auditpol rd gateway vpn ssh tunnel windows update brute force windows server 2019 2022' },
  { title: 'Host WordPress on a VPS (Ubuntu 24.04)', desc: 'Install WordPress on an Ubuntu VPS with Nginx, PHP 8.3, MariaDB, HTTPS, caching and backups', kind: 'Guide', href: 'guide-wordpress-on-vps.html', keys: 'host wordpress on a vps install wordpress ubuntu vps ubuntu 24.04 lemp nginx php 8.3 fpm mariadb mysql lets encrypt certbot wp-config salts file permissions 755 644 440 www-data fastcgi cache opcache backup mariadb-dump cron apache wp-cli troubleshooting 502 404 permalinks vps vs wordpress hosting' },
  { title: 'What is cPanel?', desc: 'What it means, cPanel vs WHM, and whether you need it', kind: 'Guide', href: 'guide-what-is-cpanel.html', keys: 'cpanel whm plesk panel control file manager phpmyadmin softaculous what is cpanel cpanel meaning cpanel vs whm create subdomain' },
  { title: 'Cron job examples', desc: 'Every 5 minutes, hourly, daily; listing jobs; why one stops running', kind: 'Guide', href: 'guide-cron-jobs.html', keys: 'cron crontab job schedule task wp-cron timer every minute hour daily cron job every 5 minutes every 15 minutes hourly cron expression list cron jobs crontab -l cron job not running systemd timer' },
  { title: 'SMTP & email port numbers', desc: 'SMTP 587, 465, 25 and 2525; IMAP 993 and POP3 995', kind: 'Guide', href: 'guide-email-port-numbers.html', keys: 'port imap 993 pop3 995 smtp 587 465 25 blocked ssl tls starttls settings outlook smtp port smtp port number 2525 imap port pop3 port email port' },
  { title: 'Best DNS for India', desc: 'Measure it yourself rather than trust a list', kind: 'Guide', href: 'guide-best-dns-india.html', keys: 'dns resolver 1.1.1.1 8.8.8.8 cloudflare google quad9 fastest nameserver lookup latency' },
  { title: '.com vs .in', desc: 'Which domain an Indian business should buy', kind: 'Guide', href: 'guide-com-vs-in-domain.html', keys: 'com in co.in extension tld compare which domain geotarget renewal trap' },

  // --- policies ---
  { title: 'Terms of service', desc: 'Ordering, billing, suspension and jurisdiction', kind: 'Legal', href: 'terms.html', keys: 'terms tos agreement legal contract jurisdiction gst fair use' },
  { title: 'Privacy policy', desc: 'What we collect and your DPDP Act rights', kind: 'Legal', href: 'privacy.html', keys: 'privacy data dpdp gdpr personal information rights erase consent' },
  { title: 'Refund & cancellation policy', desc: '7-day money-back guarantee and what is excluded', kind: 'Legal', href: 'refund.html', keys: 'refund money back cancel guarantee return chargeback pro rata' },
  { title: 'Acceptable use policy', desc: 'What may and may not run on our servers', kind: 'Legal', href: 'aup.html', keys: 'aup acceptable use abuse spam malware mining torrent prohibited' },
  { title: 'Service level agreement', desc: '99.9% uptime and the credit schedule', kind: 'Legal', href: 'sla.html', keys: 'sla uptime availability credit downtime guarantee maintenance' },
  { title: 'Cookie policy', desc: 'Every cookie we set, by name and lifetime', kind: 'Legal', href: 'cookies.html', keys: 'cookies tracking analytics consent localstorage' },
  { title: 'DMCA & abuse policy', desc: 'Copyright takedown notices and counter-notices', kind: 'Legal', href: 'dmca.html', keys: 'dmca copyright takedown infringement counter notice report abuse' },
  { title: 'Disclaimer', desc: 'The limits of what this website promises', kind: 'Legal', href: 'disclaimer.html', keys: 'disclaimer liability accuracy benchmark pricing error' },

  // --- docs sections ---
  { title: 'Quickstart', desc: 'Create your first server in about two minutes', kind: 'Docs', href: 'docs.html#quickstart', keys: 'getting started install setup first begin ubuntu debian image os ssh key' },
  { title: 'Servers', desc: 'How 30-day billing, renewals and suspension work', kind: 'Docs', href: 'docs.html#servers', keys: 'vm instance billing 30-day renew auto-renew refund destroy suspend wallet' },
  { title: 'CLI reference', desc: 'Every command, flag and exit code', kind: 'Docs', href: 'docs.html#cli', keys: 'command line terminal flags create resize destroy' },
  { title: 'REST API', desc: 'Authentication, endpoints and rate limits', kind: 'Docs', href: 'docs.html#api', keys: 'rest http endpoint token auth bearer curl json metrics' },
  { title: 'Snapshots & backups', desc: 'Manual snapshots and scheduled backups', kind: 'Docs', href: 'docs.html#backups', keys: 'snapshot backup restore recover image retention' },
  { title: 'Networking & firewall', desc: 'Public and private IPs, rules, reverse DNS', kind: 'Docs', href: 'docs.html#networking', keys: 'ip firewall port smtp rdns ptr dns private network' },
  { title: 'Resizing & limits', desc: 'Changing plan, growing disks, and the ceilings', kind: 'Docs', href: 'docs.html#limits', keys: 'resize upgrade downgrade scale disk grow quota limit' },

  // --- pricing sections ---
  { title: 'Plan comparison', desc: 'Side-by-side table of what each plan includes', kind: 'Pricing', href: 'pricing.html#compare', keys: 'table compare difference features included' },
  { title: 'Add-ons', desc: 'Extra storage, transfer, IPs and managed support', kind: 'Pricing', href: 'pricing.html#addons', keys: 'extras storage bandwidth transfer ip support managed' },
  { title: 'Billing FAQ', desc: 'Renewals, upgrades, refunds, invoices and GST', kind: 'Pricing', href: 'pricing.html#faq', keys: 'faq questions refund invoice gst tax cancel trial renew' },
];

function score(entry, q) {
  const title = entry.title.toLowerCase();
  const desc = entry.desc.toLowerCase();
  const keys = (entry.keys || '').toLowerCase();

  if (title === q) return 100;
  if (title.startsWith(q)) return 80;
  if (title.includes(q)) return 60;
  if (keys.split(/\s+/).some((k) => k.startsWith(q))) return 45;
  if (desc.includes(q)) return 30;
  if (keys.includes(q)) return 20;
  return 0;
}

function search(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return INDEX
    .map((entry) => ({ entry, s: score(entry, q) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.entry.title.localeCompare(b.entry.title))
    .slice(0, 7)
    .map((r) => r.entry);
}

// 'index.html#platform' is the same page when we're on index.html or '/'.
function samePage(href) {
  const [file] = href.split('#');
  const here = window.location.pathname.split('/').pop() || 'index.html';
  return file === here;
}

function go(href) {
  if (href.includes('#') && samePage(href)) {
    const id = href.slice(href.indexOf('#') + 1);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', `#${id}`);
      return;
    }
  }
  window.location.href = href;
}

export function initSearch(root) {
  if (!root) return;

  const input = root.querySelector('input');
  const list = root.querySelector('.search-results');
  if (!input || !list) return;

  let results = [];
  let active = -1;

  const close = () => {
    list.hidden = true;
    root.dataset.open = 'false';
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };

  const render = () => {
    list.replaceChildren();

    if (!input.value.trim()) { close(); return; }

    root.dataset.open = 'true';
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');

    if (!results.length) {
      const li = document.createElement('li');
      li.className = 'search-empty';
      li.textContent = `Nothing matches “${input.value.trim()}”.`;
      list.appendChild(li);
      return;
    }

    results.forEach((entry, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'presentation');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(i === active));
      btn.id = `search-opt-${i}`;

      const main = document.createElement('span');
      const title = document.createElement('span');
      title.className = 'r-title';
      title.textContent = entry.title;
      const desc = document.createElement('span');
      desc.className = 'r-desc';
      desc.textContent = entry.desc;
      main.append(title, desc);

      const kind = document.createElement('span');
      kind.className = 'r-kind';
      kind.textContent = entry.kind;

      btn.append(main, kind);
      btn.addEventListener('click', () => { go(entry.href); close(); });
      li.appendChild(btn);
      list.appendChild(li);
    });
  };

  const move = (delta) => {
    if (!results.length) return;
    active = (active + delta + results.length) % results.length;
    list.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', `search-opt-${active}`);
    list.querySelectorAll('button')[active]?.scrollIntoView({ block: 'nearest' });
  };

  input.addEventListener('input', () => {
    results = search(input.value);
    active = results.length ? 0 : -1;
    render();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') {
      if (active >= 0 && results[active]) { e.preventDefault(); go(results[active].href); close(); }
    } else if (e.key === 'Escape') { input.value = ''; close(); input.blur(); }
  });

  // pointerdown as well as click: on phones a tap on plain page content
  // does not fire a click that reaches the document.
  // and drop focus too: iOS Safari keeps an input focused (keyboard up, phone
  // search box still showing) when the tap lands on plain content.
  const outside = (e) => {
    if (root.contains(e.target)) return;
    close();
    if (document.activeElement === input) input.blur();
  };
  document.addEventListener('click', outside);
  document.addEventListener('pointerdown', outside);

  // "/" or Cmd/Ctrl-K from anywhere on the page.
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });

  close();
}
