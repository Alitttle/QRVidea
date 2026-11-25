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
const captchaBox = document.querySelector('#login-captcha');
const captchaInput = document.querySelector('#login-captcha-answer');
const captchaImage = document.querySelector('#login-captcha-image');
const captchaRefresh = document.querySelector('#login-captcha-refresh');
let captchaId = '';
const captchaCopy = {
  'es': ['Código de verificación', 'Actualizar código', 'Actualiza el código de verificación e inténtalo de nuevo.'],
  'en': ['Verification code', 'Refresh code', 'Refresh the verification code and try again.'],
  'zh': ['图片验证码', '刷新验证码', '请刷新验证码后重试。']
};
const captchaText = () => captchaCopy[document.documentElement.lang.slice(0, 2)] || captchaCopy.es;

async function refreshCaptcha() {
  captchaId = '';
  captchaInput.value = '';
  captchaImage.hidden = true;
  captchaRefresh.disabled = true;
  try {
    const challenge = await backend.request('/auth/login-captcha', { cache: 'no-store', omitAuth: true });
    if (!challenge.captchaId || !challenge.imgBase64) return;
    captchaId = challenge.captchaId;
    captchaImage.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(challenge.imgBase64);
    captchaImage.hidden = false;
  } catch {
    document.querySelector('#auth-status').textContent = captchaText()[2];
  } finally {
    captchaRefresh.disabled = false;
  }
}

if (!registering) {
  captchaBox.hidden = false;
  captchaInput.required = true;
  captchaRefresh.addEventListener('click', refreshCaptcha);
  void refreshCaptcha();
}

document.querySelector('#forgot-password').href = backend.adminUrl('#/forget').toString();
const syncAuth = () => {
  authTitle.textContent = I18n.t(registering ? 'registerTitle' : 'loginTitle');
  authIntro.textContent = I18n.t(registering ? 'registerIntro' : 'loginIntro');
  authSubmit.textContent = I18n.t(registering ? 'createAccount' : 'signIn');
  authSwitch.textContent = I18n.t(registering ? 'haveAccount' : 'needAccount');
  authSwitch.href = (registering ? '/login' : '/register') + invitationHash;
  document.title = `${authTitle.textContent} · QRVidea`;
  const [captchaLabel, captchaRefreshLabel] = captchaText();
  document.querySelector('#login-captcha-label').textContent = captchaLabel;
  document.querySelector('#login-captcha-refresh-text').textContent = captchaRefreshLabel;
  captchaImage.alt = captchaLabel;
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
    if (!registering) {
      if (!captchaId) throw new Error(captchaText()[2]);
      credentials.captchaId = captchaId;
      credentials.captchaAnswer = captchaInput.value.trim();
    }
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
    if (!registering) void refreshCaptcha();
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
