/**
 * Run: node --experimental-strip-types --test tests/expand-content-preset-placeholders.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildContentPresetLlmCatalog,
  expandContentPresetPlaceholders
} from '../src/pages/custom-page/tools/expand-content-preset-placeholders.ts';

test('buildContentPresetLlmCatalog maps id and previewText only', () => {
  const catalog = buildContentPresetLlmCatalog([
    { id: 'a', previewText: 'one', html: '<x>' },
    { id: 'b', previewText: 'two', html: '<y>' }
  ]);
  assert.deepEqual(catalog, [
    { id: 'a', previewText: 'one' },
    { id: 'b', previewText: 'two' }
  ]);
});

test('expandContentPresetPlaceholders replaces paired tags', () => {
  const html = '<div><foo></foo></div>';
  const out = expandContentPresetPlaceholders(html, [
    { id: 'foo', html: '<section>BAR</section>' }
  ]);
  assert.equal(out, '<div><section>BAR</section></div>');
});

test('expandContentPresetPlaceholders tolerates inner whitespace', () => {
  const html = '<p><foo>  </foo></p>';
  const out = expandContentPresetPlaceholders(html, [
    { id: 'foo', html: '<span>ok</span>' }
  ]);
  assert.equal(out, '<p><span>ok</span></p>');
});

test('expandContentPresetPlaceholders is case-insensitive on id', () => {
  const html = '<Foo></Foo>';
  const out = expandContentPresetPlaceholders(html, [
    { id: 'foo', html: '<b>x</b>' }
  ]);
  assert.equal(out, '<b>x</b>');
});

test('unknown preset tags are left as-is', () => {
  const html = '<div><unknown></unknown></div>';
  const out = expandContentPresetPlaceholders(html, [
    { id: 'foo', html: '<a/>' }
  ]);
  assert.equal(out, html);
});
