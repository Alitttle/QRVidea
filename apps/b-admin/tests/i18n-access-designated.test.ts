/**
 * PQYO-23298：观看条件「指定观看」改为「授权指定观看」。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const EXPECTED: Record<string, string> = {
  zh_CN: '授权指定观看',
  zh_TW: '授權指定觀看',
  en_US: 'Authorized viewing',
  ja_JP: '承認指定視聴',
  ko_KR: '인증 지정 시청'
};

function loadAccessDesignated(locale: string): string {
  const json = JSON.parse(
    readFileSync(join(__dirname, `../src/intl/locales/${locale}.json`), 'utf8')
  ) as { video_column_create?: { access_designated?: string } };
  const value = json.video_column_create?.access_designated;
  assert.equal(typeof value, 'string', `${locale}.access_designated 缺失`);
  return value as string;
}

test('五语言观看条件选项已改为「授权指定观看」口径，不再用「指定观看」', () => {
  for (const [locale, expected] of Object.entries(EXPECTED)) {
    const value = loadAccessDesignated(locale);
    assert.equal(value, expected);
    assert.ok(!value.includes('指定观看') || value.includes('授权'));
  }
  assert.notEqual(loadAccessDesignated('zh_CN'), '指定观看');
  assert.notEqual(loadAccessDesignated('zh_TW'), '指定觀看');
});
