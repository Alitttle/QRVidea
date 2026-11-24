(() => {
  const $ = selector => document.querySelector(selector), t = (...args) => I18n.t(...args);
  const registering = location.pathname === '/viewer/register', account = location.pathname === '/viewer/account';
  const next = new URLSearchParams(location.search).get('next');
  // Only return to a local QR column; never follow a caller-supplied external URL.
  const destination = next && /^\/q\/[A-Za-z0-9_-]{1,80}$/.test(next) ? next : '/viewer/account';
  let audience = null, rows = [], busy = false;
  function el(tag, text, className = '') { const node = document.createElement(tag); node.textContent = text; node.className = className; return node; }
  function status(value, error = false, code = null) {
    const node = $('#viewer-auth-status'); node.textContent = value; node.classList.toggle('is-error', error);
    if (code) node.dataset.i18n = code; else delete node.dataset.i18n;
  }
  async function api(path, body) {
    let r;
    try { r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (_) { throw Object.assign(new Error(t('errorConnection')), { code: 'errorConnection' }); }
    const d = await r.json(); if (!r.ok) { const code = d.code || 'errorGeneric'; throw Object.assign(new Error(t(code)), { code }); } return d;
  }
  function render() {
    $('#viewer-title').textContent = t(account ? 'viewerMyContent' : registering ? 'viewerRegister' : 'viewerLogin');
    document.title = `${$('#viewer-title').textContent} · QRVidea`;
    $('#viewer-auth-submit').textContent = t(registering ? 'viewerRegister' : 'viewerLogin');
    $('#viewer-auth-switch').textContent = t(registering ? 'haveAccount' : 'needAccount');
    $('#viewer-auth-switch').href = `/viewer/${registering ? 'login' : 'register'}?next=${encodeURIComponent(destination)}`;
    $('#viewer-password').minLength = registering ? 8 : 1;
    $('#viewer-password').maxLength = registering ? 20 : 128;
    $('#viewer-password').autocomplete = registering ? 'new-password' : 'current-password';
    $('#viewer-password-hint').hidden = !registering;
    $('#viewer-auth-form').hidden = account && Boolean(audience);
    $('#viewer-library').hidden = !account || !audience;
    $('#viewer-return').hidden = destination === '/viewer/account'; $('#viewer-return').href = destination;
    $('#viewer-identity').textContent = audience?.email || '';
    if (account && !audience) {
      const link = el('a', t('viewerLogin')); link.href = '/viewer/login';
      $('#viewer-auth-form').hidden = true; $('#viewer-library-list').replaceChildren();
      if (!busy && !$('#viewer-auth-status').classList.contains('is-error')) { $('#viewer-auth-status').replaceChildren(link); }
    }
    const list = $('#viewer-library-list'); list.replaceChildren();
    if (audience && !rows.length) list.append(el('p', t('viewerLibraryEmpty'), 'viewer-note'));
    for (const row of rows) {
      const item = el('article', '', 'viewer-library-row');
      const title = el('h2', row.unavailable ? t('errorViewerUnavailable') : row.title); item.append(title);
      if (!row.unavailable) {
        item.append(el('p', t('viewerMode_' + row.mode) + ' · ' + t(row.blocked && !row.allowed ? 'errorAudienceBlocked' : row.request ? 'viewerState_' + row.request.state : row.allowed ? 'viewerAllowed' : 'viewerNoRequest'), 'viewer-note'));
        if (row.request?.reason) item.append(el('p', row.request.reason, 'viewer-note'));
        const link = el('a', t('viewerOpen')); link.href = '/q/' + row.slug; item.append(link);
      }
      if (row.subscribed) {
        const button = el('button', t('viewerUnsubscribe'), 'text-button'); button.type = 'button';
        button.addEventListener('click', async () => { button.disabled = true; try { await api('/api/viewer/unsubscribe', { slug: row.slug }); await load(); } catch (e) { status(e.message, true, e.code); button.disabled = false; } });
        item.append(button);
      }
      list.append(item);
    }
  }
  async function load() {
    busy = true;
    try { audience = (await api('/api/viewer/me')).viewer; rows = audience && account ? await api('/api/viewer/library') : []; status(''); render(); }
    catch (e) { status(e.message, true, e.code); }
    finally { busy = false; $('#viewer-refresh').disabled = false; render(); }
  }
  $('#viewer-auth-form').addEventListener('submit', async event => {
    event.preventDefault(); $('#viewer-auth-submit').disabled = true;
    try { await api('/api/viewer/' + (registering ? 'register' : 'login'), { email: $('#viewer-email').value, password: $('#viewer-password').value }); location.assign(destination); }
    catch (e) { status(e.message, true, e.code); $('#viewer-auth-submit').disabled = false; }
  });
  $('#viewer-refresh').addEventListener('click', () => { $('#viewer-refresh').disabled = true; load(); });
  $('#viewer-logout').addEventListener('click', async () => { $('#viewer-logout').disabled = true; try { await api('/api/viewer/logout', {}); location.assign('/viewer/login'); } catch (e) { status(e.message, true, e.code); $('#viewer-logout').disabled = false; } });
  I18n.subscribe(render); render(); load();
})();
