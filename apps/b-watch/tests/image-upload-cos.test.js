/**
 * ImageUpload：云端走腾讯云 COS；私有化 RustFS 走 S3 PUT，勿静态引入 COS SDK。
 * Run: node --test --test-timeout=10000 tests/image-upload-cos.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(
  path.join(root, 'components/pwc/ImageUpload.vue'),
  'utf8',
)

test('ImageUpload does not statically import cos-js-sdk-v5', () => {
  assert.doesNotMatch(source, /^import COS from ['"]cos-js-sdk-v5['"]/m)
  assert.doesNotMatch(source, /^import .* from ['"]cos-js-sdk-v5['"]/m)
})

test('ImageUpload branches RustFS before dynamic COS import', () => {
  assert.match(source, /isRustfsUploadCredential/)
  assert.match(source, /uploadFileToRustfs/)
  assert.match(source, /await import\(['"]cos-js-sdk-v5['"]\)/)
  const rustfsIdx = source.indexOf('isRustfsUploadCredential')
  const cosImportIdx = source.indexOf("await import('cos-js-sdk-v5')")
  assert.ok(rustfsIdx > 0)
  assert.ok(cosImportIdx > rustfsIdx)
})

test('ImageUpload does not use ali-oss', () => {
  assert.doesNotMatch(source, /ali-oss/)
})
