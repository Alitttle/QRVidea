import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  isPrivateUnlimitedCapacity,
  looksLikeLegacyMojibake,
  normalizePlanDisplayName,
  repairLegacyUtf8
} from '../src/pages/overview/utils/legacy-plan-display.ts';

test('repairs legacy UTF-8 package names decoded as Latin-1', () => {
  const expected = '私有化买断版';
  const broken = Buffer.from(expected, 'utf8').toString('latin1');
  assert.equal(repairLegacyUtf8(broken), expected);
  assert.equal(normalizePlanDisplayName(broken, '兜底套餐'), expected);
});

test('repairs legacy UTF-8 package names decoded as Windows-1252', () => {
  const expected = '私有化买断版';
  const broken = new TextDecoder('windows-1252').decode(
    Buffer.from(expected, 'utf8')
  );
  assert.equal(looksLikeLegacyMojibake(broken), true);
  assert.equal(repairLegacyUtf8(broken), expected);
  assert.equal(normalizePlanDisplayName(broken, '兜底套餐'), expected);
});

test('falls back when the package name contains replacement characters', () => {
  assert.equal(
    normalizePlanDisplayName('ç§\uFFFD\uFFFDä¸šç‰ˆ', '私有化买断版'),
    '私有化买断版'
  );
  assert.equal(
    normalizePlanDisplayName('ç§\u25A1æœ‰åŒ–ä¹°æ–­ç‰ˆ', '私有化买断版'),
    '私有化买断版'
  );
});

test('keeps normal multilingual package names unchanged', () => {
  for (const name of [
    '私有化买断版',
    'Plan básico',
    'Français',
    'Enterprise'
  ]) {
    assert.equal(looksLikeLegacyMojibake(name), false);
    assert.equal(normalizePlanDisplayName(name, '兜底套餐'), name);
  }
});

test('detects private buyout capacities without showing huge quota numbers', () => {
  assert.equal(
    isPrivateUnlimitedCapacity({ total: 1, totalFormat: '8,192.00 TB' }),
    true
  );
  assert.equal(
    isPrivateUnlimitedCapacity({ total: 1, totalFormat: '2.00 PB' }),
    true
  );
  assert.equal(
    isPrivateUnlimitedCapacity({ total: 1, totalFormat: '500.00 GB' }),
    false
  );
});

const onlyCode = (src: string) =>
  src
    .split('\n')
    .filter(
      (line) => !/^\s*\/\/|^\s*\*|^\s*\/\*/.test(line)
    )
    .join('\n');
test('home plan cards open a detail page before payment', () => {
  const homePlans = readFileSync(
    new URL(
      '../src/pages/overview/components/MerchantReadinessSection.vue',
      import.meta.url
    ),
    'utf8'
  );
  const detailPage = readFileSync(
    new URL('../src/pages/solutions/plans.vue', import.meta.url),
    'utf8'
  );
  assert.match(
    homePlans,
    /detailRoute:\s*`\/solutions\/plans\?plan=\$\{plan\.productId\}`/
  );
  assert.match(homePlans, /:to="plan\.detailRoute"/);
  assert.doesNotMatch(homePlans, /paymentUrl/);
  // 支付必须留在本应用内：不再维护面向酷播云支付文档的外部套餐 id 映射
  assert.doesNotMatch(
    onlyCode(detailPage),
    /EXTERNAL_PACKAGE_IDS|buildPaymentDocumentUrl|externalPayment|paymentUrl/
  );
  assert.match(detailPage, /startStripePackageCheckout\(productId\)/);
  assert.match(detailPage, /buyProductId/);
  assert.match(detailPage, /path: \'\/login\', query: \{ productId: String\(productId\) \}/);
  assert.doesNotMatch(
    homePlans,
    /hasUser\s*\?\s*'\/secure\/account-info'\s*:\s*'\/login'/
  );
});
