/**
 * 仅发布须用无日期目录的 STS，否则次日发布会落到新日期前缀下，二维码链接无法覆盖同一份 HTML。
 * 草稿 / 预览保存使用默认含日期的目录。
 * Run: node --test tests/custom-page-oss-credential-hasdate.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ossTsPath = join(
  __dirname,
  '../src/pages/custom-page/tools/custom-page-oss.ts'
);

test('only publish uses hasDate N; draft and preview use default credential', () => {
  const src = fs.readFileSync(ossTsPath, 'utf8');
  const publishCalls =
    src.match(
      /getMaterialCredentialApi\s*\(\s*publishMaterialCredentialQuery\s*\)/g
    ) || [];
  assert.equal(
    publishCalls.length,
    1,
    'uploadPublishedHtmlToOss only: stable dir for index.html'
  );
  const defaultCalls = src.match(/getMaterialCredentialApi\s*\(\s*\)/g) || [];
  assert.equal(
    defaultCalls.length,
    2,
    'uploadDraftToOss and uploadDraftPreviewToOss use default (dated) dir'
  );
  assert.match(
    src,
    /const\s+publishMaterialCredentialQuery\s*=\s*\{\s*hasDate:\s*'N'\s+as\s+const\s*\}/,
    'publish query must pin hasDate to N'
  );
});
