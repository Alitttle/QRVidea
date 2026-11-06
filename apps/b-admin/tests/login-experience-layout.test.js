import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), 'utf8');

test('login and register share a richer branded layout', () => {
  const login = read('src/pages/login.vue');

  assert.match(login, /class="c-main__left"/);
  assert.match(login, /home_page\.hero_title/);
  assert.match(login, /home_page\.signal_content/);
  assert.match(login, /home_page\.signal_audience/);
  assert.match(login, /home_page\.signal_insight/);
  assert.match(login, /\.c-main__left \{/);
  assert.match(login, /grid-template-columns:/);
});

test('login and register expose a stable back-home action', () => {
  const login = read('src/pages/login.vue');

  assert.match(login, /class="c-header__home"/);
  assert.match(login, /to="\/"/);
  assert.match(login, /common_nav\.back_home/);
  assert.match(login, /@media \(width <= 900px\)/);
  assert.match(login, /@media \(width <= 760px\)/);
});

test('duplicate top statistics shortcut is removed from desktop and mobile', () => {
  const topNav = read('src/layout/components/top-nav-bar.vue');
  const headerNav = read('src/layout/components/app-header-nav.vue');

  assert.doesNotMatch(topNav, /to="\/secure\/statistics"/);
  assert.doesNotMatch(topNav, /showStatistics/);
  assert.doesNotMatch(headerNav, /navigateFromMobile\('\/secure\/statistics'\)/);
  assert.doesNotMatch(headerNav, /showStatistics/);
});
