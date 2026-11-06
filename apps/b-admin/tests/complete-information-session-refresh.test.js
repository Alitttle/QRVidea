/**
 * Ticket 23438 D1c — after complete-information save success:
 * clear COOKIE_KEY → getCookieApi() → getUserInfo (order matters).
 * Session refresh failure must still Toast that data was saved.
 *
 * Run:
 *   node --test --test-timeout=10000 tests/complete-information-session-refresh.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const vuePath = resolve(
  process.cwd(),
  'src/pages/account/complete-information.vue'
);
const source = readFileSync(vuePath, 'utf8');

function onSaveBody(src) {
  const match = src.match(/const onSave = async \(\) => \{([\s\S]*?)\n\};/);
  assert.ok(
    match,
    'expected onSave async function in complete-information.vue'
  );
  return match[1];
}

test('complete-information imports getCookieApi for post-bind session refresh', () => {
  assert.match(
    source,
    /import\s*\{[^}]*getCookieApi[^}]*\}\s*from\s*['"]@\/apis\/user['"]/
  );
});

test('complete-information imports COOKIE_KEY for clearing local ovp session id', () => {
  assert.match(source, /COOKIE_KEY/);
  assert.match(source, /from\s*['"]@\/utils\/const['"]/);
});

test('onSave order: completeInformationApi → clear COOKIE_KEY → getCookieApi → getUserInfo', () => {
  const body = onSaveBody(source);

  const idxSave = body.search(/completeInformationApi\s*\(/);
  const idxClear = body.search(
    /(?:localStorage\.removeItem\(\s*COOKIE_KEY\s*\)|removeItem\(\s*COOKIE_KEY\s*\))/
  );
  const idxGetCookie = body.search(/getCookieApi\s*\(/);
  const idxUserInfo = body.search(/getUserInfo\s*\(/);

  assert.ok(idxSave >= 0, 'onSave must call completeInformationApi');
  assert.ok(idxClear >= 0, 'onSave must clear COOKIE_KEY after save');
  assert.ok(idxGetCookie >= 0, 'onSave must call getCookieApi after clear');
  assert.ok(idxUserInfo >= 0, 'onSave must refresh userInfo after getCookie');

  assert.ok(
    idxSave < idxClear,
    'completeInformationApi must run before clearing COOKIE_KEY'
  );
  assert.ok(
    idxClear < idxGetCookie,
    'COOKIE_KEY clear must run before getCookieApi'
  );
  assert.ok(
    idxGetCookie < idxUserInfo,
    'getCookieApi must run before getUserInfo'
  );
});

test('onSave session-refresh failure Toasts that data was already saved', () => {
  const body = onSaveBody(source);

  assert.match(
    body,
    /try\s*\{[\s\S]*removeItem\(\s*COOKIE_KEY\s*\)[\s\S]*getCookieApi\s*\([\s\S]*getUserInfo\s*\([\s\S]*\}\s*catch/,
    'session refresh steps must be wrapped in try/catch after save'
  );

  // Source contract: failure path must mention 资料已保存 (via i18n key or literal)
  const hasI18nKey = /toast_save_ok_session_refresh_fail/.test(body);
  const hasLiteral = /资料已保存/.test(body) || /资料已保存/.test(source);
  assert.ok(
    hasI18nKey || hasLiteral,
    'refresh-fail Toast must convey 资料已保存 (i18n key or Chinese literal)'
  );

  if (hasI18nKey) {
    const zhCn = readFileSync(
      resolve(process.cwd(), 'src/intl/locales/zh_CN.json'),
      'utf8'
    );
    assert.match(
      zhCn,
      /"toast_save_ok_session_refresh_fail"\s*:\s*"[^"]*资料已保存[^"]*"/,
      'zh_CN toast_save_ok_session_refresh_fail must include 资料已保存'
    );
  }
});
