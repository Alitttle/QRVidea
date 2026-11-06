(() => {
  const root = document.querySelector('#viewer-access'); if (!root) return;
  const $ = s => root.querySelector(s), t = (...args) => I18n.t(...args);
  const slug = root.dataset.columnSlug, locked = root.dataset.locked === '1';
  let data = null, busy = false, fetching = false;
  let renderedRevision = null, renderedForm = null;
  const path = '/api/viewer/columns/' + encodeURIComponent(slug);
  function node(tag, text) { const n = document.createElement(tag); n.textContent = text; return n; }
  function message(text) { $('#viewer-access-status').textContent = text; }
  function stopMedia() { document.querySelectorAll('video,audio').forEach(media => { media.pause(); media.removeAttribute('src'); media.querySelectorAll('source').forEach(s=>s.removeAttribute('src')); media.load(); }); }
  async function api(action, body) {
    let response;
    try { response = await fetch(path + (action ? '/' + action : ''), action ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); }
    catch (_) { throw new Error(t('errorConnection')); }
    const value = await response.json(); if (!response.ok) throw new Error(t(value.code || 'errorGeneric')); return value;
  }
  function render() {
    if (!data) return;
    if (renderedRevision === null) {
      renderedRevision = data.revision_id; renderedForm = data.application_form;
      PublicForms.render($('#viewer-template-fields'), renderedForm, data.request?.answers || {});
      $('#viewer-template-notice').textContent = renderedForm?.enabled ? renderedForm.notice : '';
    }
    $('#viewer-access-description').textContent = t('viewerMode_' + data.mode) + ' · ' + t(data.allowed ? 'viewerAllowed' : data.blocked ? 'errorAudienceBlocked' : data.request ? 'viewerState_' + data.request.state : data.viewer ? 'viewerNoRequest' : 'viewerNeedIdentity');
    if (data.request?.reason && !data.allowed) $('#viewer-access-description').append(document.createTextNode(' — ' + data.request.reason));
    $('#viewer-account-info').textContent = data.member_preview ? t('viewerMemberPreview') : data.viewer ? data.viewer.email + ' · ' + t('viewerUnverified') : t('viewerIdentityNote');
    const actions = $('#viewer-access-actions'); actions.replaceChildren();
    const link = (label, href) => { const a = node('a', t(label)); a.href = href; actions.append(a); };
    if (!data.viewer) {
      link('viewerLogin', '/viewer/login?next=' + encodeURIComponent('/q/' + slug));
      link('viewerRegister', '/viewer/register?next=' + encodeURIComponent('/q/' + slug));
    } else {
      link('viewerMyContent', '/viewer/account?next=' + encodeURIComponent('/q/' + slug));
      if (data.allowed || data.subscribed) {
        const button = node('button', t(data.subscribed ? 'viewerUnsubscribe' : 'viewerSubscribe')); button.type = 'button'; button.className = 'text-button'; button.disabled = busy;
        button.addEventListener('click', () => change('subscription', { subscribed: !data.subscribed })); actions.append(button);
      }
      if (data.request?.state === 'pending') {
        const withdraw = node('button', t('viewerWithdraw')); withdraw.type = 'button'; withdraw.className = 'text-button'; withdraw.disabled = busy;
        withdraw.addEventListener('click', () => change('withdraw', {})); actions.append(withdraw);
      }
    }
    $('#viewer-apply-form').hidden = !data.viewer || data.blocked || data.mode !== 'approval' || data.member_preview || ['pending', 'approved'].includes(data.request?.state);
    $('#viewer-apply-form').querySelectorAll('input,textarea,select,button').forEach(el => { el.disabled = busy; });
  }
  async function load() {
    if (fetching) return; fetching = true;
    try {
      const next = await api();
      if (!next.allowed && !locked || next.allowed && locked) { stopMedia(); location.reload(); return; }
      data = next; render();
    } catch (e) { stopMedia(); message(e.message); }
    finally { fetching = false; }
  }
  async function change(action, body) {
    busy = true; render(); message('');
    try { data = await api(action, body); message(t('viewerSaved')); if (data.allowed && locked) location.reload(); else render(); }
    catch (e) { message(e.message); }
    finally { busy = false; render(); }
  }
  $('#viewer-apply-form').addEventListener('submit', event => {
    event.preventDefault();
    const body = { message: $('#viewer-message').value, consent: $('#viewer-consent').checked };
    if (renderedForm?.enabled) Object.assign(body, {answers:PublicForms.values($('#viewer-template-fields')), revision_id:renderedRevision});
    change('apply', body);
  });
  window.setInterval(() => { if (!document.hidden) load(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  window.addEventListener('focus', load);
  window.addEventListener('pageshow', event => { if (event.persisted) load(); });
  I18n.subscribe(render); load();
})();
