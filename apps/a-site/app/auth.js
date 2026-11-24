const registering = location.pathname === '/register';
const invitationHash = location.hash.startsWith('#invite=') ? location.hash : '';
const authTitle = document.querySelector('#auth-title');
const authIntro = document.querySelector('#auth-intro');
const authSubmit = document.querySelector('#auth-submit');
const authSwitch = document.querySelector('#auth-switch');
document.querySelector('#password').minLength = registering ? 8 : 1;
document.querySelector('#password').maxLength = registering ? 20 : 128;
if (registering) document.querySelector('#password').pattern = '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,20}';
document.querySelector('#password').autocomplete = registering ? 'new-password' : 'current-password';
document.querySelector('#auth-password-hint').hidden = !registering;
document.querySelector('#forgot-password').hidden = registering;
const backend = window.QRVEOBackend;
document.querySelector('#forgot-password').href = backend.adminUrl('#/forget').toString();
const syncAuth = () => {
  authTitle.textContent = I18n.t(registering ? 'registerTitle' : 'loginTitle');
  authIntro.textContent = I18n.t(registering ? 'registerIntro' : 'loginIntro');
  authSubmit.textContent = I18n.t(registering ? 'createAccount' : 'signIn');
  authSwitch.textContent = I18n.t(registering ? 'haveAccount' : 'needAccount');
  authSwitch.href = (registering ? '/login' : '/register') + invitationHash;
  document.title = `${authTitle.textContent} · QRVidea`;
  if (new URLSearchParams(location.search).get('recovered') === '1') document.querySelector('#auth-status').textContent = I18n.t('recoveryDone');
};
syncAuth();
I18n.subscribe(syncAuth);

document.querySelector('#auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  authSubmit.disabled = true;
  try {
    const credentials = {
      email: document.querySelector('#email').value.trim(),
      password: document.querySelector('#password').value
    };
    const data = await backend.request(
      registering ? '/auth/register/email' : '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(credentials)
      }
    );
    backend.enterBackend(data.token);
  } catch (error) {
    document.querySelector('#auth-status').textContent = error instanceof TypeError ? I18n.t('errorConnection') : error.message;
    authSubmit.disabled = false;
  }
});

document.querySelector('#try-now').addEventListener('click', async event => {
  if (backend.hasSession()) {
    backend.enterBackend(backend.readCookie('x-auth-token'), {
      trial: backend.hasTrialSession()
    });
    return;
  }
  event.target.disabled = true;
  try {
    const data = await backend.request('/auth/trial', {
      method: 'POST',
      body: JSON.stringify({ clientId: backend.trialClientId() }),
      // Ignore an expired shared cookie and create a fresh trial session.
      omitAuth: true
    });
    backend.enterBackend(data.token, { trial: true });
  } catch (error) {
    document.querySelector('#auth-status').textContent = error.message;
    event.target.disabled = false;
  }
});
