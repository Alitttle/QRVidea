import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const editVuePath = resolve(root, 'src/pages/video-column/edit.vue');
const addContentDialogPath = resolve(
  root,
  'src/pages/user-video-category/add-content-dialog.vue'
);

test('video column edit uses material video picker dialog', () => {
  const source = readFileSync(editVuePath, 'utf8');

  assert.match(source, /<add-content-dialog[\s\S]*mode="pick-videos"/);
  assert.match(source, /@pick-videos="handleVideoSelect"/);
  assert.match(
    source,
    /import AddContentDialog,[\s\S]*from ['"]@\/pages\/user-video-category\/add-content-dialog\.vue['"]/
  );
});

test('add-content-dialog supports pick-videos mode', () => {
  const source = readFileSync(addContentDialogPath, 'utf8');

  assert.match(
    source,
    /mode\?: 'add-to-category' \| 'pick-link' \| 'pick-videos'/
  );
  assert.match(
    source,
    /\(e: 'pick-videos', payload: AddContentPickVideosPayload\): void;/
  );
  assert.match(source, /if \(props\.mode === 'pick-videos'\)/);
});

test('add-content-dialog pick-videos mode hides non-video tabs (material/column/form)', () => {
  const source = readFileSync(addContentDialogPath, 'utf8');
  assert.match(source, /isPickVideosMode/);
  assert.match(source, /effectiveShowMaterialTabs/);
  assert.match(source, /showContentTabsBar/);
});
