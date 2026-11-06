import assert from 'node:assert/strict';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const targets = await fetch('http://127.0.0.1:9224/json/list').then(
  (response) => response.json()
);
const page = targets.find(
  (item) => item.type === 'page' && item.url.startsWith('http://127.0.0.1:8090')
);
assert.ok(page?.webSocketDebuggerUrl);

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 1;
const pending = new Map();
const exceptions = [];
const consoleErrors = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id);
    if (message.error) task.reject(message.error);
    else task.resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    exceptions.push(
      message.params.exceptionDetails.exception?.description ||
        message.params.exceptionDetails.text
    );
  }
  if (
    message.method === 'Runtime.consoleAPICalled' &&
    message.params.type === 'error'
  ) {
    consoleErrors.push(
      message.params.args
        .map((argument) => argument.value || argument.description || '')
        .join(' ')
    );
  }
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (result.exceptionDetails) {
    throw new Error(
      result.exceptionDetails.exception?.description || 'evaluate failed'
    );
  }
  return result.result.value;
}

async function waitFor(expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

async function goHome() {
  await send('Page.navigate', {
    url: `http://127.0.0.1:8090/?nav=${Date.now()}#/`
  });
  await waitFor(`document.readyState === 'complete'`);
  await waitFor(`document.querySelector('.primary-nav')`);
  await sleep(250);
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', {
  width: 1440,
  height: 1100,
  deviceScaleFactor: 1,
  mobile: false
});
await goHome();
await evaluate(`localStorage.removeItem('x-auth-token')`);
await goHome();

const cases = [
  {
    group: '聚合页',
    child: '创建聚合页',
    hash: '#/solutions/demo/pages/create',
    selector: '.demo-page-editor'
  },
  {
    group: '聚合页',
    child: '聚合页管理',
    hash: '#/solutions/demo/pages/manage',
    selector: '.demo-page-manage'
  },
  {
    group: '视频二维码',
    child: '视频管理',
    hash: '#/solutions/demo/videos/library',
    selector: '.demo-video-list'
  },
  {
    group: '视频二维码',
    child: '专栏管理',
    hash: '#/solutions/demo/videos/columns',
    selector: '.demo-collection-grid'
  },
  {
    group: '视频二维码',
    child: '专辑管理',
    hash: '#/solutions/demo/videos/albums',
    selector: '.demo-collection-grid'
  },
  {
    group: '视频二维码',
    child: '内容分类',
    hash: '#/solutions/demo/videos/categories',
    selector: '.demo-collection-grid'
  },
  {
    group: '视频二维码',
    child: '视频回收站',
    hash: '#/solutions/demo/videos/recycle-bin',
    selector: '.demo-recycle-list'
  },
  {
    group: '用户体系',
    child: '用户列表',
    hash: '#/solutions/demo/users/list',
    selector: '.demo-audience-layout'
  },
  {
    group: '用户体系',
    child: '信息采集',
    hash: '#/solutions/demo/users/messages',
    selector: '.demo-message-list'
  },
  {
    group: '用户体系',
    child: '用户标签',
    hash: '#/solutions/demo/users/tags',
    selector: '.demo-tag-layout'
  },
  {
    group: '素材库',
    child: '素材管理',
    hash: '#/solutions/demo/materials/assets',
    selector: '.demo-materials'
  },
  {
    group: '素材库',
    child: '素材分类',
    hash: '#/solutions/demo/materials/categories',
    selector: '.demo-collection-grid'
  },
  {
    group: '账号管理',
    child: '账号信息',
    hash: '#/solutions/demo/account/profile',
    selector: '.demo-settings-layout'
  },
  {
    group: '账号管理',
    child: '子账号',
    hash: '#/solutions/demo/account/members',
    selector: '.demo-member-layout'
  },
  {
    group: '账号管理',
    child: '修改密码',
    hash: '#/solutions/demo/account/password',
    selector: '.demo-password-form'
  }
];

const expectedHeadings = {
  '#/solutions/demo/pages/create': '创建聚合页',
  '#/solutions/demo/pages/manage': '聚合页管理',
  '#/solutions/demo/videos/library': '视频管理',
  '#/solutions/demo/videos/columns': '专栏管理',
  '#/solutions/demo/videos/albums': '专辑管理',
  '#/solutions/demo/videos/categories': '内容分类',
  '#/solutions/demo/videos/recycle-bin': '视频回收站',
  '#/solutions/demo/users/list': '用户列表',
  '#/solutions/demo/users/messages': '信息采集',
  '#/solutions/demo/users/tags': '用户标签',
  '#/solutions/demo/materials/assets': '素材管理',
  '#/solutions/demo/materials/categories': '素材分类',
  '#/solutions/demo/account/profile': '账号信息',
  '#/solutions/demo/account/members': '子账号',
  '#/solutions/demo/account/password': '修改密码'
};

const results = [];
for (const item of cases) {
  await goHome();
  const target = await evaluate(`(async () => {
    const group = [...document.querySelectorAll('.primary-nav .nav-group')].find(
      (node) =>
        node.querySelector('.nav-trigger__label')?.innerText.trim() ===
        ${JSON.stringify(item.group)}
    );
    if (!group) return { found: false };
    group.dispatchEvent(new MouseEvent('mouseenter'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    const child = [...group.querySelectorAll('.nav-dropdown__item')].find(
      (node) => node.innerText.trim().startsWith(${JSON.stringify(item.child)})
    );
    if (!child) return { found: false, children: [...group.querySelectorAll('.nav-dropdown__item')].map((node) => node.innerText.trim()) };
    const href = child.getAttribute('href');
    child.click();
    return { found: true, href };
  })()`);
  assert.equal(target.found, true, `${item.group} / ${item.child} missing`);
  assert.equal(target.href, item.hash);
  await waitFor(`location.hash === ${JSON.stringify(item.hash)}`);
  await waitFor(`document.querySelector(${JSON.stringify(item.selector)})`);
  const view = await evaluate(`({
    hash: location.hash,
    heading: document.querySelector('.demo-hero h1')?.innerText.trim() || '',
    selectorReady: Boolean(document.querySelector(${JSON.stringify(item.selector)})),
    overflow: document.documentElement.scrollWidth > innerWidth + 1
  })`);
  assert.equal(view.hash, item.hash);
  assert.equal(view.heading, expectedHeadings[item.hash]);
  assert.equal(view.selectorReady, true);
  assert.equal(view.overflow, false);
  results.push({ ...item, heading: view.heading });
}

await goHome();
const directGroups = await evaluate(`({
  overview: [...document.querySelectorAll('.primary-nav .nav-group')]
    .find((node) => node.querySelector('.nav-trigger__label')?.innerText.trim() === '概览')
    ?.querySelector('.nav-trigger')?.getAttribute('href') || '',
  groups: document.querySelectorAll('.primary-nav .nav-group').length
})`);
assert.equal(directGroups.overview, '#/solutions/demo/overview');
assert.ok(directGroups.groups >= 7);

console.log(
  JSON.stringify(
    {
      checked: results.length,
      results,
      directGroups,
      exceptions,
      consoleErrors
    },
    null,
    2
  )
);
assert.deepEqual(exceptions, []);
socket.close();
