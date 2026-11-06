/**
 * 官网回跳判断（D9、D10）。无 from=official 或 return 不合法时不写 Cookie、不外跳，
 * 调用方继续走现在的站内 router.push。这是新函数的验收，不是 master 基线。
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/official-login-return.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  OFFICIAL_LOGIN_STORAGE_KEY,
  loadOfficialLoginQuery,
  resolveOfficialLoginParams,
  resolveOfficialLoginReturn,
  saveOfficialLoginQuery
} from '../src/utils/official-login-return.ts';

const CONSOLE = 'https://pre-console.qrveo.com';
const TOKEN = 'manage-token-1';
const UPLOAD = 'https://www.qrveo.com/mexico/upload.html';

type MemoryStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function memoryStorage(initial?: Record<string, string>): MemoryStorage {
  const data = new Map(Object.entries(initial ?? {}));
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    }
  };
}

test('无 from 时不写 Cookie 且不外跳', () => {
  const decision = resolveOfficialLoginReturn({
    from: null,
    returnUrl: UPLOAD,
    consoleOrigin: CONSOLE,
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, null);
  assert.equal(decision.cookie, null);
});

test('from 不是 official 时不写 Cookie 且不外跳', () => {
  const decision = resolveOfficialLoginReturn({
    from: 'home',
    returnUrl: UPLOAD,
    consoleOrigin: CONSOLE,
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, null);
  assert.equal(decision.cookie, null);
});

test('return 主机不在允许列表时不外跳、不写 Cookie', () => {
  for (const returnUrl of [
    'https://evil.example/phish',
    'https://evilqrveo.com/upload',
    'https://qrveo.com.evil.com/upload',
    'https://notqrveo.com/upload',
    'http://127.0.0.2/upload',
    'http://localhost.evil.com/upload',
    'java' + 'script:alert(1)',
    'data:text/html,hi',
    ''
  ]) {
    const decision = resolveOfficialLoginReturn({
      from: 'official',
      returnUrl,
      consoleOrigin: CONSOLE,
      token: TOKEN
    });
    assert.equal(decision.externalRedirect, null, returnUrl);
    assert.equal(decision.cookie, null, returnUrl);
  }
});

test('return 是控制台自己的源站时不外跳、不写 Cookie', () => {
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl: 'https://pre-console.qrveo.com/secure/overview',
    consoleOrigin: CONSOLE,
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, null);
  assert.equal(decision.cookie, null);
});

test('apex qrveo.com 不以 .qrveo.com 结尾，不外跳', () => {
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl: 'https://qrveo.com/mexico/upload.html',
    consoleOrigin: CONSOLE,
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, null);
  assert.equal(decision.cookie, null);
});

test('from=official 且 return 合法时目标就是该 return，并写跨子域 Cookie', () => {
  const returnUrl = 'https://www.qrveo.com/mexico/upload.html?lang=es#card';
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl,
    consoleOrigin: CONSOLE,
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, returnUrl);
  assert.deepEqual(decision.cookie, {
    name: 'x-auth-token',
    value: TOKEN,
    domain: '.qrveo.com',
    path: '/',
    secure: true,
    sameSite: 'Lax',
    httpOnly: false
  });
});

test('私有化自定义域名使用运行时配置的共享 Cookie Domain', () => {
  const returnUrl = 'https://www.example.com/site/';
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl,
    consoleOrigin: 'https://app.example.com',
    token: TOKEN,
    authCookieDomain: '.example.com'
  });
  assert.equal(decision.externalRedirect, returnUrl);
  assert.equal(decision.cookie?.domain, '.example.com');
});

test('localhost、127.0.0.1、qrveo 子域都是允许的回跳主机', () => {
  const cases = [
    'http://localhost:5500/mexico/upload.html',
    'http://127.0.0.1:5500/mexico/upload.html',
    'http://shop.qrveo.com/upload',
    'https://a.b.qrveo.com/mexico/upload.html'
  ];
  for (const returnUrl of cases) {
    const decision = resolveOfficialLoginReturn({
      from: 'official',
      returnUrl,
      consoleOrigin: CONSOLE,
      token: TOKEN
    });
    assert.equal(decision.externalRedirect, returnUrl, returnUrl);
    assert.equal(decision.cookie?.domain, '.qrveo.com', returnUrl);
  }
});

test('主机名大小写按 URL 主机比较，Shop.QRVEO.com 允许', () => {
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl: 'https://Shop.QRVEO.com/mexico/upload.html',
    consoleOrigin: CONSOLE,
    token: TOKEN
  });
  assert.equal(
    decision.externalRedirect,
    'https://Shop.QRVEO.com/mexico/upload.html'
  );
});

test('localhost 控制台不写 Domain=.qrveo.com，Cookie 仍带 token 且非 HttpOnly', () => {
  const returnUrl = 'http://localhost:5500/mexico/upload.html';
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl,
    consoleOrigin: 'http://localhost:8081',
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, returnUrl);
  assert.ok(decision.cookie);
  assert.equal(decision.cookie.domain, undefined);
  assert.equal(decision.cookie.name, 'x-auth-token');
  assert.equal(decision.cookie.value, TOKEN);
  assert.equal(decision.cookie.path, '/');
  assert.equal(decision.cookie.secure, true);
  assert.equal(decision.cookie.sameSite, 'Lax');
  assert.equal(decision.cookie.httpOnly, false);
});

test('同一 localhost 不同端口不是控制台源站，可以回跳', () => {
  const returnUrl = 'http://localhost:5500/mexico/upload.html';
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl,
    consoleOrigin: 'http://localhost:8081',
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, returnUrl);
});

test('私有化同一主机不同端口可回跳，http 不写 Secure，也不写 .qrveo.com', () => {
  const returnUrl = 'http://10.0.0.8:30082/mexico/';
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl,
    consoleOrigin: 'http://10.0.0.8:30081',
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, returnUrl);
  assert.ok(decision.cookie);
  assert.equal(decision.cookie.domain, undefined);
  assert.equal(decision.cookie.secure, false);
});

test('私有化不同主机不能回跳', () => {
  const decision = resolveOfficialLoginReturn({
    from: 'official',
    returnUrl: 'http://10.0.0.9:30082/mexico/',
    consoleOrigin: 'http://10.0.0.8:30081',
    token: TOKEN
  });
  assert.equal(decision.externalRedirect, null);
  assert.equal(decision.cookie, null);
});

test('hash 上的 from 与 return 优先于 sessionStorage', () => {
  const live = 'https://www.qrveo.com/mexico/upload.html?live=1';
  const stored = 'https://www.qrveo.com/mexico/upload.html?stored=1';
  const params = resolveOfficialLoginParams({
    hash: `#/login?from=official&return=${encodeURIComponent(live)}`,
    search: `?from=official&return=${encodeURIComponent(stored)}`,
    stored: { from: 'official', returnUrl: stored }
  });
  assert.deepEqual(params, { from: 'official', returnUrl: live });
});

test('hash 没有 from/return 时读 search，再没有则读 sessionStorage', () => {
  const fromSearch = 'http://127.0.0.1:5500/mexico/upload.html';
  assert.deepEqual(
    resolveOfficialLoginParams({
      hash: '#/login',
      search: `?from=official&return=${encodeURIComponent(fromSearch)}`,
      stored: null
    }),
    { from: 'official', returnUrl: fromSearch }
  );

  const fromStore = 'https://www.qrveo.com/mexico/upload.html?from=store';
  assert.deepEqual(
    resolveOfficialLoginParams({
      hash: '#/login',
      search: '',
      stored: { from: 'official', returnUrl: fromStore }
    }),
    { from: 'official', returnUrl: fromStore }
  );

  assert.deepEqual(
    resolveOfficialLoginParams({
      hash: '#/login',
      search: '',
      stored: null
    }),
    { from: null, returnUrl: null }
  );
});

test('Google 跳走前写入的 from 与 return 可以原样读回', () => {
  const storage = memoryStorage();
  const query = {
    from: 'official',
    returnUrl: 'https://www.qrveo.com/mexico/upload.html?a=1&b=2'
  };
  saveOfficialLoginQuery(storage, query);
  assert.deepEqual(loadOfficialLoginQuery(storage), query);
});

test('sessionStorage 为空或不是合法 JSON 时读回空参数', () => {
  assert.deepEqual(loadOfficialLoginQuery(memoryStorage()), {
    from: null,
    returnUrl: null
  });
  const storage = memoryStorage();
  saveOfficialLoginQuery(storage, {
    from: 'official',
    returnUrl: UPLOAD
  });
  assert.equal(typeof storage.getItem(OFFICIAL_LOGIN_STORAGE_KEY), 'string');
  storage.setItem(OFFICIAL_LOGIN_STORAGE_KEY, '{oops');
  assert.deepEqual(loadOfficialLoginQuery(storage), {
    from: null,
    returnUrl: null
  });
});
