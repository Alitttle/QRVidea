/**
 * Run: node --test tests/custom-domain-delete-confirm.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const vuePath = join(__dirname, '../src/pages/account/custom-domain.vue');
const source = readFileSync(vuePath, 'utf8');

test('custom domain delete opens confirm dialog before API call', () => {
  assert.match(source, /showDeleteConfirmDialog/);
  assert.match(source, /openDeleteConfirmDialog/);
  assert.match(source, /@click="openDeleteConfirmDialog"/);
  assert.match(source, /@click="confirmDelete"/);
  assert.doesNotMatch(source, /@click="handleDelete"/);
});

test('custom domain page supports toggling custom cert option', () => {
  assert.match(source, /SHOW_CUSTOM_DOMAIN_CUSTOM_CERT\s*=\s*true/);
  assert.match(source, /v-if="showCustomCertOption"/);
  assert.match(source, /showCustomCertOption && form\.certType === 'custom'/);
});
