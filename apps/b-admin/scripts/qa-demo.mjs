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

async function navigate() {
  await send('Page.navigate', {
    url: `http://127.0.0.1:8090/?qa=${Date.now()}#/solutions/demo`
  });
  await waitFor(`document.readyState === 'complete'`);
  await waitFor(`document.querySelector('.demo-page')`);
  await sleep(350);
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

await navigate();
await evaluate(`localStorage.removeItem('x-auth-token')`);
await evaluate(`localStorage.removeItem('qrveo-public-demo-v1')`);
await navigate();

const initial = await evaluate(`({
  token: localStorage.getItem('x-auth-token'),
  dedicatedToolbar: Boolean(document.querySelector('.demo-toolbar')),
  kpis: document.querySelectorAll('.demo-kpi').length,
  bars: document.querySelectorAll('.demo-bars i').length,
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  guestAuth: Boolean(
    [...document.querySelectorAll('a')].find((node) =>
      node.getAttribute('href')?.includes('/login')
    )
  )
})`);
assert.equal(initial.token, null);
assert.equal(initial.dedicatedToolbar, false);
assert.equal(initial.kpis, 4);
assert.equal(initial.bars, 7);
assert.equal(initial.overflow, false);
assert.equal(initial.guestAuth, true);

await evaluate(`(() => {
  const button = [...document.querySelectorAll('.demo-segmented button')].find(
    (node) => node.innerText.trim() === '30D'
  );
  button.click();
})()`);
await waitFor(`document.querySelectorAll('.demo-bars i').length === 14`);

await evaluate(`(async () => {
  const group = [...document.querySelectorAll('.primary-nav .nav-group')].find(
    (node) => node.innerText.includes('视频二维码')
  );
  group.dispatchEvent(new MouseEvent('mouseenter'));
  await new Promise((resolve) => setTimeout(resolve, 100));
  const child = [...group.querySelectorAll('.nav-dropdown__item')].find(
    (node) => node.innerText.includes('视频')
  );
  child.click();
})()`);
await waitFor(`location.hash.includes('/solutions/demo/videos')`);
await waitFor(`document.querySelector('.demo-video-row')`);
const videoBefore = await evaluate(
  `document.querySelectorAll('.demo-video-row').length`
);
assert.equal(videoBefore, 3);

const uploadButtonOpened = await evaluate(`(() => {
  const button = [...document.querySelectorAll('.demo-panel button')].find(
    (node) => node.innerText.trim() === '模拟上传'
  );
  if (!button) {
    return { opened: false, labels: [...document.querySelectorAll('.demo-panel button')].map((node) => node.innerText.trim()) };
  }
  button.click();
  return { opened: true, labels: [] };
})()`);
assert.equal(uploadButtonOpened.opened, true);
await waitFor(`document.querySelector('form.demo-modal')`);
await evaluate(`(() => {
  const setValue = (input, value) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    ).set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue(
    document.querySelector('.demo-modal .demo-field input'),
    '演示上传 · 新视频'
  );
  const fileInput = document.querySelector('.demo-file-field input');
  const transfer = new DataTransfer();
  transfer.items.add(
    new File(['demo-content'], 'demo-upload.mp4', { type: 'video/mp4' })
  );
  fileInput.files = transfer.files;
  fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  document.querySelector('form.demo-modal').dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true })
  );
})()`);
await waitFor(
  `[...document.querySelectorAll('.demo-video-copy strong')].some((node) => node.innerText.includes('演示上传'))`,
  10000
);
await waitFor(`!document.querySelector('.demo-modal')`, 10000);
const upload = await evaluate(`({
  rows: document.querySelectorAll('.demo-video-row').length,
  status: [...document.querySelectorAll('.demo-video-row')]
    .find((node) => node.innerText.includes('演示上传'))
    ?.querySelector('.demo-video-status')?.innerText.trim() || '',
  stored: Boolean(localStorage.getItem('qrveo-public-demo-v1'))
})`);
assert.equal(upload.rows, 4);
assert.equal(upload.status, '已发布');
assert.equal(upload.stored, true);

await evaluate(`location.hash = '#/solutions/demo/qr'`);
await waitFor(`location.hash.includes('/solutions/demo/qr')`);
await waitFor(
  `document.querySelector('.demo-qr-code canvas, .demo-qr-code svg')`
);
const qr = await evaluate(`({
  ready: Boolean(document.querySelector('.demo-qr-code canvas, .demo-qr-code svg')),
  url: document.querySelector('.demo-qr-card code')?.innerText || '',
  contentOptions: document.querySelectorAll('.demo-select-label option').length
})`);
assert.equal(qr.ready, true);
assert.match(qr.url, /#\/solutions\/demo\/overview\?preview=/);
assert.ok(qr.contentOptions >= 5);

await evaluate(`location.hash = '#/solutions/demo/pages/create'`);
await waitFor(`location.hash.includes('/solutions/demo/pages/create')`);
await waitFor(`document.querySelector('.demo-page-editor form')`);
await evaluate(`(() => {
  const input = document.querySelector('.demo-page-editor .demo-field input');
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  ).set.call(input, '免登录也能创建聚合页');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('.demo-page-editor form').dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true })
  );
})()`);
await waitFor(
  `document.querySelector('.demo-landing-preview h3')?.innerText === '免登录也能创建聚合页'`
);

await evaluate(`location.hash = '#/solutions/demo/users'`);
await waitFor(`location.hash.includes('/solutions/demo/users')`);
await waitFor(`document.querySelector('.demo-audience-layout form')`);
const leadBefore = await evaluate(
  `document.querySelectorAll('.demo-user-row').length`
);
await evaluate(`(() => {
  const inputs = document.querySelectorAll('.demo-audience-layout form input');
  const setValue = (input, value) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    ).set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue(inputs[0], 'Demo Visitor');
  setValue(inputs[1], 'visitor@example.com');
  document.querySelector('.demo-audience-layout form').dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true })
  );
})()`);
await waitFor(
  `document.querySelectorAll('.demo-user-row').length === ${leadBefore + 1}`
);

await evaluate(`location.hash = '#/solutions/demo/materials'`);
await waitFor(`location.hash.includes('/solutions/demo/materials')`);
await waitFor(`document.querySelector('.demo-material-head')`);
const materialBefore = await evaluate(
  `document.querySelectorAll('.demo-material').length`
);
await evaluate(`(() => {
  const input = document.querySelector('.demo-material-head input[type="file"]');
  const transfer = new DataTransfer();
  transfer.items.add(
    new File(['asset'], 'demo-asset.pdf', { type: 'application/pdf' })
  );
  input.files = transfer.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(
  `document.querySelectorAll('.demo-material').length === ${materialBefore + 1}`
);

await evaluate(`location.hash = '#/solutions/demo/account/profile'`);
await waitFor(`location.hash.includes('/solutions/demo/account/profile')`);
await waitFor(`document.querySelector('.demo-settings-layout form')`);
await evaluate(`(() => {
  const input = document.querySelector(
    '.demo-settings-layout form .demo-field input'
  );
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  ).set.call(input, 'Guest Demo Workspace');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('.demo-settings-layout form').dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true })
  );
})()`);
await waitFor(
  `document.querySelector('.demo-settings-preview h3')?.innerText === 'Guest Demo Workspace'`
);

await navigate();
const persisted = await evaluate(`(() => {
  const state = JSON.parse(localStorage.getItem('qrveo-public-demo-v1') || '{}');
  return {
    videos: state.videos?.length || 0,
    pageTitle: state.page?.title || '',
    leads: state.leads?.length || 0,
    materials: state.materials?.length || 0,
    token: localStorage.getItem('x-auth-token')
  };
})()`);
assert.ok(persisted.videos >= 3);
assert.equal(persisted.leads, leadBefore + 1);
assert.equal(persisted.materials, materialBefore + 1);
assert.equal(persisted.token, null);

await send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 1,
  mobile: true
});
await navigate();
const mobile = await evaluate(`({
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  heading: document.querySelector('.demo-hero h1')?.innerText.trim() || '',
  dedicatedToolbar: Boolean(document.querySelector('.demo-toolbar')),
  kpis: document.querySelectorAll('.demo-kpi').length,
  menuVisible: getComputedStyle(document.querySelector('.mobile-menu-toggle')).display !== 'none'
})`);
assert.equal(mobile.overflow, false);
assert.equal(mobile.heading, '概览');
assert.equal(mobile.dedicatedToolbar, false);
assert.equal(mobile.kpis, 4);
assert.equal(mobile.menuVisible, true);

console.log(
  JSON.stringify(
    {
      initial,
      upload,
      qr,
      persisted,
      mobile,
      exceptions,
      consoleErrors
    },
    null,
    2
  )
);
assert.deepEqual(exceptions, []);
socket.close();
