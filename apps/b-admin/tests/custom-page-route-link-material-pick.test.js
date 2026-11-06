import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const dialogPath = path.resolve(
  process.cwd(),
  'src/pages/user-video-category/add-content-dialog.vue'
);
const editorPath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/editor.vue'
);

const dialogSource = fs.readFileSync(dialogPath, 'utf8');
const editorSource = fs.readFileSync(editorPath, 'utf8');

test('pick-link payload supports material url', () => {
  assert.match(dialogSource, /type: 'material'/);
  assert.match(dialogSource, /materialType: 'pdf' \| 'audio'/);
  assert.match(dialogSource, /url: string/);
});

test('route link picker writes material url directly', () => {
  assert.match(editorSource, /payload\.type === 'column'/);
  assert.match(editorSource, /: payload\.url/);
});
