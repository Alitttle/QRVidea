import assert from 'node:assert/strict';
import fs from 'node:fs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const targets = await fetch('http://127.0.0.1:9224/json/list').then(
  (response) => response.json()
);
const page = targets.find((item) => item.type === 'page');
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
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

async function viewport(width, height, mobile) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile
  });
}

async function navigate(url) {
  await send('Page.navigate', { url });
  await waitFor(`document.readyState === 'complete'`);
  try {
    await waitFor(`document.querySelector('.home-page')`);
  } catch (error) {
    console.error(
      JSON.stringify(
        await evaluate(`({
          url: location.href,
          title: document.title,
          body: document.body?.innerText?.slice(0, 2000),
          html: document.body?.innerHTML?.slice(0, 3000)
        })`),
        null,
        2
      )
    );
    console.error('Runtime exceptions:', exceptions);
    console.error('Console errors:', consoleErrors);
    throw error;
  }
  await sleep(900);
}

async function capture(path) {
  const result = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false
  });
  fs.writeFileSync(path, Buffer.from(result.data, 'base64'));
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.clearBrowserCache');
await send('Network.setCacheDisabled', { cacheDisabled: true });

await viewport(1440, 1100, false);
await navigate(`http://127.0.0.1:8090/?qa=${Date.now()}#/`);
await waitFor(`document.querySelector('.merchant-readiness')`);
await waitFor(
  `document.querySelector('.merchant-action-card__qr-code canvas, .merchant-action-card__qr-code svg')`
);

const desktop = await evaluate(`({
  title: document.title,
  hasReadiness: Boolean(document.querySelector('.merchant-readiness')),
  guestNavCount: document.querySelectorAll('.primary-nav .nav-group').length,
  audienceCards: document.querySelectorAll('.merchant-audience-card').length,
  casePresent: Boolean(document.querySelector('.merchant-case')),
  planCards: document.querySelectorAll('.merchant-plan-card').length,
  planRows: [...document.querySelectorAll('.merchant-plan-card')].map((node) => node.querySelectorAll('li').length),
  planTargets: [...document.querySelectorAll('.merchant-plan-card > a')].map((node) => node.getAttribute('href')),
  planLabels: [...document.querySelectorAll('.merchant-plan-card > a')].map((node) => node.innerText.trim().replace(/\\s+/g, ' ')),
  planTargetAttributes: [...document.querySelectorAll('.merchant-plan-card > a')].map((node) => node.getAttribute('target')),
  planText: [...document.querySelectorAll('.merchant-plan-card')].map((node) => node.innerText).join('\\n'),
  currentPlan: document.querySelector('.merchant-plan-current strong')?.innerText || '',
  qrReady: Boolean(document.querySelector('.merchant-action-card__qr-code canvas, .merchant-action-card__qr-code svg')),
  localWarning: Boolean(document.querySelector('.merchant-action-card__local-warning')),
  deviceStatus: document.querySelector('.merchant-device-row')?.innerText || '',
  tutorialButtons: document.querySelectorAll('[class*="merchant"][class*="button"]').length,
  registerLink: [...document.querySelectorAll('a')].some((link) => link.getAttribute('href')?.includes('/register')),
  loginEntry: [...document.querySelectorAll('a')].some((link) => link.getAttribute('href')?.includes('/login')),
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  unnamedButtons: [...document.querySelectorAll('button')]
    .filter((button) => !(button.innerText || '').trim() && !button.getAttribute('aria-label') && !button.getAttribute('title'))
    .length,
  duplicateIds: [...document.querySelectorAll('[id]')]
    .map((node) => node.id)
    .filter((id, index, ids) => ids.indexOf(id) !== index)
    .filter((id, index, ids) => ids.indexOf(id) === index)
})`);

assert.equal(desktop.hasReadiness, true);
assert.ok(desktop.guestNavCount >= 7);
assert.equal(desktop.audienceCards, 3);
assert.equal(desktop.casePresent, true);
assert.deepEqual(desktop.planRows, [6, 6]);
assert.equal(
  desktop.planTargets.every((href) => href.includes('/solutions/plans?plan=')),
  true
);
assert.match(desktop.planTargets[0], /plan=1/);
assert.match(desktop.planTargets[1], /plan=2/);
assert.deepEqual(desktop.planLabels, ['去了解 →', '去了解 →']);
assert.deepEqual(desktop.planTargetAttributes, [null, null]);
assert.equal(desktop.qrReady, true);
assert.match(desktop.planText, /MX\$1,399/);
assert.match(desktop.planText, /145G\/月/);
assert.match(desktop.planText, /1740G\/年/);
assert.match(desktop.planText, /MX\$3,999/);
assert.match(desktop.planText, /500G/);
assert.match(desktop.planText, /12T\/年/);
assert.equal(desktop.localWarning, true);
assert.match(desktop.deviceStatus, /HTML5 MP4|MP4/);
assert.equal(desktop.registerLink, true);
assert.equal(desktop.loginEntry, true);
assert.equal(desktop.overflow, false);
assert.equal(desktop.unnamedButtons, 0);
assert.deepEqual(desktop.duplicateIds, []);

const solutionNav = await evaluate(`(async () => {
  const group = [...document.querySelectorAll('.primary-nav .nav-group')].find(
    (node) => node.innerText.includes('方案')
  );
  group?.dispatchEvent(new MouseEvent('mouseenter'));
  await new Promise((resolve) => setTimeout(resolve, 120));
  return {
    found: Boolean(group),
    children: [...(group?.querySelectorAll('.nav-dropdown__item') || [])].map(
      (node) => node.innerText.trim()
    )
  };
})()`);
assert.equal(solutionNav.found, true);
assert.match(solutionNav.children.join(','), /套餐与额度/);
assert.match(solutionNav.children.join(','), /行业案例/);
assert.match(solutionNav.children.join(','), /二维码教程/);
assert.match(solutionNav.children.join(','), /验收自检/);
assert.match(solutionNav.children.join(','), /交付资源/);

await evaluate(
  `document.querySelector('.merchant-plan-shell__compare').click()`
);
await waitFor(`document.querySelector('#merchant-plan-compare')`);
const planCompare = await evaluate(`({
  expanded:
    document
      .querySelector('.merchant-plan-shell__compare')
      ?.getAttribute('aria-expanded') === 'true',
  categories: document.querySelectorAll(
    '.merchant-plan-compare__category'
  ).length,
  rows: document.querySelectorAll(
    '.merchant-plan-compare tbody tr:not(.merchant-plan-compare__category)'
  ).length,
  headings: [...document.querySelectorAll(
    '.merchant-plan-compare thead strong'
  )].map((node) => node.innerText.trim()),
  checks: document.querySelectorAll('.merchant-plan-compare__check').length,
  overflow: document.documentElement.scrollWidth > innerWidth + 1
})`);
assert.equal(planCompare.expanded, true);
assert.equal(planCompare.categories, 2);
assert.ok(planCompare.rows >= 10);
assert.deepEqual(planCompare.headings, ['标准版', '豪华版']);
assert.ok(planCompare.checks >= 6);
assert.equal(planCompare.overflow, false);
await sleep(300);
await capture('qa-merchant-compare-desktop.png');

const guestSearch = await evaluate(`(async () => {
  const input = document.querySelector('.home-search__input');
  input.focus();
  input.value = 'zzzz-no-match';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 80));
  const actions = [...document.querySelectorAll('.home-search__empty-actions a')];
  return {
    panelOpen: Boolean(document.querySelector('.home-search__panel')),
    actionLabels: actions.map((node) => node.innerText.trim()),
    actionTargets: actions.map((node) => node.getAttribute('href'))
  };
})()`);
assert.equal(guestSearch.panelOpen, true);
assert.deepEqual(guestSearch.actionLabels, ['登录', '注册']);
assert.deepEqual(guestSearch.actionTargets, ['#/login', '#/register']);

const planSearch = await evaluate(`(async () => {
  const input = document.querySelector('.home-search__input');
  input.focus();
  input.value = '套餐';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 80));
  const result = [...document.querySelectorAll('.home-search__result')].find(
    (node) => node.innerText.includes('套餐')
  );
  result?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  return {
    found: Boolean(result),
    hash: location.hash
  };
})()`);
assert.equal(planSearch.found, true);
assert.match(planSearch.hash, /\/solutions\/plans/);

await navigate(`http://127.0.0.1:8090/?qa=${Date.now()}#/`);
await waitFor(`document.querySelector('.merchant-readiness')`);
await evaluate(
  `document.querySelector('.merchant-readiness').scrollIntoView({ block: 'start' })`
);
await sleep(350);
await capture('qa-merchant-readiness-desktop.png');
await evaluate(
  `document.querySelector('.merchant-plan-shell').scrollIntoView({ block: 'start' })`
);
await sleep(300);
await capture('qa-merchant-plans-desktop.png');

const tutorialButton = await evaluate(`(() => {
  const button = document.querySelector('.merchant-case__actions button');
  const rect = button.getBoundingClientRect();
  button.scrollIntoView({ block: 'center' });
  const next = button.getBoundingClientRect();
  return {
    x: next.left + next.width / 2,
    y: next.top + next.height / 2,
    originalTop: rect.top
  };
})()`);
await sleep(250);
const centered = await evaluate(`(() => {
  const rect = document.querySelector('.merchant-case__actions button').getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()`);
await send('Input.dispatchMouseEvent', {
  type: 'mousePressed',
  x: centered.x,
  y: centered.y,
  button: 'left',
  clickCount: 1
});
await send('Input.dispatchMouseEvent', {
  type: 'mouseReleased',
  x: centered.x,
  y: centered.y,
  button: 'left',
  clickCount: 1
});
await waitFor(`location.hash.includes('tutorial=1')`);
await waitFor(`document.querySelector('.merchant-tutorial')`);
await sleep(500);
const openedByButton = await evaluate(`({
  hash: location.hash,
  stepCount: document.querySelectorAll('.merchant-tutorial__steps li').length,
  reviewCards: document.querySelectorAll('.merchant-tutorial__review-grid article').length,
  dialogVisible: Boolean(document.querySelector('.merchant-tutorial'))
})`);
assert.equal(openedByButton.stepCount, 4);
assert.equal(openedByButton.reviewCards, 3);
assert.equal(openedByButton.dialogVisible, true);
await capture('qa-merchant-tutorial-desktop.png');

await navigate(`http://127.0.0.1:8090/?qa=${Date.now()}#/?tutorial=1`);
await waitFor(`document.querySelector('.merchant-tutorial')`);
const openedByQr = await evaluate(`({
  hash: location.hash,
  dialogVisible: Boolean(document.querySelector('.merchant-tutorial'))
})`);
assert.equal(openedByQr.hash, '#/?tutorial=1');
assert.equal(openedByQr.dialogVisible, true);

await viewport(390, 844, true);
await navigate(`http://127.0.0.1:8090/?qa=${Date.now()}#/`);
await waitFor(`document.querySelector('.merchant-readiness')`);
await evaluate(
  `document.querySelector('.merchant-readiness').scrollIntoView({ block: 'start' })`
);
await sleep(350);
const mobile = await evaluate(`({
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  audienceCards: document.querySelectorAll('.merchant-audience-card').length,
  audienceColumns: getComputedStyle(document.querySelector('.merchant-audience-grid')).gridTemplateColumns.split(' ').length,
  planColumns: getComputedStyle(document.querySelector('.merchant-plan-grid')).gridTemplateColumns.split(' ').length,
  tutorialButtonVisible: Boolean(document.querySelector('.merchant-case__actions button')?.offsetParent),
  menuButtonVisible: getComputedStyle(document.querySelector('.mobile-menu-toggle')).display !== 'none'
})`);
assert.equal(mobile.overflow, false);
assert.equal(mobile.audienceCards, 3);
assert.equal(mobile.audienceColumns, 1);
assert.equal(mobile.planColumns, 1);
assert.equal(mobile.tutorialButtonVisible, true);
assert.equal(mobile.menuButtonVisible, true);
await capture('qa-merchant-readiness-mobile.png');

await evaluate(`document.querySelector('.mobile-menu-toggle').click()`);
await waitFor(`document.querySelector('.mobile-drawer')`);
const mobileGuestNav = await evaluate(`({
  groups: document.querySelectorAll('.mobile-nav-group').length,
  authActions: [...document.querySelectorAll('.mobile-account button')].map((button) => button.innerText.trim())
})`);
assert.ok(mobileGuestNav.groups >= 6);
assert.ok(mobileGuestNav.authActions.includes('登录'));
assert.ok(mobileGuestNav.authActions.includes('注册'));
await evaluate(`document.querySelector('.mobile-drawer__close').click()`);

await evaluate(
  `document.querySelector('.merchant-plan-shell').scrollIntoView({ block: 'start' })`
);
await sleep(300);
await capture('qa-merchant-plans-mobile.png');

await evaluate(
  `document.querySelector('.merchant-plan-shell__compare').click()`
);
await waitFor(`document.querySelector('#merchant-plan-compare')`);
const mobilePlanCompare = await evaluate(`(() => {
  const scroll = document.querySelector('.merchant-plan-compare__scroll');
  return {
    expanded:
      document
        .querySelector('.merchant-plan-shell__compare')
        ?.getAttribute('aria-expanded') === 'true',
    internalHorizontalScroll: scroll.scrollWidth > scroll.clientWidth,
    pageOverflow: document.documentElement.scrollWidth > innerWidth + 1,
    rows: document.querySelectorAll(
      '.merchant-plan-compare tbody tr:not(.merchant-plan-compare__category)'
    ).length
  };
})()`);
assert.equal(mobilePlanCompare.expanded, true);
assert.equal(mobilePlanCompare.internalHorizontalScroll, true);
assert.equal(mobilePlanCompare.pageOverflow, false);
assert.ok(mobilePlanCompare.rows >= 10);
await sleep(300);
await capture('qa-merchant-compare-mobile.png');

await viewport(1440, 1100, false);
await navigate(`http://127.0.0.1:8090/?qa=${Date.now()}#/`);
await waitFor(`document.querySelector('.merchant-plan-card > a')`);
await evaluate(`document.querySelector('.merchant-plan-card > a').click()`);
await waitFor(`location.hash.includes('/solutions/plans?plan=1')`);
await waitFor(`document.querySelector('#selected-plan-detail')`);
const planDetail = await evaluate(`({
  hash: location.hash,
  title: document.querySelector('#selected-plan-title')?.innerText || '',
  price:
    document.querySelector('.solution-detail__price strong')?.innerText || '',
  hasPayment: Boolean(
    document.querySelector(
      '.solution-detail__footer a[target="_blank"]'
    )
  ),
  overflow: document.documentElement.scrollWidth > innerWidth + 1
})`);
assert.match(planDetail.title, /标准版/);
assert.match(planDetail.price, /MX\$1,399/);
assert.equal(planDetail.hasPayment, true);
assert.equal(planDetail.overflow, false);

const paymentButton = await evaluate(`(() => {
  const payment = document.querySelector(
    '.solution-detail__footer a[target="_blank"]'
  );
  payment.scrollIntoView({ block: 'center' });
  const rect = payment.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  };
})()`);
await sleep(250);
await send('Input.dispatchMouseEvent', {
  type: 'mousePressed',
  x: paymentButton.x,
  y: paymentButton.y,
  button: 'left',
  clickCount: 1
});
await send('Input.dispatchMouseEvent', {
  type: 'mouseReleased',
  x: paymentButton.x,
  y: paymentButton.y,
  button: 'left',
  clickCount: 1
});
let paymentTarget;
for (let index = 0; index < 60 && !paymentTarget; index += 1) {
  const openTargets = await fetch('http://127.0.0.1:9224/json/list').then(
    (response) => response.json()
  );
  paymentTarget = openTargets.find(
    (target) =>
      target.type === 'page' &&
      target.url.includes('/front/cuplayer/payment/document')
  );
  if (!paymentTarget) await sleep(250);
}
assert.ok(paymentTarget, 'payment link should open a new browser target');
assert.match(paymentTarget.url, /productId=2/);

console.log(
  JSON.stringify(
    {
      desktop,
      solutionNav,
      planCompare,
      guestSearch,
      planSearch,
      openedByButton,
      openedByQr,
      mobile,
      mobilePlanCompare,
      mobileGuestNav,
      planDetail,
      paymentTarget: {
        title: paymentTarget.title,
        url: paymentTarget.url
      },
      exceptions,
      consoleErrors
    },
    null,
    2
  )
);
assert.deepEqual(exceptions, []);
socket.close();
