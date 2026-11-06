import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();

test('collection-detail route enables dynamic breadcrumb override', () => {
  const routerFile = fs.readFileSync(
    path.join(projectRoot, 'src/router/index.ts'),
    'utf8'
  );

  assert.match(
    routerFile,
    /path:\s*'user-messages\/collection-detail\/:id'[\s\S]*?useDynamicBreadcrumb:\s*true/
  );
});

test('user detail forwards source and viewerId when opening collection detail', () => {
  const userDetailFile = fs.readFileSync(
    path.join(projectRoot, 'src/pages/user/user-detail.vue'),
    'utf8'
  );

  assert.match(userDetailFile, /from:\s*'user-detail'/);
  assert.match(userDetailFile, /viewerId:\s*String\(viewerId\)/);
});

test('collection detail applies breadcrumb override for user-detail source', () => {
  const collectionDetailFile = fs.readFileSync(
    path.join(projectRoot, 'src/pages/user-messages/collection-detail.vue'),
    'utf8'
  );

  assert.match(collectionDetailFile, /from === 'user-detail' && viewerId/);
  assert.match(collectionDetailFile, /setBreadcrumbPrefixsOverride\(\[/);
  assert.match(
    collectionDetailFile,
    /onBeforeUnmount\(\(\) => \{\s*commonStore\.setBreadcrumbPrefixsOverride\(null\);/s
  );
});

test('template detail forwards source and templateId when opening collection detail', () => {
  const templateDetailFile = fs.readFileSync(
    path.join(projectRoot, 'src/pages/user-messages/detail.vue'),
    'utf8'
  );

  assert.match(templateDetailFile, /from:\s*'template-detail'/);
  assert.match(templateDetailFile, /templateId:\s*String\(templateId\.value\)/);
});

test('collection detail syncs record id from route (computed + watch)', () => {
  const collectionDetailFile = fs.readFileSync(
    path.join(projectRoot, 'src/pages/user-messages/collection-detail.vue'),
    'utf8'
  );

  assert.match(collectionDetailFile, /const\s+recordId\s*=\s*computed\(/);
  assert.match(collectionDetailFile, /watch\([\s\S]*immediate:\s*true/s);
});

test('collection detail handles template-detail breadcrumb chain', () => {
  const collectionDetailFile = fs.readFileSync(
    path.join(projectRoot, 'src/pages/user-messages/collection-detail.vue'),
    'utf8'
  );

  assert.match(
    collectionDetailFile,
    /from === 'template-detail' && templateId/
  );
  assert.match(
    collectionDetailFile,
    /crumb_collection_detail[\s\S]*?`\/secure\/user-messages\/detail\/\$\{templateId\}`/
  );
});
