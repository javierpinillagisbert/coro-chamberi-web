(() => {
  'use strict';
  const CONTAINER = 'GTM-P6FNH7VG';
  const GA = 'G-LWWYQR196G';
  const KEY = 'coro:consentimiento-analitica:v1';
  const AGE = 180 * 24 * 60 * 60;
  const denied = {
    analytics_storage: 'denied', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied'
  };
  const banner = document.querySelector('[data-cookie-banner]');
  if (!banner || window.coroConsentimientoIniciado) return;
  window.coroConsentimientoIniciado = true;
  const heading = banner.querySelector('h2');
  const current = banner.querySelector('[data-cookie-current]');
  const choices = document.querySelectorAll('[data-cookie-manage]');
  let started = false, opener = null, expiryTimer;
  window.dataLayer = window.dataLayer || [];
  const gtag = window.gtag = function () { window.dataLayer.push(arguments); };
  gtag('consent', 'default', denied);
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'allow_google_signals', false);
  gtag('set', 'allow_ad_personalization_signals', false);
  gtag('set', 'cookie_expires', AGE);
  gtag('set', 'cookie_update', false);
  gtag('set', 'page_location', location.origin + location.pathname);
  window.dataLayer.push({
    'gtm.blocklist': ['customScripts', 'customPixels', 'nonGoogleScripts', 'nonGooglePixels', 'sandboxedScripts']
  });

  function eraseAnalyticsCookies() {
    try {
      const analytics = document.cookie.split(';').map(s => s.trim().split('=')[0])
        .filter(name => /^_ga(?:_[\w-]+)?$/.test(name));
      for (const name of analytics) {
        const expired = name + '=; Path=/; Max-Age=0';
        document.cookie = expired;
        document.cookie = expired + '; Domain=' + location.hostname;
        if (/(^|\.)corochamberimaristas\.com$/.test(location.hostname)) {
          document.cookie = expired + '; Domain=corochamberimaristas.com';
        }
      }
    } catch { /* Algunos navegadores pueden bloquear el acceso a cookies. */ }
  }

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY));
      if (value && typeof value.accepted === 'boolean' &&
          Number.isFinite(value.until) && value.until > Date.now() &&
          value.until <= Date.now() + AGE * 1000) return value;
    } catch { /* Sin almacenamiento, volver a preguntar en la siguiente visita. */ }
    return null;
  }

  function startAnalytics(until) {
    if (started || document.querySelector('[data-coro-google-tag]')) return;
    if (until <= Date.now()) return;
    started = true;
    window['ga-disable-' + GA] = false;
    gtag('consent', 'update', { ...denied, analytics_storage: 'granted' });
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const loader = document.createElement('script');
    loader.async = true;
    loader.dataset.coroGoogleTag = CONTAINER;
    loader.src = 'https://www.googletagmanager.com/gtm.js?id=' + CONTAINER;
    document.head.append(loader);
    watchExpiry(until);
  }

  function watchExpiry(until) {
    clearTimeout(expiryTimer);
    const ms = until - Date.now();
    if (ms <= 0) { stopAnalytics(); return; }
    expiryTimer = setTimeout(() => watchExpiry(until), Math.min(ms, 2147483647));
  }

  function stopAnalytics() {
    window['ga-disable-' + GA] = true;
    eraseAnalyticsCookies();
    // Una etiqueta ya ejecutada no se puede descargar; volver sin el contenedor.
    if (started) location.reload();
  }

  // Deja espacio para que el aviso fijo no tape el final de la página.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      const root = document.documentElement;
      if (banner.hidden) {
        root.style.removeProperty('--cookie-banner-clearance');
      } else {
        const bottom = parseFloat(getComputedStyle(banner).bottom) || 0;
        const clearance = Math.ceil(banner.getBoundingClientRect().height + bottom * 2);
        root.style.setProperty('--cookie-banner-clearance', clearance + 'px');
      }
    }).observe(banner);
  }

  function open(source) {
    opener = source || null;
    const value = read();
    current.textContent = value ? (value.accepted ? 'Las cookies de analítica están activadas.' :
      'Las cookies de analítica están desactivadas.') : '';
    banner.hidden = false;
    if (source) heading.focus();
  }

  function choose(accepted) {
    const until = Date.now() + AGE * 1000;
    try { localStorage.setItem(KEY, JSON.stringify({ accepted, until })); } catch {}
    banner.hidden = true;
    if (opener) {
      opener.focus({ preventScroll: true });
    } else {
      const main = document.querySelector('main');
      if (main) {
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        main.focus({ preventScroll: true });
      }
    }
    opener = null;
    if (accepted) startAnalytics(until);
    else stopAnalytics();
  }

  for (const button of choices) {
    button.hidden = false;
    button.addEventListener('click', () => open(button));
  }
  banner.querySelector('[data-cookie-accept]').addEventListener('click', () => choose(true));
  banner.querySelector('[data-cookie-reject]').addEventListener('click', () => choose(false));
  const saved = read();
  if (saved && saved.accepted) startAnalytics(saved.until);
  else {
    stopAnalytics();
    if (!saved) open(null);
  }
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return;
    const change = read();
    if (!change || !change.accepted) {
      stopAnalytics();
      banner.hidden = Boolean(change);
    } else {
      banner.hidden = true;
      startAnalytics(change.until);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (started && !document.hidden) {
      const choice = read();
      if (choice && !choice.accepted) stopAnalytics();
    }
  });
})();
