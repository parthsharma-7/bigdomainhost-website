// Page wiring. Everything here is progressive enhancement — each page renders
// and reads correctly with JavaScript off.

import { initThemeToggle } from './theme.js?v=02a78f40';

/* ---- theme + search ---------------------------------------------------- */

initThemeToggle();

// The search index is only fetched when someone reaches for it: the first
// focus or press on the field, or "/" or Cmd/Ctrl-K from anywhere.
const searchRoot = document.querySelector('[data-search]');
const searchInput = searchRoot?.querySelector('input');
if (searchRoot && searchInput) {
  let searchLoad = null;
  const loadSearch = () => {
    if (!searchLoad) {
      document.removeEventListener('keydown', onSearchKey);
      searchLoad = import('./search.js?v=aeb59699').then(({ initSearch }) => {
        initSearch(searchRoot);
        // Typed before the module arrived: show the results now.
        if (searchInput.value.trim()) searchInput.dispatchEvent(new Event('input'));
      });
    }
    return searchLoad;
  };
  function onSearchKey(e) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      // Focus at once so nothing typed while the module loads is lost.
      searchInput.focus();
      searchInput.select();
      loadSearch();
    }
  }
  document.addEventListener('keydown', onSearchKey);
  searchInput.addEventListener('focus', loadSearch, { once: true });
  searchRoot.addEventListener('pointerdown', loadSearch, { once: true });
}

/* ---- mobile nav -------------------------------------------------------- */

const nav = document.querySelector('.nav');
document.querySelector('.menu')?.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  document.querySelector('.menu').setAttribute('aria-expanded', String(open));
});
nav?.querySelectorAll('.nav-links a').forEach((a) => {
  a.addEventListener('click', () => nav.classList.remove('is-open'));
});

/* ---- nav dropdowns ----------------------------------------------------- */

// Disclosure buttons, not ARIA menus: each opens a panel of ordinary links.
// Hover opens them on a desktop (CSS); a click, Enter or Space opens them
// everywhere, Escape or a click elsewhere closes them, and only one is open.
document.documentElement.classList.add('js');
const dropdowns = [...document.querySelectorAll('.nav-dd')];
const setOpen = (dd, open) => {
  dd.classList.toggle('is-open', open);
  dd.querySelector('.nav-dd__btn').setAttribute('aria-expanded', String(open));
};
dropdowns.forEach((dd) => {
  const btn = dd.querySelector('.nav-dd__btn');
  btn.addEventListener('click', () => {
    const open = !dd.classList.contains('is-open');
    dropdowns.forEach((other) => { if (other !== dd) setOpen(other, false); });
    setOpen(dd, open);
  });
  dd.addEventListener('mouseenter', () => {
    dropdowns.forEach((other) => { if (other !== dd && other.classList.contains('is-open')) setOpen(other, false); });
  });
  // Tabbing past the last link closes it. A null relatedTarget is a mouse or
  // touch press (Safari does not focus links on click), which the document
  // click handler below deals with; closing here would hide the link mid-tap.
  dd.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !dd.contains(e.relatedTarget)) setOpen(dd, false);
  });
});
const closeAll = () => dropdowns.forEach((dd) => setOpen(dd, false));
// A click outside, or on a link inside a panel: a same-page link (#plans)
// would otherwise leave the panel covering what it just scrolled to.
document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-dd') || e.target.closest('.nav-dd__panel a')) closeAll();
});
document.addEventListener('keydown', (e) => {
  const open = dropdowns.find((dd) => dd.classList.contains('is-open'));
  if (e.key !== 'Escape' || !open) return;
  closeAll();
  if (open.contains(document.activeElement)) open.querySelector('.nav-dd__btn').focus();
});
// Back/Forward restores the page from the cache with the panel still open.
window.addEventListener('pageshow', (e) => { if (e.persisted) closeAll(); });

/* ---- reveal on scroll -------------------------------------------------- */

const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('visible'));
}

/* ---- globes ------------------------------------------------------------ */

// globe.js and its dot lattice load only on pages that draw a globe.
const heroCanvas = document.getElementById('hero-globe');
const mapCanvas = document.getElementById('network-map');
if (heroCanvas || mapCanvas) {
  import('./globe.js?v=b2212abc').then(({ createGlobe }) => {
    // Hero: spins forever.
    if (heroCanvas) createGlobe(heroCanvas, { mode: 'globe' });

    // Network: a globe that unwraps into the flat map when it scrolls into view.
    if (mapCanvas) {
      const globe = createGlobe(mapCanvas, { mode: 'morph', tilt: -0.18, spin: 0.0012 });
      let mapRevealTimer;
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(
          ([entry]) => {
            clearTimeout(mapRevealTimer);
            if (entry.isIntersecting) {
              mapRevealTimer = setTimeout(() => globe.setFlat(true), 420);
            } else {
              globe.setFlat(false);
            }
          },
          { rootMargin: '-15% 0px -20% 0px', threshold: 0.2 },
        ).observe(mapCanvas.closest('.map-frame') || mapCanvas);
      } else {
        globe.setFlat(true);
      }
    }
  });
}

/* ---- animated metric counters ------------------------------------------ */

const counters = document.querySelectorAll('[data-count]');
if (counters.length && 'IntersectionObserver' in window) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);

      const target = parseFloat(entry.target.dataset.count);
      const decimals = (String(target).split('.')[1] || '').length;
      if (reduced) { entry.target.textContent = target.toFixed(decimals); return; }

      const start = performance.now();
      const tick = (now) => {
        const p = Math.min((now - start) / 1100, 1);
        const eased = 1 - (1 - p) ** 3;
        entry.target.textContent = (target * eased).toFixed(decimals);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.5 });
  counters.forEach((el) => io.observe(el));
} else {
  counters.forEach((el) => { el.textContent = el.dataset.count; });
}

/* ---- monthly / yearly pricing ------------------------------------------ */

const billingButtons = document.querySelectorAll('.billing button');
if (billingButtons.length) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  billingButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      billingButtons.forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      const period = btn.dataset.period;
      document.querySelectorAll('[data-monthly]').forEach((el) => {
        const next = period === 'yearly' ? el.dataset.yearly : el.dataset.monthly;
        if (next === undefined) return;
        if (!reduced) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 260 });
        el.textContent = next;
      });
      document.querySelectorAll('[data-period-label]').forEach((el) => {
        el.textContent = period === 'yearly' ? '/mo, billed yearly' : '/mo';
      });
      applyCurrency();
    });
  });
}

/* ---- hosting plan billing periods -------------------------------------- */
// Cards, tables and text quote the 3-year price first; without a term, sign-up would open on 1 year.
document.querySelectorAll('a[href*="cloud.bigdomainhost.com/hosting/order?"]').forEach((link) => {
  const u = new URL(link.href);
  if (u.searchParams.has('cycle')) return;
  const active = link.closest('.hplan')?.querySelector('button.active[data-hp-months]');
  u.searchParams.set('cycle', active ? active.dataset.hpMonths : '36');
  link.href = u.href;
});
document.querySelectorAll('.hplan').forEach((card) => {
  const group = card.querySelector('.hplan__periods');
  if (!group) return;
  const buttons = group.querySelectorAll('button[data-hp-months]');
  if (buttons.length < 2) return;
  group.hidden = false;
  const set = (key, val) => { const el = card.querySelector(`[data-hp="${key}"]`); if (el && val !== undefined) el.textContent = val; };
  buttons.forEach((btn) => btn.addEventListener('click', () => {
    buttons.forEach((b) => { const on = b === btn; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    const d = btn.dataset;
    set('mo-inr', d.hpMoInr); set('mo-usd', d.hpMoUsd); set('total-inr', d.hpTotalInr); set('total-usd', d.hpTotalUsd); set('cycle', d.hpCycle);
    // Send the chosen term with the order link, so sign-up shows the same price as the card.
    const cta = card.querySelector('a.plan__cta[href*="hosting/order?"]');
    if (cta) { const u = new URL(cta.href); u.searchParams.set('cycle', d.hpMonths); cta.href = u.href; }
    applyCurrency();
  }));
});

/* ---- plan tables on phones: one card per plan, price and order button in view ---- */
document.querySelectorAll('table.price-table').forEach((table) => {
  if (table.id === 'vc-plans' || !table.querySelector('td.plan-cta')) return;
  const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
  const rows = [...table.querySelectorAll('tbody tr')];
  if (!heads.length || rows.some((r) => r.children.length !== heads.length)) return;
  rows.forEach((r) => [...r.children].forEach((c, i) => {
    if (c.tagName === 'TD' && !c.classList.contains('plan-cta')) c.dataset.label = heads[i];
  }));
  table.classList.add('price-table--cards');
});

/* ---- terminal copy ----------------------------------------------------- */

document.querySelectorAll('[data-copy]').forEach((el) => el.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const text = btn.dataset.copy || '';
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'copied ✓';
  } catch {
    btn.textContent = 'copy failed';
  }
  setTimeout(() => { btn.textContent = 'copy'; }, 1400);
}));

/* ---- docs: highlight the section you're reading ------------------------ */

const docLinks = document.querySelectorAll('.docs-side a[href^="#"]');
if (docLinks.length && 'IntersectionObserver' in window) {
  const map = new Map();
  docLinks.forEach((a) => {
    const el = document.getElementById(a.getAttribute('href').slice(1));
    if (el) map.set(el, a);
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      docLinks.forEach((a) => a.classList.remove('is-active'));
      map.get(entry.target)?.classList.add('is-active');
    });
  }, { rootMargin: '-90px 0px -70% 0px' });

  map.forEach((_, el) => io.observe(el));
}

/* ---- year stamp -------------------------------------------------------- */

document.querySelectorAll('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

/* ---- currency switch ---------------------------------------------------- */

// Rupee and dollar prices are both in the HTML and CSS shows one of them; the
// head script picks the starting currency (saved choice, else time zone).
// Euros are not in the HTML. In euro mode every dollar copy is rewritten in
// place, from the rupee price beside it where there is one, and put back when
// the visitor switches away. Only text nodes change, never attributes.
const EUR_RATE = 102; // rupees per euro (ECB 20 Nov 2026: 101.85)
const USD_RATE = 88;  // rupees per dollar; must match USD_RATE in cloud-pricing/render.php
const CURRENCIES = ['inr', 'usd', 'eur'];
const NUM = /\d[\d,]*(?:\.\d+)?/g;
const eurSaved = new WeakMap(); // element -> { usd: original HTML, eur: HTML we wrote }

const onlyNumber = (text) => {
  const m = text.match(NUM);
  return m && m.length === 1 ? parseFloat(m[0].replace(/,/g, '')) : null;
};

function toEuro(el) {
  const prev = el.previousElementSibling;
  const inr = prev && prev.getAttribute('data-cur') === 'inr' ? onlyNumber(prev.textContent) : null;
  const single = (el.textContent.match(NUM) || []).length === 1;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    n.data = n.data
      .replace(/ \(US$/, ' (')
      .replace(/\$/g, '€')
      .replace(NUM, (m) => (single && inr !== null ? inr / EUR_RATE : parseFloat(m.replace(/,/g, '')) * USD_RATE / EUR_RATE).toFixed(2));
  }
}

function applyCurrency() {
  const eur = document.documentElement.getAttribute('data-currency') === 'eur';
  document.querySelectorAll('[data-cur="usd"]').forEach((el) => {
    let saved = eurSaved.get(el);
    // Replaced since we wrote it (a billing-period switch): it holds dollars again.
    if (saved && el.innerHTML !== saved.eur) { eurSaved.delete(el); saved = null; }
    if (eur && !saved) {
      const usd = el.innerHTML;
      toEuro(el);
      eurSaved.set(el, { usd, eur: el.innerHTML });
    } else if (!eur && saved) {
      el.innerHTML = saved.usd;
      eurSaved.delete(el);
    }
  });
  // The button shows a bare symbol; give screen readers the state and the next step.
  const now = currentCurrency();
  const next = CURRENCIES[(CURRENCIES.indexOf(now) + 1) % CURRENCIES.length];
  document.querySelectorAll('[data-currency-toggle]').forEach((btn) => {
    btn.setAttribute('aria-label', `Prices in ${CURRENCY_NAMES[now]}. Switch to ${CURRENCY_NAMES[next]}`);
  });
  document.documentElement.setAttribute('data-cur-ready', '');
}

const CURRENCY_NAMES = { inr: 'rupees', usd: 'dollars', eur: 'euros' };
const currentCurrency = () => {
  const c = document.documentElement.getAttribute('data-currency');
  return CURRENCIES.includes(c) ? c : 'inr';
};
const setCurrency = (c) => {
  if (c === 'inr') document.documentElement.removeAttribute('data-currency');
  else document.documentElement.setAttribute('data-currency', c);
  applyCurrency();
};

document.querySelectorAll('[data-currency-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = CURRENCIES[(CURRENCIES.indexOf(currentCurrency()) + 1) % CURRENCIES.length];
    try { localStorage.setItem('currency', next); } catch {}
    setCurrency(next);
  });
});

// A choice made in another tab, or on a later page before coming Back to this
// one (back/forward cache), applies here too.
const syncSaved = () => {
  let c = null;
  try { c = localStorage.getItem('currency'); } catch {}
  if (CURRENCIES.includes(c) && c !== currentCurrency()) setCurrency(c);
};
window.addEventListener('storage', (e) => { if (e.key === 'currency') syncSaved(); });
window.addEventListener('pageshow', (e) => { if (e.persisted) syncSaved(); });

applyCurrency();

/* ---- enquiry form ------------------------------------------------------- */

// Only on the pages that carry a form, which is three of fifty-six.
if (document.querySelector('.enq__form')) import('./enquiry.js?v=b3d4347a');

/* ---- floating contact buttons ------------------------------------------- */

// WhatsApp links open with a first line already written: what the visitor was reading and
// which page it was, so the chat starts with the question instead of "hi". Plain links
// still work without this script.
(function waPrefill() {
  const links = document.querySelectorAll('a[href*="api.whatsapp.com/send?phone="], a[href*="wa.me/"]');
  if (!links.length) return;
  const h1 = document.querySelector('h1');
  const topic = h1 ? h1.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '';
  const page = location.hostname.replace(/^www\./, '') + location.pathname;
  const text = 'Hi Bigdomainhost, I need help with: ' + (topic || 'a server') + ' (' + page + '). ';
  links.forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (/[?&]text=/.test(href)) return;
    a.setAttribute('href', href + (href.includes('?') ? '&' : '?') + 'text=' + encodeURIComponent(text));
  });
})();

// On phones the call, WhatsApp and email buttons fold into one button (the CSS
// only collapses them below 680px). A tap opens them; a tap anywhere else, a
// tap on one of them, or Escape folds them back.
const floatbar = document.querySelector('.floatbar');
if (floatbar) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'floatbar__toggle';
  toggle.innerHTML =
    '<svg class="i-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.9-.9L3 20.5l1.5-4.6A8.4 8.4 0 0 1 3 11.5 8.6 8.6 0 0 1 12 3a8.6 8.6 0 0 1 9 8.5z"/><path d="M8 10.5h8M8 14h5"/></svg>' +
    '<svg class="i-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const set = (open) => {
    floatbar.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close contact options' : 'Contact support: call, WhatsApp or email');
  };
  set(false);
  // First in the DOM so Tab moves from the button into the options it opens;
  // CSS keeps it at the bottom of the stack.
  floatbar.prepend(toggle);
  floatbar.classList.add('is-collapsible');
  toggle.addEventListener('click', () => set(!floatbar.classList.contains('is-open')));
  document.addEventListener('pointerdown', (e) => { if (!floatbar.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !floatbar.classList.contains('is-open')) return;
    if (floatbar.contains(document.activeElement)) toggle.focus();
    set(false);
  });
  floatbar.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => set(false)));
}

/* ---- analytics consent --------------------------------------------------- */

// Google Tag Manager is only downloaded once the visitor accepts (the <head>
// snippet defines window.bdhLoadGTM), so no analytics script or cookie loads
// before then (cookies.html, section 3). Do Not
// Track and Global Privacy Control count as a rejection and the banner is not
// shown. The choice is kept in localStorage under bdh_consent.
(() => {
  const KEY = 'bdh_consent';
  const optedOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch {}
  const apply = (granted) => {
    if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' });
    if (granted && typeof window.bdhLoadGTM === 'function') window.bdhLoadGTM();
  };
  const remember = (v) => { try { localStorage.setItem(KEY, v); } catch {} };

  if (optedOut || stored === 'granted' || stored === 'denied') return;

  const bar = document.createElement('div');
  bar.className = 'consent';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Cookie consent');
  bar.innerHTML =
    '<p class="consent__text">We use analytics cookies to see which pages help, in aggregate. ' +
    'They are only set if you accept. <a href="/cookies.html">Cookie policy</a></p>' +
    '<div class="consent__actions">' +
    '<button type="button" class="btn btn--sm consent__reject">Reject</button>' +
    '<button type="button" class="btn btn--solid btn--sm consent__accept">Accept</button>' +
    '</div>';
  const close = (granted) => {
    remember(granted ? 'granted' : 'denied');
    apply(granted);
    bar.remove();
  };
  bar.querySelector('.consent__accept').addEventListener('click', () => close(true));
  bar.querySelector('.consent__reject').addEventListener('click', () => close(false));
  document.body.append(bar);
})();

// First-party visit statistics (/v.php). No cookies, no localStorage, no IP
// stored: the server counts unique visitors with a hash that changes every day.
// Skipped when the browser sends Do Not Track or Global Privacy Control.
// Records page views, time on page, and clicks on order, WhatsApp, call, email
// and enquiry links. See privacy.html, "Visit statistics".
(() => {
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  if (navigator.webdriver || !/^https?:$/.test(location.protocol) || !/(^|\.)bigdomainhost\.(com|in)$/.test(location.hostname)) return;
  const ENDPOINT = 'https://api.bigdomainhost.com/v.php';
  const send = (data) => {
    const body = JSON.stringify(data);
    if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }))) return;
    try { fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }); } catch {}
  };
  const qs = new URLSearchParams(location.search);
  let enqPlan = qs.get('plan');
  if (!enqPlan && location.hash.startsWith('#plan=')) { try { enqPlan = decodeURIComponent(location.hash.slice(6)); } catch {} }
  const path = location.pathname + (location.pathname.endsWith('enquiry.html') && enqPlan ? '?plan=' + enqPlan : '');
  let internal = false;
  try { internal = !!document.referrer && new URL(document.referrer).hostname.replace(/^www\./, '') === location.hostname.replace(/^www\./, ''); } catch {}
  send({
    t: 'pageview', p: path, ti: document.title.slice(0, 160),
    r: internal ? '' : document.referrer, in: internal ? 1 : 0,
    us: qs.get('utm_source') || '', um: qs.get('utm_medium') || '', uc: qs.get('utm_campaign') || '',
    w: window.screen ? screen.width : 0, l: (navigator.language || '').slice(0, 12)
  });

  // Time on page: only time the tab was visible counts.
  let shown = document.visibilityState === 'visible' ? performance.now() : null, total = 0, sent = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (shown !== null) { total += performance.now() - shown; shown = null; }
      if (!sent && total > 1000) { sent = true; send({ t: 'leave', p: path, s: Math.round(total / 1000) }); }
    } else {
      shown = performance.now();
    }
  });

  // Clicks that matter for sales.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    let kind = null;
    if (/^tel:/i.test(href)) kind = 'call';
    else if (/^mailto:/i.test(href)) kind = 'email';
    else if (/wa\.me|whatsapp\.com/i.test(href)) kind = 'whatsapp';
    else if (/cloud\.bigdomainhost\.com\/(servers\/deploy|hosting\/order)/i.test(href)) kind = 'order';
    else if (/cloud\.bigdomainhost\.com\/register/i.test(href)) kind = 'register';
    else if (/cloud\.bigdomainhost\.com\/login/i.test(href)) kind = 'login';
    else if (/enquiry\.html/i.test(href)) kind = 'enquiry';
    else if (/^https?:\/\//i.test(href) && !href.includes(location.hostname)) kind = 'outbound';
    if (kind) send({ t: 'click', p: path, k: kind, ku: a.href.slice(0, 300) });
  }, { capture: true, passive: true });
})();
