(function () {
  'use strict';

  if (document.getElementById('veo-assistant-root')) return;

  const originalUrl =
    window.location.pathname + window.location.search + window.location.hash;
  const body = document.body;
  const hadWelcomeClass = body.classList.contains('welcome');
  const existingFooter = document.querySelector('.marketing-footer');
  let temporaryFooter = null;
  let restored = false;

  if (!hadWelcomeClass) body.classList.add('welcome');
  if (!existingFooter) {
    temporaryFooter = document.createElement('div');
    temporaryFooter.className = 'marketing-footer';
    temporaryFooter.hidden = true;
    body.appendChild(temporaryFooter);
  }

  // The prebuilt FAQ bundle only mounts on "/" and "/faq".
  window.history.replaceState(null, '', '/');

  const restoreLocation = () => {
    if (restored) return;
    restored = true;
    window.history.replaceState(null, '', originalUrl);
    if (!hadWelcomeClass) body.classList.remove('welcome');
    if (temporaryFooter) temporaryFooter.remove();
  };

  const script = document.createElement('script');
  script.src = '/faq.js?v=20261029-4';
  script.onload = restoreLocation;
  script.onerror = restoreLocation;
  document.head.appendChild(script);
  window.setTimeout(restoreLocation, 1500);
})();
