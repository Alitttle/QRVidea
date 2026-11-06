/**
 * 试用版本判断 + 套餐三处（选择 / 详情 / 试用页）口径一致性守卫。
 *
 * Run: node --test --test-timeout=10000 tests/trial-access.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { canStartTrial, resolveTrialAccess } from '../src/utils/trial-access.ts';
import {
  PLAN_BILLING_CYCLES,
  PLAN_TRIAL_DAYS,
  PLAN_TRIAL_TIER_ID,
  getTrialTier,
} from '../src/constants/plan-mx.ts';

const SQ = String.fromCharCode(39);
const DQ = String.fromCharCode(34);

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

const onlyCode = (src) =>
  src
    .split(String.fromCharCode(10))
    .filter((line) => !/^\s*\/\/|^\s*\*|^\s*\/\*/.test(line))
    .join(String.fromCharCode(10));

test('trial is bound to the Professional tier only', () => {
  assert.equal(PLAN_TRIAL_TIER_ID, 'pro');
  assert.equal(getTrialTier().id, 'pro');
  assert.equal(getTrialTier().productId, 1);
  assert.equal(PLAN_TRIAL_DAYS, 14);
});

test('guest, free and Professional accounts can start the trial', () => {
  for (const pkg of [null, undefined, { id: 49, name: '免费版' }, { id: 8, name: '专业版' }]) {
    const access = resolveTrialAccess(pkg);
    assert.equal(access.allowed, true, JSON.stringify(pkg));
    assert.equal(access.tierId, 'pro');
    assert.equal(access.trialDays, 14);
  }
});

test('Classic / Excellent / Enterprise cannot start the trial', () => {
  for (const pkg of [
    { id: 124, name: '经典版' },
    { id: 118, name: '卓越版' },
    { id: 10, name: '企业版' },
  ]) {
    const access = resolveTrialAccess(pkg);
    assert.equal(access.allowed, false, JSON.stringify(pkg));
    assert.equal(access.code, 'higher_plan');
    assert.equal(access.titleKey, 'trial_blocked_title');
  }
  assert.equal(canStartTrial({ id: 118, name: '卓越版' }), false);
});

test('trial copy exists in every locale', () => {
  const keys = [
    'trial_blocked_title',
    'trial_blocked_desc',
    'trial_pro_only_note',
    'trial_days_label',
    'trial_kicker',
    'trial_page_lead',
    'trial_included_title',
    'trial_plan_label',
  ];
  const dir = path.resolve(process.cwd(), 'src/intl/locales');
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const json = JSON.parse(read('src/intl/locales/' + file));
    for (const key of keys) {
      assert.ok(json.plan_mx?.[key], file + ' missing ' + key);
    }
    assert.equal(json.plan_mx.free_forever, undefined, file + ' keeps free_forever');
  }
});

test('every trial entry is gated by the shared version check', () => {
  for (const file of [
    'src/layout/components/top-nav-bar.vue',
    'src/layout/components/app-header-nav.vue',
    'src/pages/overview/index.vue',
    'src/pages/solutions/plans.vue',
    'src/pages/solutions/qr-guide.vue',
  ]) {
    const src = read(file);
    assert.match(src, /resolveTrialAccess\(/, file);
    assert.match(src, /trialAccess\.allowed/, file);
  }
});

test('billing cycle defaults to monthly', () => {
  const needle = `const cycle = ref<PlanBillingCycle>(${SQ}monthly${SQ})`;
  for (const file of ['src/pages/solutions/plans.vue']) {
    assert.ok(read(file).includes(needle), file + ' must default to monthly');
  }
  assert.deepEqual([...PLAN_BILLING_CYCLES], ['monthly', 'annual']);
});

test('plan detail exposes a trial entry only for Professional', () => {
  const src = read('src/pages/solutions/plans.vue');
  assert.match(src, /selectedPlan\.value\?\.tierId === PLAN_TRIAL_TIER_ID/);
  const gate = `v-if=${DQ}trialAccess.allowed && showTrialForSelected${DQ}`;
  assert.ok(src.includes(gate), 'detail trial button must be gated by tier');
});

test('trial page derives its copy from the plan model', () => {
  const src = read('src/pages/solutions/trial.vue');
  assert.match(src, /formatPlanQuotaRows\(trialTier, t\)/);
  assert.match(src, /trialTierName/);
  assert.doesNotMatch(src, /copy\.trial\.includedItems/);
  assert.doesNotMatch(src, /copy\.trial\.lead/);
});

test('legacy trial copy no longer contradicts the Professional quota', () => {
  const pro = getTrialTier();
  assert.equal(pro.quota.storage, '30G');
  assert.equal(pro.quota.trafficMonth, '60G');
  const src = read('src/pages/solutions/solutions-copy.ts');
  assert.doesNotMatch(src, /20GB|20,000|50 个动态二维码|50 個動態二維碼/);
  assert.match(src, /30GB/);
  assert.match(src, /60GB/);
});

test('plans page still pays inside the app', () => {
  const src = read('src/pages/solutions/plans.vue');
  assert.doesNotMatch(
    onlyCode(src),
    /externalPayment|buildPaymentDocumentUrl|paymentUrl|EXTERNAL_PACKAGE_IDS/
  );
  assert.match(src, /buyProductId/);
});

