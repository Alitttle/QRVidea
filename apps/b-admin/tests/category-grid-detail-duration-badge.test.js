/**
 * Ensures video list rows anchor the duration badge to the card (not viewport),
 * independent of hover transform.
 * Run: node --test tests/category-grid-detail-duration-badge.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('video cp-detail-item positions duration badge on the list card', () => {
  const filePath = path.join(
    __dirname,
    '../src/pages/custom-page/plugins/category-grid-detail.ts'
  );
  const src = fs.readFileSync(filePath, 'utf8');
  const start = src.indexOf('cp-detail-item cp-detail-video');
  const end = src.indexOf('function renderColumnItemHTML');
  assert.ok(
    start !== -1 && end !== -1 && start < end,
    'slice renderVideoItemHTML'
  );
  const videoFnSlice = src.slice(start, end);
  assert.match(
    videoFnSlice,
    /cp-detail-item cp-detail-video[\s\S]*?style="\s*\n\s*position:\s*relative;/,
    'list row must be the containing block for the duration label'
  );
  assert.ok(
    videoFnSlice.includes(
      '${duration ? `<div style="position: absolute; bottom: 4px; right: 4px;'
    ),
    'duration overlay should be a card-level sibling (not inside overflow:hidden thumb)'
  );
});
