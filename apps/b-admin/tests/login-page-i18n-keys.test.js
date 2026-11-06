/**
 * Login/register page uses login_page.* — keys must exist in every main locale.
 * Run: timeout 120 node --test tests/login-page-i18n-keys.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];

const LOGIN_PAGE_KEYS = [
  'logo_title',
  'title_login',
  'title_register',
  'placeholder_email',
  'placeholder_password',
  'placeholder_set_password',
  'placeholder_confirm_password',
  'placeholder_nickname',
  'remember_account',
  'forgot_password',
  'btn_login',
  'btn_logging_in',
  'btn_register',
  'btn_registering',
  'footer_no_account',
  'footer_free_register',
  'footer_has_account',
  'footer_quick_login',
  'footer_powered',
  'toast_login_success',
  'toast_email_password_required',
  'toast_login_fail',
  'toast_session_expired',
  'toast_login_session_missing',
  'toast_password_length',
  'toast_password_mismatch',
  'toast_register_success',
  'toast_register_fail',
  'placeholder_email_code',
  'btn_send_email_code',
  'btn_sending_email_code',
  'toast_email_code_required',
  'toast_email_code_sent',
  'toast_email_code_send_fail',
  'toast_email_required_for_code'
];

function loadMainLocale(locale) {
  const p = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

test('login_page keys exist in all main locales', { timeout: 15000 }, () => {
  for (const loc of LOCALES) {
    const messages = loadMainLocale(loc);
    const loginPage = messages.login_page;
    assert.ok(loginPage && typeof loginPage === 'object', `${loc} login_page`);
    for (const key of LOGIN_PAGE_KEYS) {
      assert.ok(
        typeof loginPage[key] === 'string' && loginPage[key].length > 0,
        `${loc} login_page.${key}`
      );
    }
  }
});
