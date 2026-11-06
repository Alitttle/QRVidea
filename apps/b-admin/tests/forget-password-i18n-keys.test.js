/**
 * Run: timeout 120 node --test tests/forget-password-i18n-keys.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];

const FORGET_PASSWORD_KEYS = [
  'title_request',
  'desc_request',
  'placeholder_email',
  'btn_send',
  'btn_sending',
  'btn_sent',
  'toast_email_required',
  'toast_send_success',
  'toast_send_fail',
  'footer_back_login',
  'title_reset',
  'desc_reset_loading',
  'desc_reset_success',
  'label_new_password',
  'btn_go_login',
  'btn_resend',
  'toast_reset_fail',
  'toast_link_invalid'
];

function loadMainLocale(locale) {
  const p = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

test(
  'forget_password_page keys exist in all main locales',
  { timeout: 15000 },
  () => {
    for (const loc of LOCALES) {
      const messages = loadMainLocale(loc);
      const page = messages.forget_password_page;
      assert.ok(
        page && typeof page === 'object',
        `${loc} forget_password_page`
      );
      for (const key of FORGET_PASSWORD_KEYS) {
        assert.ok(
          typeof page[key] === 'string' && page[key].length > 0,
          `${loc} forget_password_page.${key}`
        );
      }
    }
  }
);
