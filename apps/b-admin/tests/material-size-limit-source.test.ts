/**
 * R-F2 验收契约测试（admin 侧）—— 素材大小上限的「服务端优先、本地兜底」。
 *
 * 契约来源：docs/execution-plan.md 末尾「## 评审修复（R-F2，2026-10-08，Operator 圈定）」（唯一真源）：
 *   - `GET /cos/get-meterial-credential` 支持可选 `type`（image/audio/pdf），传了就下发 `maxFileSize`；
 *   - admin 上传弹窗 / 替换弹窗都**优先用服务端 maxFileSize**，本地 `MATERIAL_SIZE_LIMITS`
 *     只作兜底（后端未升级时不至于无校验）；
 *   - 不新增接口、不改既有必填参数。
 *
 * 断言口径：本文件属「源码级契约」——素材大小上限来自服务端这一行为在 SFC 里没有纯函数形态，
 * 只能锁「弹窗消费了凭证响应里的 maxFileSize（serverMaxFileSize / credential.maxFileSize），
 * 且本地常量处于兜底位置（前置有服务端值检查）」。
 * 兼容两种常见写法：`server ?? LOCAL` / `server || LOCAL`，以及
 * `if (server > 0) return server; return LOCAL` 的早返回式。不断言具体变量名/写法。
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const read = (relativePath: string) =>
  readFileSync(join(repoRoot, relativePath), 'utf8');

const API_SOURCE = 'src/apis/material.ts';
const TYPES_SOURCE = 'src/types/material.ts';
const REPLACE_DIALOG =
  'src/pages/material/components/material-replace-dialog.vue';
const UPLOAD_DIALOG =
  'src/pages/material/components/material-upload-dialog.vue';

/**
 * 「服务端来源」的 maxFileSize：`serverMaxFileSize` 这类显式命名，或 `credential.maxFileSize` 属性读取。
 * 刻意不接受裸 `maxFileSize` —— 否则 `const maxFileSize = computed(... MATERIAL_SIZE_LIMITS ...)`
 * 会因为自身变量名而假通过。
 */
const SERVER_PROVENANCE =
  /(?:server_?max_?file_?size|credential\s*(?:\?\.)?\s*\.?\s*max_?file_?size)/i;
/** 兜底运算符或早返回式守卫 */
const FALLBACK_GUARD = /(?:\?\?|\|\||if\s*\(|return\s+[^;]*max_?file_?size)/i;

/** 去掉 import 语句，避免把 `import { MATERIAL_SIZE_LIMITS }` 当成兜底用法 */
const stripImports = (source: string) =>
  source.replace(/import[\s\S]*?from\s+['"][^'"]+['"];?/g, '');

/** 本地常量只出现在「前置有服务端 maxFileSize 的兜底窗口」里，不得单独当权威 */
const localLimitsAreFallbackOnly = (source: string) => {
  const body = stripImports(source);
  const localLimit = /MATERIAL_SIZE_LIMITS/g;
  let match: RegExpExecArray | null;
  while ((match = localLimit.exec(body)) !== null) {
    const before = body.slice(Math.max(0, match.index - 400), match.index);
    if (!SERVER_PROVENANCE.test(before)) {
      return false;
    }
    if (!FALLBACK_GUARD.test(before)) {
      return false;
    }
  }
  return true;
};

/** 兜底逻辑放进 src/utils 共享函数也算通过（`server ?? LOCAL` / `server || LOCAL`） */
const hasServerFirstFallback = (source: string) =>
  /max_?file_?size[\s\S]{0,300}(?:\?\?|\|\|)[\s\S]{0,300}MATERIAL_SIZE_LIMITS/i.test(
    source
  ) ||
  /MATERIAL_SIZE_LIMITS[\s\S]{0,300}(?:\?\?|\|\|)[\s\S]{0,300}max_?file_?size/i.test(
    source
  );

const sharedUtilsWithFallback = (): string[] =>
  readdirSync(join(repoRoot, 'src/utils'))
    .filter((file) => /\.(ts|js)$/.test(file))
    .filter((file) =>
      hasServerFirstFallback(
        readFileSync(join(repoRoot, 'src/utils', file), 'utf8')
      )
    )
    .map((file) => file.replace(/\.(ts|js)$/, ''));

const prefersServerLimit = (dialogSource: string, shared: string[]) => {
  const reachedViaShared = shared.some((name) =>
    new RegExp(name).test(dialogSource)
  );
  return (
    (SERVER_PROVENANCE.test(dialogSource) || reachedViaShared) &&
    localLimitsAreFallbackOnly(dialogSource)
  );
};

/** 拉凭证时确实带了 `type`（内联对象 / 命名 query 两种写法都认） */
const requestsTypedCredential = (source: string) => {
  if (/getMaterialCredentialApi\s*\(\s*\{[\s\S]{0,200}?\btype\b/.test(source)) {
    return true;
  }
  const call =
    /getMaterialCredentialApi\s*\(\s*([A-Za-z_$][\w$]*)\s*(?:\(\s*\))?\s*\)/.exec(
      source
    );
  if (!call) {
    return false;
  }
  const argName = call[1];
  const declaration = new RegExp(
    `(?:function\\s+${argName}\\b|const\\s+${argName}\\b)`
  ).exec(source);
  if (!declaration) {
    return false;
  }
  const body = source.slice(declaration.index, declaration.index + 600);
  return /\btype\s*:/.test(body);
};

test('凭证接口支持可选 type（服务端据此下发 maxFileSize）', () => {
  const source = read(API_SOURCE);
  const block = source.match(
    /export type GetMaterialCredentialQuery = \{[\s\S]*?\};/
  );
  assert.ok(block, 'must declare GetMaterialCredentialQuery');
  assert.match(
    block![0],
    /\btype\??\s*:/,
    'GetMaterialCredentialQuery must accept optional type'
  );
  for (const type of ['image', 'audio', 'pdf']) {
    assert.ok(
      block![0].includes(type),
      `type union must include ${type} (got: ${block![0]})`
    );
  }
});

test('素材上传凭证类型声明 maxFileSize（服务端下发上限的载体）', () => {
  const source = read(TYPES_SOURCE);
  const block = source.match(
    /export interface MaterialUploadCredential \{[\s\S]*?\}/
  );
  assert.ok(block, 'must declare MaterialUploadCredential');
  assert.match(
    block![0],
    /maxFileSize/,
    'MaterialUploadCredential must carry maxFileSize from server'
  );
});

test('本地 MATERIAL_SIZE_LIMITS 仍保留为兜底（后端未升级时不至于无校验）', () => {
  const source = read(TYPES_SOURCE);
  assert.match(source, /export const MATERIAL_SIZE_LIMITS\b/);
});

test('上传弹窗：拉凭证带 type，且服务端 maxFileSize 优先、本地常量仅兜底', () => {
  const source = read(UPLOAD_DIALOG);
  assert.ok(
    requestsTypedCredential(source),
    'upload dialog must request the credential with a type so server returns maxFileSize'
  );
  assert.ok(
    prefersServerLimit(source, sharedUtilsWithFallback()),
    'upload dialog must prefer server maxFileSize and keep MATERIAL_SIZE_LIMITS only as fallback'
  );
});

test('替换弹窗：服务端 maxFileSize 优先、本地常量仅兜底', () => {
  const source = read(REPLACE_DIALOG);
  assert.ok(
    prefersServerLimit(source, sharedUtilsWithFallback()),
    'replace dialog must prefer server maxFileSize and keep MATERIAL_SIZE_LIMITS only as fallback'
  );
});
