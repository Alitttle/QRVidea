/**
 * #23526 验收契约测试 —— 替换弹窗的「类型 / 扩展名」校验（admin 纯逻辑）
 *
 * 契约来源：docs/execution-plan.md §6.2 + CONTEXT.md D3（唯一真源）：
 *   - 仅 `pdf` / `audio` / `image` 可替换（`video` 走安全视频已有「视频替换」）；
 *   - 必须**同扩展名**（服务端也会校验；前端先拦，避免白传一次）。
 *
 * 本轮约定的可测性接口：新增 `src/utils/materialReplace.ts` 并导出
 *   - `MATERIAL_REPLACE_TYPES`
 *   - `isMaterialReplaceSupportedType(type)`
 *   - `getMaterialFileExtension(filename)`
 *   - `validateMaterialReplaceFile({ type, originalFilename, nextFilename })`
 *     → `{ ok: true }` | `{ ok: false, reason: 'unsupported_type' | 'extension_mismatch' }`
 *
 * 说明：该接口是 admin 侧唯一的替换校验真源（弹窗与列表动作都调它），
 * 便于单测覆盖而不依赖 Vue 组件运行时。
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MATERIAL_REPLACE_TYPES,
  getMaterialFileExtension,
  isMaterialReplaceSupportedType,
  validateMaterialReplaceFile
} from '../src/utils/materialReplace.ts';

test('可替换类型只有 pdf/audio/image，video 明确排除（D1 视频走安全视频替换）', () => {
  assert.deepEqual([...MATERIAL_REPLACE_TYPES], ['pdf', 'audio', 'image']);
  for (const type of ['pdf', 'audio', 'image']) {
    assert.equal(isMaterialReplaceSupportedType(type), true, type);
  }
  for (const type of ['video', 'html', '', null, undefined, 'PDF']) {
    // 类型判定按后端枚举小写，不做大小写宽松（类型是服务端枚举，不是用户输入）
    assert.equal(
      isMaterialReplaceSupportedType(type as never),
      false,
      String(type)
    );
  }
});

test('getMaterialFileExtension：取最后一段扩展名，统一小写', () => {
  assert.equal(getMaterialFileExtension('a.pdf'), 'pdf');
  assert.equal(getMaterialFileExtension('my.report.v2.PDF'), 'pdf');
  assert.equal(getMaterialFileExtension('音频.MP3'), 'mp3');
  assert.equal(getMaterialFileExtension('noext'), '');
  assert.equal(getMaterialFileExtension('trailing.'), '');
});

test('同类型同扩展名 → 允许替换', () => {
  for (const type of ['pdf', 'audio', 'image']) {
    assert.deepEqual(
      validateMaterialReplaceFile({
        type,
        originalFilename: `old.${type}`,
        nextFilename: `new.${type}`
      }),
      { ok: true }
    );
  }
});

test('扩展名大小写不同视为同扩展名（PDF / pdf）', () => {
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'pdf',
      originalFilename: 'old.pdf',
      nextFilename: 'new.PDF'
    }),
    { ok: true }
  );
});

test('多段文件名只比较最后一段扩展名', () => {
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'pdf',
      originalFilename: '2026.Q1.report.pdf',
      nextFilename: 'new.pdf'
    }),
    { ok: true }
  );
});

test('扩展名不一致 → extension_mismatch，且不给出可提交状态', () => {
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'pdf',
      originalFilename: 'old.pdf',
      nextFilename: 'new.docx'
    }),
    { ok: false, reason: 'extension_mismatch' }
  );
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'image',
      originalFilename: 'old.png',
      nextFilename: 'new.jpg'
    }),
    { ok: false, reason: 'extension_mismatch' }
  );
});

test('缺扩展名/只有扩展名一边为空 → extension_mismatch', () => {
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'pdf',
      originalFilename: 'old.pdf',
      nextFilename: 'new'
    }),
    { ok: false, reason: 'extension_mismatch' }
  );
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'pdf',
      originalFilename: 'old',
      nextFilename: 'new.pdf'
    }),
    { ok: false, reason: 'extension_mismatch' }
  );
});

test('video / 未知类型 → unsupported_type（优先于扩展名判断）', () => {
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'video',
      originalFilename: 'old.mp4',
      nextFilename: 'new.mp4'
    }),
    { ok: false, reason: 'unsupported_type' }
  );
  assert.deepEqual(
    validateMaterialReplaceFile({
      type: 'html',
      originalFilename: 'old.html',
      nextFilename: 'new.html'
    }),
    { ok: false, reason: 'unsupported_type' }
  );
});
