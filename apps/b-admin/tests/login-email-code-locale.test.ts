/**
 * Register email-code copy must follow the picked UI language, not fall back to Spanish.
 * Run: timeout 15s node --experimental-strip-types --test --test-timeout=10000 tests/login-email-code-locale.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadLocale(name: string): Record<string, Record<string, string>> {
  const path = join(__dirname, `../src/intl/locales/${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<
    string,
    Record<string, string>
  >;
}

test(
  'email-code keys differ from Spanish in English/Japanese/Korean',
  { timeout: 8000 },
  () => {
    const es = loadLocale('es_ES').login_page;
    const en = loadLocale('en_US').login_page;
    const ja = loadLocale('ja_JP').login_page;
    const ko = loadLocale('ko_KR').login_page;

    assert.equal(en.btn_send_email_code, 'Send code');
    assert.notEqual(en.btn_send_email_code, es.btn_send_email_code);
    assert.notEqual(ja.btn_send_email_code, es.btn_send_email_code);
    assert.notEqual(ko.btn_send_email_code, es.btn_send_email_code);
    assert.notEqual(en.placeholder_email_code, es.placeholder_email_code);
  }
);

test(
  'register send-email-code request includes current UI locale',
  { timeout: 5000 },
  () => {
    const vue = readFileSync(join(__dirname, '../src/pages/login.vue'), 'utf8');
    assert.match(
      vue,
      /sendEmailCode\(\{\s*email,\s*locale:\s*currentLanguage\.value\s*\}\)/
    );
  }
);
