import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(
  join(__dirname, '../src/pages/secure-video/qr-code/index.vue'),
  'utf8'
);

test('QR preview displays the link with a styled copy button', () => {
  assert.match(source, /class="qr-link-card"/);
  assert.match(source, /class="copy-link-btn"/);
  assert.match(source, /:href="props\.url"/);
  assert.match(source, /t\('qr_code_dialog\.copy_link'\)/);
});

test('copying the QR link uses the shared clipboard helper and toast feedback', () => {
  assert.match(source, /copyTextToClipboard\(props\.url\)/);
  assert.match(source, /Toast\.success\(t\('qr_code_dialog\.toast_copy_success'\)\)/);
  assert.match(source, /Toast\.error\(t\('qr_code_dialog\.toast_copy_failed'\)\)/);
});
