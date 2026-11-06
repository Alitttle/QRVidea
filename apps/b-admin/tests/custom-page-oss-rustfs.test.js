/**
 * 图文二维码 OSS 上传须支持私有化 RustFS，禁止对 RustFS 凭证走 cos-js-sdk。
 *
 * Run: node --test --test-timeout=10000 tests/custom-page-oss-rustfs.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('custom-page-oss routes RustFS credentials to createRustfsUploader', () => {
  const src = fs.readFileSync(
    join(__dirname, '../src/pages/custom-page/tools/custom-page-oss.ts'),
    'utf8'
  );
  assert.match(src, /isRustfsMaterialUploadCredential/);
  assert.match(src, /createRustfsUploader/);
  assert.match(src, /createCosClient/);
  assert.doesNotMatch(
    src,
    /createCosClient\(credential\);\s*\n\s*const hash/
  );
});

test('buildCosPublicUrl builds path-style RustFS URL', () => {
  const src = fs.readFileSync(
    join(__dirname, '../src/tools/cos-client.ts'),
    'utf8'
  );
  assert.match(src, /provider === 'rustfs'/);
  assert.match(src, /\$\{base\}\/\$\{credential\.bucket\}\/\$\{key\}/);
});
