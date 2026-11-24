import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), 'utf8');

test('login wiring persists nested tokens and unwraps user profiles', () => {
  const authApi = read('src/apis/auth.ts');
  const userStore = read('src/store/user-info.ts');
  const loginPage = read('src/pages/login.vue');
  assert.match(authApi, /extractAuthToken\(res\)/);
  assert.match(authApi, /persistAuthToken\(token\)/);
  assert.match(userStore, /'data' in result/);
  assert.match(userStore, /clearUserInfo/);
  assert.match(userStore, /router\.replace\('\/'\)/);
  // 当前产品保留 Google 登录入口，同时确保密码登录仍为主流程。
  assert.doesNotMatch(loginPage, /captcha/i);
  assert.match(loginPage, /handleGoogleLogin/);
  assert.match(loginPage, /c-login__google/);
  assert.match(
    authApi,
    /login\(data: \{ email: string; password: string \}\)/
  );
  assert.match(loginPage, /redirectAfterLogin\('\/'\)/);
  assert.doesNotMatch(loginPage, /redirectAfterLogin\('\/secure\/overview'\)/);
});

test('session expiry and permission failures are handled separately', () => {
  const matcher = read('src/utils/auth-session.ts');
  const requestPlugin = read('src/request/plugin/request-error-message.ts');
  assert.match(matcher, /code === 401 \|\| code === 11/);
  assert.doesNotMatch(matcher, /code === 403/);
  assert.match(requestPlugin, /isAuthFailureCode/);
  assert.match(requestPlugin, /isForbiddenManageSession/);
  assert.match(requestPlugin, /showErrorToast/);
  assert.match(
    matcher,
    /message\.trim\(\)\.toLowerCase\(\) === 'forbidden resource'/
  );
});

test('both Google sign-in entries require an advertised provider', () => {
  const deployInfo = read('src/store/deploy-info.ts');
  const loginPage = read('src/pages/login.vue');
  const homeModal = read('src/pages/home/auth-entry-modal.vue');

  assert.doesNotMatch(deployInfo, /authProviders:\s*\[[^\]]*'google'/);
  assert.match(deployInfo, /loaded\.value\s*&&\s*!loadError\.value\s*&&\s*authProviders\.value\.includes\('google'\)/);
  assert.match(loginPage, /v-if="isLogin && googleLoginEnabled"/);
  assert.match(homeModal, /v-if="mode === 'login' && googleLoginEnabled"/);
});

test('expired sessions show a visible login notice instead of a raw 403', () => {
  const loginPage = read('src/pages/login.vue');
  assert.match(loginPage, /class="c-login__session-notice"/);
  assert.match(loginPage, /hasAuthSessionExpired\(\)/);
  assert.match(loginPage, /clearAuthSessionExpired/);
  assert.match(loginPage, /sessionExpiredNotice\.value = true/);
});

test('empty API responses no longer break detail and group pages', () => {
  assert.match(read('src/pages/secure-video/video-edit.vue'), /if \(!data\)/);
  assert.match(
    read('src/pages/secure-album/album-content-setting.vue'),
    /Array\.isArray\(response\?\.groups\)/
  );
  assert.match(
    read('src/pages/user-messages/detail.vue'),
    /res && res\.template/
  );
  assert.match(read('src/pages/material/index.vue'), /Array\.isArray\(res\)/);
});

test('category dialog components and local default avatar are available', () => {
  const categoryPage = read('src/pages/secure-video/video-category-manage.vue');
  for (const component of [
    'Dialog as PlvDialog',
    'Form as PlvForm',
    'FormItem as PlvFormItem',
    'InputNumber as PlvInputNumber',
    'Switch as PlvSwitch'
  ]) {
    assert.match(categoryPage, new RegExp(component));
  }
  assert.equal(
    fs.existsSync(path.join(root, 'public/images/default-avatar.svg')),
    true
  );
  assert.match(read('src/utils/const.ts'), /\/images\/default-avatar\.svg/);
});

test('video load failure copy exists in every locale', () => {
  for (const locale of ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ja_JP', 'ko_KR']) {
    const messages = JSON.parse(read(`src/intl/locales/${locale}.json`));
    assert.equal(
      typeof messages.video_edit.toast_load_fail,
      'string',
      `${locale} video_edit.toast_load_fail`
    );
  }
});
