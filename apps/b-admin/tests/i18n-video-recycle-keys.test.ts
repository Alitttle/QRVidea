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
    if (
      result &&
      typeof result === 'object' &&
      result !== null &&
      key in result
    ) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test(
  'locale JSON contains video_list.recycle_* strings (en_US / zh_CN)',
  { timeout: 5000 },
  () => {
    const enPath = join(__dirname, '../src/intl/locales/en_US.json');
    const zhPath = join(__dirname, '../src/intl/locales/zh_CN.json');
    const enUS = JSON.parse(readFileSync(enPath, 'utf8')) as Record<
      string,
      unknown
    >;
    const zhCN = JSON.parse(readFileSync(zhPath, 'utf8')) as Record<
      string,
      unknown
    >;
    assert.equal(
      getNestedValue(enUS, 'video_list.recycle_list_title'),
      'Video trash'
    );
    assert.equal(
      getNestedValue(zhCN, 'video_list.recycle_list_title'),
      '视频回收站'
    );
    assert.equal(getNestedValue(enUS, 'video_list.recycle_restore'), 'Restore');
  }
);
