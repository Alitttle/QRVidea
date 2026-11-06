import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const dialogPath = path.resolve(
  process.cwd(),
  'src/pages/user-video-category/add-content-dialog.vue'
);
const indexPath = path.resolve(
  process.cwd(),
  'src/pages/user-video-category/index.vue'
);

const dialogSource = fs.readFileSync(dialogPath, 'utf8');
const indexSource = fs.readFileSync(indexPath, 'utf8');

test('add-content-dialog exposes showMaterialTabs prop with default true', () => {
  assert.match(dialogSource, /showMaterialTabs\?: boolean/);
  assert.match(dialogSource, /showMaterialTabs:\s*true/);
});

test('content category page hides material tabs on add-content-dialog', () => {
  assert.match(indexSource, /:show-material-tabs="false"/);
});

test('goAddVideo opens upload in a new tab (resolve + window.open)', () => {
  assert.match(
    dialogSource,
    /function goAddVideo\(\) \{[\s\S]*?router\.resolve\('\/secure\/upload'\)[\s\S]*?window\.open\(href, '_blank', 'noopener,noreferrer'\)/
  );
});

test('goAddColumn opens column create in a new tab', () => {
  assert.match(
    dialogSource,
    /function goAddColumn\(\) \{[\s\S]*?router\.resolve\('\/secure\/video-column\/create'\)[\s\S]*?window\.open\(href, '_blank', 'noopener,noreferrer'\)/
  );
});

test('goAddMaterial opens material page in a new tab with query', () => {
  assert.match(
    dialogSource,
    /function goAddMaterial\(type:[\s\S]*?\) \{[\s\S]*?path: '\/secure\/material',[\s\S]*?query: \{ type \}[\s\S]*?window\.open\(href, '_blank', 'noopener,noreferrer'\)/
  );
});
