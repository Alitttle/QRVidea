import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function readLocale(name: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function getTipsDesc2(locale: string): string {
  const json = readLocale(locale);
  const page = json.video_column_page as Record<string, unknown> | undefined;
  return typeof page?.tips_desc_2 === 'string' ? page.tips_desc_2 : '';
}

test(
  'Mexico column limits copy matches sold plans, not China 5-tier names',
  { timeout: 8000 },
  () => {
    const zh = getTipsDesc2('zh_CN');
    assert.match(zh, /免费版专栏数 1 个/);
    assert.match(zh, /标准版专栏数 30 个/);
    assert.match(zh, /豪华版专栏数 100 个/);
    assert.doesNotMatch(zh, /专业版|经典版|先锋版|企业版/);

    const es = getTipsDesc2('es_ES');
    assert.match(es, /Gratis 1/);
    assert.match(es, /Estándar 30/);
    assert.match(es, /Premium 100/);
    assert.doesNotMatch(es, /Profesional|Clásico|Pioneer|Empresa/);

    const en = getTipsDesc2('en_US');
    assert.match(en, /Free 1/);
    assert.match(en, /Standard 30/);
    assert.match(en, /Premium 100/);
    assert.doesNotMatch(en, /Professional|Classic|Pioneer|Enterprise/);
  }
);

test(
  'column empty-state upgrade link stays in QRVidea console',
  { timeout: 5000 },
  () => {
    const vue = readFileSync(
      join(__dirname, '../src/pages/video-column/index.vue'),
      'utf8'
    );
    assert.match(vue, /href="#\/solutions\/plans"/);
    assert.doesNotMatch(vue, /cuplayer\.com\/price/);
  }
);
