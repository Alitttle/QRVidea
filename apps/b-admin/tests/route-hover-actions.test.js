import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const sourcePath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/plugins/route-hover-actions.ts'
);
const editorSourcePath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/editor.vue'
);

const source = fs.readFileSync(sourcePath, 'utf8');
const editorSource = fs.readFileSync(editorSourcePath, 'utf8');

test('route hover action buttons are recreated before append', () => {
  assert.match(
    source,
    /actionsBar\.querySelector\('\.cp-route-link-entry'\)\?\.remove\(\)/
  );
  assert.match(
    source,
    /actionsBar\.querySelector\('\.cp-route-copy-entry'\)\?\.remove\(\)/
  );
  assert.match(
    source,
    /actionsBar\.querySelector\('\.cp-route-more-entry'\)\?\.remove\(\)/
  );
});

test('route hover more menu buttons are recreated before append', () => {
  assert.match(
    source,
    /moreMenu\.querySelector\('\.cp-route-delete-entry'\)\?\.remove\(\)/
  );
  assert.match(
    source,
    /moreMenu\.querySelector\('\.cp-route-up-entry'\)\?\.remove\(\)/
  );
  assert.match(
    source,
    /moreMenu\.querySelector\('\.cp-route-down-entry'\)\?\.remove\(\)/
  );
});

test('editor rebinds route hover actions after rich text editing', () => {
  assert.match(editorSource, /ed\.on\('rte:disable'/);
  assert.match(editorSource, /bindRouteHoverEntry\(\)/);
});
