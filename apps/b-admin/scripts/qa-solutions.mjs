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
console.error('[qa-solutions] connected');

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

async function navigate(path) {
  await send('Page.navigate', {
    url: `http://127.0.0.1:8090/?qa=${Date.now()}#${path}`
  });
  await waitFor(`document.readyState === 'complete'`);
  await sleep(450);
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await viewport(1440, 1100, false);

await navigate('/solutions/plans?plan=1');
await waitFor(`document.querySelector('#selected-plan-detail')`);
console.error('[qa-solutions] plans loaded');
const plans = await evaluate(`({
  title: document.querySelector('#selected-plan-title')?.innerText || '',
  price: document.querySelector('.solution-detail__price strong')?.innerText || '',
  planCards: document.querySelectorAll('.solution-plan-card').length,
  detailRows: document.querySelectorAll('.solution-detail__row').length,
  compareRows: document.querySelectorAll('.solution-table tbody tr').length,
  paymentHref:
    document.querySelector('.solution-detail__footer a[target="_blank"]')?.href ||
    '',
  solutionNav: [...document.querySelectorAll('.primary-nav .nav-trigger__label')]
    .map((node) => node.innerText.trim()),
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  rawTemplate: document.body.innerText.includes('{{')
})`);
assert.match(plans.title, /标准版/);
assert.match(plans.price, /MX\$1,399/);
assert.equal(plans.planCards, 2);
assert.ok(plans.detailRows >= 10);
assert.ok(plans.compareRows >= 10);
assert.match(plans.paymentHref, /productId=2/);
assert.equal(plans.solutionNav[0], '方案');
assert.equal(plans.overflow, false);
assert.equal(plans.rawTemplate, false);

await evaluate(
  `document.querySelectorAll('.solution-plan-card button')[1].click()`
);
await waitFor(`location.hash.includes('plan=2')`);
await waitFor(
  `document.querySelector('.solution-detail__price strong')?.innerText.includes('3,999')`
);
const premium = await evaluate(`({
  title: document.querySelector('#selected-plan-title')?.innerText || '',
  paymentHref:
    document.querySelector('.solution-detail__footer a[target="_blank"]')?.href ||
    ''
})`);
assert.match(premium.title, /豪华版/);
assert.match(premium.paymentHref, /productId=3/);

await navigate('/solutions/cases');
await waitFor(`document.querySelector('.case-story')`);
console.error('[qa-solutions] cases loaded');
const cases = await evaluate(`({
  metrics: document.querySelectorAll('.case-metrics > div').length,
  timeline: document.querySelectorAll('.case-timeline li').length,
  trialLink: [...document.querySelectorAll('a')].some(
    (node) => node.getAttribute('href') === '#/solutions/trial'
  ),
  overflow: document.documentElement.scrollWidth > innerWidth + 1
})`);
assert.equal(cases.metrics, 3);
assert.equal(cases.timeline, 4);
assert.equal(cases.trialLink, true);
assert.equal(cases.overflow, false);

await navigate('/solutions/qr-guide');
await waitFor(`document.querySelector('.guide-qr canvas, .guide-qr svg')`);
console.error('[qa-solutions] qr guide loaded');
const guide = await evaluate(`({
  qrReady: Boolean(document.querySelector('.guide-qr canvas, .guide-qr svg')),
  deviceChecks: document.querySelectorAll('.device-list li').length,
  copyButton: Boolean(
    [...document.querySelectorAll('.guide-qr-card button')].find((node) =>
      node.innerText.includes('已复制')
    )
  ),
  url: document.querySelector('.guide-url')?.innerText || '',
  overflow: document.documentElement.scrollWidth > innerWidth + 1
})`);
assert.equal(guide.qrReady, true);
assert.equal(guide.deviceChecks, 5);
assert.equal(guide.copyButton, true);
assert.match(guide.url, /#\/solutions\/qr-guide/);
assert.equal(guide.overflow, false);

await evaluate(`localStorage.removeItem('qrveo-delivery-acceptance-v1')`);
await navigate('/solutions/acceptance');
await waitFor(`document.querySelector('.acceptance-stage')`);
console.error('[qa-solutions] acceptance loaded');
const acceptanceBefore = await evaluate(`(() => {
  const boxes = [...document.querySelectorAll('.acceptance-stage input[type="checkbox"]')];
  boxes[0].click();
  boxes[1].click();
  return {
    boxes: boxes.length,
    progress: document.querySelector('.acceptance-summary h2')?.innerText || '',
    stored: Boolean(localStorage.getItem('qrveo-delivery-acceptance-v1')),
    overflow: document.documentElement.scrollWidth > innerWidth + 1
  };
})()`);
await waitFor(
  `document.querySelector('.acceptance-summary h2')?.innerText.trim() === '2 / 12'`
);
const acceptanceAfter = await evaluate(`({
  progress: document.querySelector('.acceptance-summary h2')?.innerText.trim() || '',
  width: document.querySelector('.solution-progress i')?.style.width || '',
  stored: Boolean(localStorage.getItem('qrveo-delivery-acceptance-v1'))
})`);
assert.equal(acceptanceBefore.boxes, 12);
assert.equal(acceptanceBefore.overflow, false);
assert.equal(acceptanceAfter.progress, '2 / 12');
assert.match(acceptanceAfter.width, /16|17/);
assert.equal(acceptanceAfter.stored, true);

await navigate('/solutions/resources');
await waitFor(`document.querySelector('.resource-columns')`);
console.error('[qa-solutions] resources loaded');
const resources = await evaluate(`({
  entryCards: document.querySelectorAll('.solution-grid--4 .solution-card').length,
  commands: document.querySelectorAll('.resource-columns pre').length,
  manifestButton: [...document.querySelectorAll('button')].some((node) =>
    node.innerText.includes('下载交付清单')
  ),
  overflow: document.documentElement.scrollWidth > innerWidth + 1
})`);
assert.equal(resources.entryCards, 8);
assert.equal(resources.commands, 2);
assert.equal(resources.manifestButton, true);
assert.equal(resources.overflow, false);

const trialEmail = `trial-${Date.now()}@example.com`;
await evaluate(`localStorage.removeItem('qrveo-trial-requests-v1')`);
await navigate('/solutions/trial');
await waitFor(`document.querySelector('.trial-form-card form')`);
console.error('[qa-solutions] trial form loaded');
const emptyValidation = await evaluate(`(async () => {
  document.querySelector('.trial-form-card form button[type="submit"]').click();
  await new Promise((resolve) => setTimeout(resolve, 80));
  return {
    errors: [...document.querySelectorAll('.solution-error')].filter(
      (node) => node.innerText.trim()
    ).length,
    overflow: document.documentElement.scrollWidth > innerWidth + 1
  };
})()`);
assert.ok(emptyValidation.errors >= 4);
assert.equal(emptyValidation.overflow, false);

await evaluate(`(() => {
  const setValue = (selector, value) => {
    const input = document.querySelector(selector);
    const prototype =
      input instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  setValue('#trial-company', 'QRVeo Test Company');
  setValue('#trial-contact', 'Test User');
  setValue('#trial-email', ${JSON.stringify(trialEmail)});
  setValue('#trial-plan', '1');
  setValue('#trial-videos', '36');
  const agree = [...document.querySelectorAll('input[type="checkbox"]')].find(
    (node) => node.closest('.trial-form-card')
  );
  agree.click();
  document.querySelector('.trial-form-card form button[type="submit"]').click();
})()`);
await waitFor(`document.querySelector('.solution-success')`, 10000);
console.error('[qa-solutions] trial submitted');
const trial = await evaluate(`({
  success: Boolean(document.querySelector('.solution-success')),
  requestRef: document.querySelector('.trial-request-code strong')?.innerText || '',
  stored: Boolean(localStorage.getItem('qrveo-trial-requests-v1')),
  accountLink: [...document.querySelectorAll('a')].some(
    (node) => node.getAttribute('href') === '#/register'
  )
})`);
assert.equal(trial.success, true);
assert.match(trial.requestRef, /^QV-\d{6}-[A-Z0-9]{4}$/);
assert.equal(trial.stored, true);
assert.equal(trial.accountLink, true);

await evaluate(`document.querySelector('.solution-success button').click()`);
await waitFor(`document.querySelector('.trial-form-card form')`);
await evaluate(`(() => {
  const setValue = (selector, value) => {
    const input = document.querySelector(selector);
    const prototype = HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue('#trial-company', 'Duplicate Test');
  setValue('#trial-contact', 'Duplicate User');
  setValue('#trial-email', ${JSON.stringify(trialEmail)});
  setValue('#trial-videos', '12');
  const agree = document.querySelector('.trial-form-card input[type="checkbox"]');
  if (!agree.checked) agree.click();
  document.querySelector('.trial-form-card form button[type="submit"]').click();
})()`);
await waitFor(
  `[...document.querySelectorAll('.solution-error')].some((node) => node.innerText.includes('已提交过') || node.innerText.includes('already'))`
);
const duplicateTrial = await evaluate(`({
  duplicate: true,
  formVisible: Boolean(document.querySelector('.trial-form-card form'))
})`);
assert.equal(duplicateTrial.formVisible, true);

await viewport(390, 844, true);
await navigate('/solutions/plans?plan=1');
await waitFor(`document.querySelector('.solution-plan-card')`);
console.error('[qa-solutions] mobile plans loaded');
const mobilePlans = await evaluate(`({
  columns: getComputedStyle(document.querySelector('.solution-grid--2'))
    .gridTemplateColumns.split(' ').length,
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  menuVisible: getComputedStyle(document.querySelector('.mobile-menu-toggle')).display !== 'none'
})`);
assert.equal(mobilePlans.columns, 1);
assert.equal(mobilePlans.overflow, false);
assert.equal(mobilePlans.menuVisible, true);

await navigate('/solutions/trial');
await waitFor(`document.querySelector('.trial-form-card')`);
console.error('[qa-solutions] mobile trial loaded');
const mobileTrial = await evaluate(`({
  columns: getComputedStyle(document.querySelector('.solution-form'))
    .gridTemplateColumns.split(' ').length,
  overflow: document.documentElement.scrollWidth > innerWidth + 1
})`);
assert.equal(mobileTrial.columns, 1);
assert.equal(mobileTrial.overflow, false);

await evaluate(`document.querySelector('.mobile-menu-toggle').click()`);
await waitFor(`document.querySelector('.mobile-drawer')`);
const mobileSolutionNav = await evaluate(`(async () => {
  const group = [...document.querySelectorAll('.mobile-nav-group')].find(
    (node) => node.innerText.includes('方案')
  );
  group?.querySelector('.mobile-nav-group__label')?.click();
  await new Promise((resolve) => setTimeout(resolve, 100));
  return {
    children: [...(group?.querySelectorAll('.mobile-nav-children a') || [])].map(
      (node) => node.innerText.trim()
    ),
    trialAction: [...document.querySelectorAll('.mobile-tools button')].some(
      (node) => node.innerText.includes('14天免费试用')
    )
  };
})()`);
assert.equal(mobileSolutionNav.children.length, 5);
assert.match(mobileSolutionNav.children.join(','), /套餐与额度/);
assert.match(mobileSolutionNav.children.join(','), /交付资源/);
assert.equal(mobileSolutionNav.trialAction, true);

await viewport(1440, 1100, false);
await evaluate(`localStorage.setItem('cuplayer-admin-language', 'en_US')`);
await navigate('/solutions/plans');
await waitFor(`document.querySelector('.solution-hero__lead')`);
const localized = await evaluate(`({
  nav: [...document.querySelectorAll('.primary-nav .nav-trigger__label')]
    .map((node) => node.innerText.trim())[0],
  lead: document.querySelector('.solution-hero__lead')?.innerText || '',
  hasChinese: document.querySelector('.solution-page')?.innerText.includes('套餐')
})`);
assert.equal(localized.nav, 'Solutions');
assert.match(localized.lead, /Compare storage/);
assert.equal(localized.hasChinese, false);
await evaluate(`localStorage.setItem('cuplayer-admin-language', 'zh_CN')`);

console.log(
  JSON.stringify(
    {
      plans,
      premium,
      cases,
      guide,
      acceptanceBefore,
      acceptanceAfter,
      resources,
      emptyValidation,
      trial,
      duplicateTrial,
      mobilePlans,
      mobileTrial,
      mobileSolutionNav,
      localized,
      exceptions,
      consoleErrors
    },
    null,
    2
  )
);
assert.deepEqual(exceptions, []);
socket.close();
