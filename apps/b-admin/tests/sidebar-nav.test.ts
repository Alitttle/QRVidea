import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSidebarNavItems,
  resolveMenuActiveKey
} from '../src/layout/components/app-nav-bar/sidebar-nav.ts';

const t = (key: string) => key;

test('resolveMenuActiveKey maps edit path to manage', () => {
  assert.equal(
    resolveMenuActiveKey('/secure/custom-page/edit/abc'),
    '/secure/custom-page'
  );
  assert.equal(
    resolveMenuActiveKey('/secure/custom-page/create'),
    '/secure/custom-page/create'
  );
  assert.equal(
    resolveMenuActiveKey('/secure/custom-page'),
    '/secure/custom-page'
  );
});

test('buildSidebarNavItems: Super QR children paths', () => {
  const items = buildSidebarNavItems(t);
  const superQr = items.find((i) => i.path === '/secure/custom-page');
  assert.ok(superQr);
  assert.equal(superQr.isBeta, true);
  assert.deepEqual(
    (superQr.children || []).map((c) => c.path),
    ['/secure/custom-page/create', '/secure/custom-page']
  );
  assert.ok(
    (superQr.children || []).every((c) => !c.isBeta),
    'Beta only on Super QR group, not children'
  );
});

test('buildSidebarNavItems hides custom domain for Mexico', () => {
  const items = buildSidebarNavItems(t);
  const account = items.find((i) => i.path === '/account');
  assert.ok(account);
  const paths = (account.children || []).map((c) => c.path);
  assert.equal(paths.includes('/secure/custom-domain'), false);
  assert.deepEqual(paths, [
    '/secure/account-info',
    '/secure/sub-accounts',
    '/secure/change-password'
  ]);
  const titles = JSON.stringify(items);
  assert.equal(titles.includes('nav_sidebar.custom_domain'), false);
});

test('buildSidebarNavItems: video group order', () => {
  const items = buildSidebarNavItems(t);
  const video = items.find((i) => i.path === '/secure');
  assert.ok(video);
  assert.deepEqual(
    (video.children || []).map((c) => c.path),
    [
      '/secure/video',
      '/secure/video-column',
      '/secure/album',
      '/secure/user-video-category',
      '/secure/video-recycle-bin'
    ]
  );
  assert.equal(video.children?.[1]?.isNew, true);
});
