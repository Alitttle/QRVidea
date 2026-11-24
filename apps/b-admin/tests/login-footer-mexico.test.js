/**
 * QRVidea Mexico: login/auth footers must not show China ICP / public-security filings.
 *
 * Run: node --test --test-timeout=10000 tests/login-footer-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const loginPageFile = path.join(process.cwd(), 'src/pages/login.vue');
const authShellFile = path.join(
  process.cwd(),
  'src/pages/auth/auth-page-shell.vue'
);

const BEIAN_MARKERS = [
  'beian.miit.gov.cn',
  'beian.gov.cn',
  'footer_icp',
  'footer_beian'
];

const AGREEMENT_MARKERS = [
  'p-agreement',
  'agreement_prefix_login',
  'agreement_terms',
  'agreement_privacy',
  'cuplayer.com/agreement/index.html',
  'cuplayer.com/agreement/policy.html'
];

test('login page footer omits China regulatory filing links for Mexico', () => {
  const src = fs.readFileSync(loginPageFile, 'utf8');
  for (const marker of BEIAN_MARKERS) {
    assert.doesNotMatch(src, new RegExp(marker));
  }
  assert.match(src, /footer_powered/);
});

test('login page omits service agreement notice for Mexico', () => {
  const src = fs.readFileSync(loginPageFile, 'utf8');
  for (const marker of AGREEMENT_MARKERS) {
    assert.doesNotMatch(src, new RegExp(marker));
  }
});

test('auth page shell footer omits China regulatory filing links for Mexico', () => {
  const src = fs.readFileSync(authShellFile, 'utf8');
  for (const marker of BEIAN_MARKERS) {
    assert.doesNotMatch(src, new RegExp(marker));
  }
  assert.match(src, /footer_powered/);
});
