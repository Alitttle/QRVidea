(function () {
  'use strict';

  const routeByPath = {
    '/trial': 'trial',
    '/plans': 'plans',
    '/cases': 'cases'
  };
  const route = routeByPath[window.location.pathname] || 'trial';
  const backend = window.QRVEOBackend;
  const frame = document.querySelector('#solution-page-frame');

  document.querySelectorAll('[data-solution-route]').forEach((link) => {
    if (link.getAttribute('data-solution-route') === route) {
      link.setAttribute('aria-current', 'page');
    }
  });

  const labels = {
    trial: 'Prueba de QRVidea',
    plans: '套餐与额度',
    cases: '行业案例'
  };
  let renderedLanguage = '';
  const renderFrame = (language) => {
    if (!frame) return;
    const locale = language || window.I18n?.locale || 'es-MX';
    if (locale === renderedLanguage) return;
    renderedLanguage = locale;
    frame.title = labels[route];
    const params = new URLSearchParams({
      embed: 'site-a',
      lang: locale
    });
    const frameUrl = backend?.adminUrl() || new URL('/app/', window.location.origin);
    frameUrl.search = params.toString();
    frameUrl.hash = `/solutions/${route}`;
    frame.src = frameUrl.toString();
  };
  renderFrame();
  if (window.I18n?.subscribe) {
    window.I18n.subscribe((language) => {
      renderFrame(language);
      document.documentElement.lang = language;
    });
  }
})();
