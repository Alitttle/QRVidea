let securityData = null;
let securityConfirmation = null;
let recoveryCodes = [];
const securityDate = value => new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value * 1000));
const securityPost = (path, body) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function browserLabel(agent) {
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : t('unknownBrowser');
  const system = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Windows/.test(agent) ? 'Windows' : /Macintosh/.test(agent) ? 'macOS' : /Linux/.test(agent) ? 'Linux' : '';
  return [browser, system].filter(Boolean).join(' · ');
}

function confirmSecurity(title, hint, reauth, callback) {
  securityConfirmation = callback;
  $('#security-confirm-title').textContent = title;
  $('#security-confirm-text').textContent = hint;
  $('#security-confirm-form').reset();
  $('#security-reauth').hidden = !reauth;
  $('#security-current-password').required = reauth;
  $('#security-confirm-status').textContent = '';
  $('#security-confirm').showModal();
}

async function loadSecurity() {
  if (view !== 'account' || !me) return;
  $('#security-guest').hidden = me.kind !== 'guest';
  $('#security-content').hidden = me.kind === 'guest';
  if (me.kind === 'guest') return;
  try {
    securityData = await request('/api/security');
    renderSecurity();
  } catch (error) { $('#security-status').textContent = error.message; }
}

function renderSecurity() {
  if (!securityData) return;
  $('#recovery-count').textContent = t(securityData.recovery_remaining ? 'recoveryRemaining' : 'recoveryNotSet', { count: securityData.recovery_remaining });
  $('#generate-recovery').textContent = t(securityData.recovery_remaining ? 'regenerateRecovery' : 'generateRecovery');
  $('#revoke-others').disabled = !securityData.sessions.some(session => !session.current);
  $('#session-list').replaceChildren(...securityData.sessions.map(session => {
    const row = node('div', '', 'session-row');
    const info = node('div', '');
    info.append(node('strong', browserLabel(session.user_agent)));
    if (session.current) info.append(node('span', t('currentSession'), 'session-current'));
    info.append(node('p', t('sessionStarted', { date: securityDate(session.created_at) })), node('p', t('sessionLastSeen', { date: securityDate(session.last_seen) })));
    row.append(info);
    if (!session.current) {
      const button = node('button', t('revokeSession'), 'text-button danger');
      button.type = 'button';
      button.addEventListener('click', () => confirmSecurity(t('revokeSession'), t('revokeSessionHint'), false, async () => {
        await securityPost('/api/security/revoke', { session_id: session.id });
        $('#security-status').textContent = t('sessionRevoked');
        await loadSecurity();
      }));
      row.append(button);
    }
    return row;
  }));
  $('#security-events').replaceChildren(...securityData.events.map(event => {
    const row = node('div', '', 'security-event');
    row.append(node('span', t(`securityEvent_${event.action}`)), node('time', securityDate(event.created_at)));
    return row;
  }));
  if (!securityData.events.length) $('#security-events').append(node('p', t('noSecurityActivity'), 'library-note'));
}

function closePasswordForm() {
  $('#password-form').reset();
  $('#password-form').hidden = true;
  $('#open-password-form').hidden = false;
  $('#open-password-form').setAttribute('aria-expanded', 'false');
  $('#open-password-form').focus();
}
$('#open-password-form').addEventListener('click', () => {
  $('#password-form').hidden = false;
  $('#open-password-form').hidden = true;
  $('#open-password-form').setAttribute('aria-expanded', 'true');
  $('#password-status').textContent = '';
  $('#current-password').focus();
});
$('#cancel-password').addEventListener('click', closePasswordForm);

$('#password-form').addEventListener('submit', async event => {
  event.preventDefault();
  const status = $('#password-status');
  if ($('#new-password').value !== $('#confirm-password').value) {
    status.textContent = t('errorPasswordMismatch');
    $('#confirm-password').focus();
    return;
  }
  const button = event.target.querySelector('[type=submit]');
  button.disabled = true;
  status.textContent = t('savingSecurity');
  try {
    await securityPost('/api/security/password', { current_password: $('#current-password').value, new_password: $('#new-password').value });
    closePasswordForm();
    status.textContent = t('passwordChanged');
    await loadSecurity();
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

$('#generate-recovery').addEventListener('click', () => confirmSecurity(t('generateRecovery'), t('recoveryReplaceHint'), true, async () => {
  const result = await securityPost('/api/security/recovery-codes', { current_password: $('#security-current-password').value });
  recoveryCodes = result.codes;
  $('#recovery-code-list').textContent = recoveryCodes.join('\n');
  await loadSecurity();
  // Wait until the confirmation dialog has closed before focusing the codes.
  return () => $('#recovery-result').showModal();
}));

$('#revoke-others').addEventListener('click', () => confirmSecurity(t('revokeOtherSessions'), t('revokeOthersHint'), false, async () => {
  await securityPost('/api/security/revoke', { session_id: 'others' });
  $('#security-status').textContent = t('sessionRevoked');
  await loadSecurity();
}));

$('#security-confirm-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.target.querySelector('[type=submit]');
  button.disabled = true;
  $('#security-confirm-status').textContent = t('savingSecurity');
  try {
    const afterClose = await securityConfirmation();
    $('#security-confirm').close();
    if (afterClose) afterClose();
  } catch (error) { $('#security-confirm-status').textContent = error.message; }
  finally { button.disabled = false; }
});
$('#security-confirm').addEventListener('close', () => { $('#security-confirm-form').reset(); securityConfirmation = null; });
$('#recovery-result').addEventListener('close', () => { recoveryCodes = []; $('#recovery-code-list').textContent = ''; });
$('#download-recovery').addEventListener('click', () => {
  const content = `QRVidea · ${me.email}\n${t('recoveryOnce')}\n\n${recoveryCodes.join('\n')}\n`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = 'QRVidea-recovery-codes.txt'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('#refresh-security').addEventListener('click', async event => {
  event.target.disabled = true;
  try { await loadSecurity(); } finally { event.target.disabled = false; }
});
window.addEventListener('qrveo-ready', loadSecurity);
I18n.subscribe(renderSecurity);
