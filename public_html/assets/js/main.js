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
      searchLoad = import('./search.js?v=cb274e04').then(({ initSearch }) => {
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
    });
  });
}

/* ---- hosting plan billing periods -------------------------------------- */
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
  }));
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

// Both prices are already in the DOM; CSS decides which one shows. All this
// does is flip the attribute the CSS keys off, and remember the choice.
document.querySelectorAll('[data-currency-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-currency') === 'usd' ? 'inr' : 'usd';
    if (next === 'usd') document.documentElement.setAttribute('data-currency', 'usd');
    else document.documentElement.removeAttribute('data-currency');
    try { localStorage.setItem('currency', next); } catch {}
  });
});

/* ---- enquiry form ------------------------------------------------------- */

// Only on the pages that carry a form, which is three of fifty-six.
if (document.querySelector('.enq__form')) import('./enquiry.js?v=46759081');
