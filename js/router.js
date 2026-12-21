import { EVENT_CONFIG } from './config.js';

/**
 * Verifica se a URL atual solicita o Painel dos Papais (#papais, ?papais=true, ?admin=true ou #mamae).
 * @returns {boolean}
 */
export function isAdminMode() {
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  return (
    params.get('papais') === 'true' ||
    params.get('admin') === 'true' ||
    hash === '#papais' ||
    hash === '#mamae'
  );
}

/**
 * Inicializa o roteador entre a Visão do Convidado e o Painel dos Papais.
 * @param {object} options
 * @param {() => void} [options.onEnterAdmin] - Callback executado ao entrar no Painel dos Papais.
 * @returns {{ applyRoute: () => void, goToGuestView: () => void }}
 */
export function initRouter({ onEnterAdmin } = {}) {
  const viewGuest = document.getElementById('view-guest');
  const viewAdmin = document.getElementById('view-admin');
  const badge = document.getElementById('header-badge');
  const subtitle = document.getElementById('header-subtitle');
  const heroCtaWrap = document.getElementById('hero-cta-wrap');
  const goGuestBtn = document.getElementById('go-guest-btn');

  function applyRoute() {
    const admin = isAdminMode();

    if (admin) {
      viewGuest?.classList.add('hidden');
      viewAdmin?.classList.remove('hidden');
      heroCtaWrap?.classList.add('hidden');
      if (badge) badge.textContent = '👑 ÁREA DOS PAPAIS';
      if (subtitle) subtitle.textContent = 'Acompanhe confirmações, fraldas e recados';
      onEnterAdmin?.();
    } else {
      viewGuest?.classList.remove('hidden');
      viewAdmin?.classList.add('hidden');
      heroCtaWrap?.classList.remove('hidden');
      if (badge) badge.textContent = '★ MISSÃO ESPECIAL ★';
      if (subtitle) subtitle.textContent = EVENT_CONFIG.subtitle;
    }
  }

  function goToGuestView() {
    const cleanUrl = window.location.pathname;
    window.history.pushState({}, '', cleanUrl);
    applyRoute();
  }

  goGuestBtn?.addEventListener('click', goToGuestView);
  window.addEventListener('hashchange', applyRoute);
  window.addEventListener('popstate', applyRoute);

  applyRoute();

  return { applyRoute, goToGuestView };
}
