/**
 * M1 验收契约测试（admin 装配层）—— 素材名称长度上限 200 的「唯一真源」口径。
 *
 * 契约来源：本轮评审 M1 + Operator 明确口径（限长不由前端自写校验承担）：
 *   1. 输入侧用**组件参数**限长：列表行内改名输入框必须是 `pwc-input`
 *      且带 `:maxlength="200"`（或 `maxlength="200"`）；
 *   2. 服务端以 DTO 兜底（`ReplaceMaterialSuccessDto.fileName` / `updateMaterial` 的
 *      `title` `@MaxLength(200)`）——该契约由 node 侧测试覆盖，不在本文件重复断言。
 *   因此素材相关前端文件里**不得**再出现自写的文件名 / 标题长度判断
 *   （`isMaterialFilenameTooLong` / `MATERIAL_FILENAME_MAX_LENGTH` / `.length > 200` 等）。
 *
 * 断言口径：沿用本仓既有「源码级契约」口径——读 SFC / TS 源码锁行为结构，
 * 不与运行时渲染耦合；不断言具体变量名 / 实现写法。
 * 真实交互（输入 >200 字符被 maxlength 截停在 200）由 TestRunner 在浏览器里量。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const MATERIAL_PAGE = 'src/pages/material/index.vue';
const REPLACE_DIALOG =
  'src/pages/material/components/material-replace-dialog.vue';
const REPLACE_UTIL = 'src/utils/materialReplace.ts';

/** 素材相关前端文件：限长真源不得落在这里 */
const MATERIAL_FRONTEND_FILES = [
  REPLACE_UTIL,
  REPLACE_DIALOG,
  MATERIAL_PAGE
] as const;

const readRepo = (rel: string) => readFileSync(join(repoRoot, rel), 'utf8');

/** 取某个 class 所在 `<pwc-input ... />` 起始标签（class 必须挂在该组件上） */
const pwcInputTagByClass = (source: string, className: string): string => {
  const idx = source.indexOf(className);
  assert.notEqual(idx, -1, `未找到 ${className}`);
  const open = source.lastIndexOf('<pwc-input', idx);
  assert.notEqual(open, -1, `${className} 必须挂在 pwc-input 上`);
  const close = source.indexOf('/>', idx);
  assert.notEqual(close, -1, `${className} 的 pwc-input 标签缺少闭合`);
  return source.slice(open, close + 2);
};

/**
 * 收集「源码里赋值为 200 的命名常量」，用于识别
 * `xxx.length > MATERIAL_XXX_MAX_LENGTH` 这类**换名不改本质**的自写长度判断。
 */
const namedTwoHundredConstants = (source: string): string[] => {
  const names: string[] = [];
  for (const m of source.matchAll(
    /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*200\b/g
  )) {
    names.push(m[1]);
  }
  return names;
};

test('改名输入框：行内编辑 pwc-input 必须带 200 上限（组件参数限长）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const tag = pwcInputTagByClass(vue, 'title-rename-input');

  // 只认组件/原生属性上的 200，且值必须恰为 200（拒绝 2000 / 20 之类）
  assert.match(
    tag,
    /(?::maxlength|maxlength)\s*=\s*["']200["'](?!\d)/,
    '行内改名输入框必须由组件参数限长：pwc-input 的 `:maxlength="200"`（或 `maxlength="200"`）'
  );
});

test('替换弹窗：不得为绕过 DTO 上限而静默截断文件名，提交的仍是完整文件名', () => {
  const dialog = readRepo(REPLACE_DIALOG);

  // 不得把文件名 slice/substring/substr 到 200（既不自写校验，也不自写截断）
  assert.doesNotMatch(
    dialog,
    /\.name[\s\S]{0,40}?\.(?:slice|substring|substr)\s*\(\s*[^)]*200/,
    '替换弹窗不得把文件名静默截断到 200'
  );
  assert.doesNotMatch(
    dialog,
    /fileName\s*:\s*[^,\n]*\.(?:slice|substring|substr)\s*\(/,
    'replace-success 的 fileName 不得被截断后再提交'
  );
  // 仍然提交完整文件名（前缀匹配即可，禁止截断子串）
  assert.match(
    dialog,
    /fileName\s*:\s*[^,\n]*\.name\b/,
    'replace-success 的 fileName 必须是完整文件名（xxx.name）'
  );
});

test('素材相关前端文件：不得自写文件名 / 标题限长校验（限长只走组件参数 + 服务端 DTO）', () => {
  for (const rel of MATERIAL_FRONTEND_FILES) {
    const source = readRepo(rel);

    const forbidden: string[] = [
      'isMaterialFilenameTooLong',
      'MATERIAL_FILENAME_MAX_LENGTH',
      '\\.length\\s*>\\s*200\\b',
      '\\.length\\s*>=\\s*200\\b'
    ];

    // 换名的 200 常量比较：`xxx.length > SOME_MAX_LENGTH`（值仍是 200）
    for (const name of namedTwoHundredConstants(source)) {
      forbidden.push(`\\.length\\s*(?:>|>=)\\s*${name}\\b`);
    }

    for (const pattern of forbidden) {
      assert.doesNotMatch(
        source,
        new RegExp(pattern),
        `${rel} 不得自写文件名/标题长度校验（命中 /${pattern}/）。` +
          '限长应由 pwc-input 等组件的 maxlength 参数 + 服务端 DTO 负责，' +
          '前端既不前置校验、也不静默截断。'
      );
    }
  }
});
