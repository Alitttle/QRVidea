(function () {
  'use strict';

  if (!/^\/cases\/?$/.test(window.location.pathname)) return;

  const backend = window.QRVEOBackend;
  const frame = document.querySelector('#solution-page-frame');
  const labels = { 'zh-CN': '行业案例', en: 'Industry cases', 'es-MX': 'Casos por sector' };
  document.querySelectorAll('[data-solution-route="cases"]').forEach((link) => {
    link.setAttribute('aria-current', 'page');
  });

  let renderedLanguage = '';
  const renderFrame = (language) => {
    if (!frame) return;
    const locale = language || window.I18n?.locale || 'es-MX';
    if (locale === renderedLanguage) return;
    renderedLanguage = locale;
    frame.title = labels[locale] || labels['es-MX'];
    const params = new URLSearchParams({
      embed: 'site-a',
      lang: locale
    });
    const frameUrl = backend?.adminUrl() || new URL('/app/', window.location.origin);
    frameUrl.search = params.toString();
    frameUrl.hash = '/solutions/cases';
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
