/**
 * Material selector first-column header must fit Spanish "Seleccionar"
 * without overlapping "Recurso".
 * Run: timeout 20s node --test --test-timeout=10000 tests/material-selector-dialog-header-width.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(
  join(root, 'src/pages/material/components/material-selector-dialog.vue'),
  'utf8'
);
const es = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/es_ES.json'), 'utf8')
);

test('selector first column is wide enough for Spanish header', () => {
  const match = src.match(
    /pwc-table-column\s+width="(\d+)"[\s\S]{0,400}selector_col_select/
  );
  assert.ok(match, 'select column width + selector_col_select header');
  assert.ok(
    Number(match[1]) >= 100,
    `select column width ${match[1]} should be >= 100 for Seleccionar`
  );
});

test('Spanish select/resource headers are distinct and not Chinese', () => {
  const select = es.material_page.selector_col_select;
  const resource = es.material_page.col_material_info;
  assert.equal(select, 'Seleccionar');
  assert.equal(resource, 'Recurso');
  assert.doesNotMatch(select, /[\u4e00-\u9fff]/);
  assert.doesNotMatch(resource, /[\u4e00-\u9fff]/);
});

test('table header CSS clips overflow so columns cannot paint over each other', () => {
  assert.match(src, /:deep\(th\)[\s\S]{0,80}overflow:\s*hidden/);
});
