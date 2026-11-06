import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test(
  'account_upgrade i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'account_upgrade.page_title',
      'account_upgrade.plan_standard',
      'account_upgrade.popovers.pio_storage',
      'account_upgrade.btn_buy',
      'account_upgrade.intro_pay_stripe'
    ];
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of keyPaths) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(value, keyPath);
      }
    }
  }
);

test(
  'account_upgrade intro uses Stripe-only payment copy',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
    const deprecatedKeys = [
      'intro_pay_1',
      'intro_pay_2',
      'intro_pay_3',
      'intro_sep'
    ];
    const bannedFragments = [
      '公对公',
      '公對公',
      '微信',
      '支付宝',
      '支付寶',
      'WeChat',
      'Alipay',
      'bank transfer',
      'transferencia bancaria',
      '銀行振込',
      '법인 계좌'
    ];

    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as {
        account_upgrade: Record<string, string>;
      };
      const upgrade = json.account_upgrade;

      assert.equal(upgrade.intro_pay_stripe, 'Stripe');

      for (const key of deprecatedKeys) {
        assert.equal(
          upgrade[key],
          undefined,
          `${locale} must not define account_upgrade.${key}`
        );
      }

      const introText = [
        upgrade.intro_2a,
        upgrade.intro_pay_stripe,
        upgrade.intro_2b
      ].join('');

      for (const fragment of bannedFragments) {
        assert.ok(
          !introText.includes(fragment),
          `${locale} intro must not mention "${fragment}"`
        );
      }
    }
  }
);
