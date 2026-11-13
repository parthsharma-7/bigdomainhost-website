// Theme switching.
//
// Three states: 'light', 'dark', and unset (follow the OS). The <html> element
// carries data-theme for the first two; unset means no attribute, so the
// prefers-color-scheme rules in app.css take over.
//
// A small inline snippet in each page's <head> applies the stored choice before
// first paint — this module only handles the toggle afterwards.

const KEY = 'theme';

export function currentTheme() {
  const stored = document.documentElement.getAttribute('data-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setTheme(theme) {
  if (theme === 'system') {
    document.documentElement.removeAttribute('data-theme');
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
  } else {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(KEY, theme); } catch { /* private mode */ }
  }
  // Canvas work reads its colours from CSS, so it needs a nudge.
  window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: currentTheme() } }));
}

export function initThemeToggle() {
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
      btn.setAttribute('aria-label', `Switch to ${currentTheme() === 'dark' ? 'light' : 'dark'} theme`);
    });
  });
}
