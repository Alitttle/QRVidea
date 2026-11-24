const recoverInvitation = location.hash.startsWith('#invite=') ? location.hash : '';
document.querySelector('#recover-login').href = '/login' + recoverInvitation;
const recoverTitle = () => { document.title = `${I18n.t('recoverTitle')} · QRVidea`; };
recoverTitle();
I18n.subscribe(recoverTitle);
document.querySelector('#recover-form').addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.querySelector('#recover-status');
  const password = document.querySelector('#recover-password').value;
  if (password !== document.querySelector('#recover-confirm').value) {
    status.textContent = I18n.t('errorPasswordMismatch');
    document.querySelector('#recover-confirm').focus();
    return;
  }
  const button = event.target.querySelector('[type=submit]');
  button.disabled = true;
  status.textContent = I18n.t('savingSecurity');
  try {
    const response = await fetch('/api/recover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      email: document.querySelector('#recover-email').value, code: document.querySelector('#recover-code').value, new_password: password
    }) });
    const data = await response.json();
    if (!response.ok) throw new Error(I18n.t(data.code || 'errorGeneric'));
    event.target.reset();
    location.href = '/login?recovered=1' + recoverInvitation;
  } catch (error) { status.textContent = error instanceof TypeError ? I18n.t('errorConnection') : error.message; }
  finally { button.disabled = false; }
});
