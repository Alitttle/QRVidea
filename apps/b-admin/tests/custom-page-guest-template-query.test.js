/**
 * Run: node --experimental-strip-types --test tests/custom-page-guest-template-query.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  GUEST_BRAND_LOGO_URL,
  buildGuestCustomPageCreateHref,
  getPageTemplateById,
  parseTemplateIdFromRouteQuery
} from '../src/pages/custom-page/tools/guest-template-from-query.ts';

test('guest editor brand logo uses own assets', () => {
  assert.equal(GUEST_BRAND_LOGO_URL, '/images/image.png');
  assert.doesNotMatch(GUEST_BRAND_LOGO_URL, /cuplayer/i);
});

test('parseTemplateIdFromRouteQuery reads templateid and templateId', () => {
  assert.equal(
    parseTemplateIdFromRouteQuery({ templateid: 'util-product-manual' }),
    'util-product-manual'
  );
  assert.equal(
    parseTemplateIdFromRouteQuery({ templateId: 'topic-installation-guide' }),
    'topic-installation-guide'
  );
  assert.equal(parseTemplateIdFromRouteQuery({ templateid: ['lp-a', 'lp-b'] }), 'lp-a');
  assert.equal(parseTemplateIdFromRouteQuery({ templateid: '  x  ' }), 'x');
  assert.equal(parseTemplateIdFromRouteQuery({}), '');
});

test('buildGuestCustomPageCreateHref stays on the in-app guest create route', () => {
  assert.equal(
    buildGuestCustomPageCreateHref('util-product-manual'),
    '#/custom-page-public/create?templateid=util-product-manual'
  );
  assert.equal(buildGuestCustomPageCreateHref('  '), '#/custom-page-public/create');
});

test('getPageTemplateById resolves shipped templates only', () => {
  assert.equal(getPageTemplateById('util-product-manual').id, 'util-product-manual');
  assert.equal(getPageTemplateById('  '), undefined);
  assert.equal(getPageTemplateById('no-such-template'), undefined);
});

test('guest editor keeps navigation in-product without a brand logo jump', () => {
  const editorSource = readFileSync(
    join(
      dirname(fileURLToPath(import.meta.url)),
      '../src/pages/custom-page/editor.vue'
    ),
    'utf8'
  );
  assert.doesNotMatch(editorSource, /GUEST_BRAND_LOGO_URL/);
  assert.doesNotMatch(editorSource, /class="editor-guest-brand"/);
  assert.match(
    editorSource,
    /class="header-left"[\s\S]{0,240}class="editor-back-link"[\s\S]{0,120}\/solutions\/demo\/pages\/templates/
  );
  assert.doesNotMatch(editorSource, /develop-3-v\.cuplayer\.com/);
});
