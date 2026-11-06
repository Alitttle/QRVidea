/**
 * #23526 run2 验收契约测试（admin 装配层）—— 素材列表行内改名（D8/D9/D10）。
 *
 * 契约来源：docs/execution-plan.md 第 2 轮 §2/§3/§4 + CONTEXT.md D8/D9/D10（唯一真源）。
 *
 * 实现机制（本轮换过）：
 *   改名入口复用 `pwc-table-column` 自带的 **`show-edit-icon`**（行 hover 时由组件 CSS
 *   `.pwc-table-row:hover .pwc-table-body-cell__edit-icon { opacity: 1 }` 控制显隐），
 *   点击走列的 **`@click-edit-icon`**（载荷 `cellParams = { rowIndex, columnIndex, rowData, cellData }`）。
 *   旧实现把 hover 写在 pwc-table 上（`@row-mouseenter` + 自绘 `material-title-edit-icon`），
 *   因 `pwc-table` 根本不 emit `row-mouseenter` → 图标永远不可见，故弃用。
 *
 * 因此本文件不再断言自绘图标 / `hovered*` JS 状态；改为断言：
 *   - 名称列启用 `show-edit-icon`，且**按行排除 video**（D9）；
 *   - 名称列绑定 `click-edit-icon`，点击只进入行内编辑（不得直接保存）；
 *   - Enter 保存走 `updateMaterialApi(materialId, { title })`，成功后刷新列表 + toast；
 *   - Esc / 失焦取消、空值不提交、保存中防重复、失败保留编辑态并 toast；
 *   - 唯一化真源在服务端（前端不得自增序号，D10）；i18n 5 语种 key 齐备。
 *
 * 断言口径：只锁「行为契约」（入口守卫 / 走哪个接口 / 什么情况下不提交 / 文案来自 i18n），
 * 不锁具体实现字符串（变量名、样式、组件选择）。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'] as const;
const MATERIAL_PAGE = 'src/pages/material/index.vue';

const readRepo = (rel: string) => readFileSync(join(repoRoot, rel), 'utf8');

const readLocale = (locale: string) =>
  JSON.parse(readRepo(`src/intl/locales/${locale}.json`)) as Record<
    string,
    unknown
  >;

const valueAtPath = (obj: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((acc, key) => {
    if (
      acc &&
      typeof acc === 'object' &&
      key in (acc as Record<string, unknown>)
    ) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);

/**
 * 取「素材信息」列的**完整元素**（含起始标签）——`show-edit-icon` / `click-edit-icon`
 * 是列属性，可能写在 `:title` 之前或之后，故必须从 `<pwc-table-column` 起始标签开始切。
 */
const materialInfoColumnBlock = (vue: string): string => {
  const titleIndex = vue.indexOf('col_material_info');
  assert.notEqual(titleIndex, -1, '未找到素材信息列（col_material_info）');
  const openIndex = vue.lastIndexOf('<pwc-table-column', titleIndex);
  assert.notEqual(openIndex, -1, '未找到素材信息列的起始标签');
  const end = vue.indexOf('</pwc-table-column>', titleIndex);
  assert.notEqual(end, -1, '素材信息列缺少结束标签');
  return vue.slice(openIndex, end + '</pwc-table-column>'.length);
};

/** 取列属性/事件绑定的表达式值（同时支持单双引号包裹） */
const attrValue = (block: string, attr: string): string | null => {
  const escaped = attr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const double = block.match(new RegExp(`${escaped}\\s*=\\s*"([^"]*)"`));
  if (double) return double[1];
  const single = block.match(new RegExp(`${escaped}\\s*=\\s*'([^']*)'`));
  return single ? single[1] : null;
};

/**
 * 用括号配对取出函数体（支持 `function name(...) {}`、`const name = (...) => {}`、
 * 带类型注解 / 解构参数的箭头函数，以及表达式体的箭头函数）。
 */
const readFunctionBody = (source: string, name: string): string => {
  const declRegex = new RegExp(
    `(?:function\\s+${name}\\s*\\(|const\\s+${name}\\s*=\\s*(?:async\\s*)?\\()`
  );
  const decl = source.match(declRegex);
  assert.ok(decl, `未找到函数 ${name}`);
  const declIndex = decl!.index!;
  const openParen = declIndex + decl![0].lastIndexOf('(');

  // 找到参数列表的右括号（参数可能含解构 / 类型注解 / 默认值）
  let depth = 0;
  let closeParen = -1;
  for (let i = openParen; i < source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')') {
      depth--;
      if (depth === 0) {
        closeParen = i;
        break;
      }
    }
  }
  assert.notEqual(closeParen, -1, `函数 ${name} 参数列表不完整`);

  // 跳过 `=>`、返回类型注解与空白，定位函数体
  let cursor = closeParen + 1;
  const arrow = source.slice(cursor).match(/^\s*=>/);
  if (arrow) cursor += arrow[0].length;
  while (cursor < source.length && /\s/.test(source[cursor])) cursor++;
  if (source[cursor] === ':') {
    cursor = source.indexOf('{', cursor);
    assert.notEqual(cursor, -1, `函数 ${name} 缺少函数体`);
  }

  if (source[cursor] !== '{') {
    // 表达式体箭头函数：读到语句结束
    let end = source.length;
    for (const marker of ['\n', ';']) {
      const idx = source.indexOf(marker, cursor);
      if (idx !== -1) end = Math.min(end, idx);
    }
    return source.slice(cursor, end);
  }

  let braces = 0;
  for (let i = cursor; i < source.length; i++) {
    if (source[i] === '{') braces++;
    else if (source[i] === '}') {
      braces--;
      if (braces === 0) return source.slice(cursor, i + 1);
    }
  }
  return source.slice(cursor);
};

/** 从绑定表达式里取处理函数名，如 `saveMaterialTitle(rowData)` / `cancelEdit` → `saveMaterialTitle` / `cancelEdit` */
const handlerNameOfExpression = (expression: string): string => {
  const call = expression.match(/([A-Za-z_$][\w$]*)\s*\(/);
  if (call) return call[1];
  const bare = expression.trim().match(/^([A-Za-z_$][\w$]*)$/);
  assert.ok(bare, `绑定 "${expression}" 无法定位处理函数`);
  return bare[1];
};

const handlerNameOf = (block: string, attribute: RegExp): string => {
  const match = block.match(attribute);
  assert.ok(match, `未找到绑定：${attribute}`);
  return handlerNameOfExpression(match[1]);
};

/**
 * 把处理函数体及其（最多 3 层）内调用的本地函数体拼在一起，
 * 便于验证「交接链路」（如 click → startEdit → 置位编辑态）。
 */
const collectHandlerBodies = (source: string, body: string): string => {
  let combined = body;
  let frontier = body;
  for (let depth = 0; depth < 3; depth++) {
    const called = [...frontier.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)].map(
      (m) => m[1]
    );
    let next = '';
    for (const name of called) {
      if (name === 't' || name === 'if' || name === 'window') continue;
      try {
        next += `\n${readFunctionBody(source, name)}`;
      } catch {
        // 非本文件函数（如 Toast.error / updateMaterialApi），忽略
      }
    }
    if (!next) break;
    combined += next;
    frontier = next;
  }
  return combined;
};

/** show-edit-icon 的函数形式入参是 cellParams，必须经 `.rowData`（或解构）取行 */
const ROW_DATA_ACCESS = /\.rowData\b|\{\s*rowData\b/;
/** 非 video 守卫：内联比较或抽出的守卫 helper */
const VIDEO_EXCLUSION =
  /!==\s*['"]video['"]|['"]video['"]\s*!==|isNonVideo|!\s*isVideo/;

/** 校验改名入口按行排除 video（D9） */
const assertNonVideoGuard = (vue: string, expression: string): void => {
  const expr = expression.trim();
  assert.notEqual(
    expr,
    '',
    'show-edit-icon 必须按行类型条件开启（不能是裸属性）'
  );

  // boolean 形式：无法在列层面表达按行守卫，则必须由进入编辑的 handler 兜底拒绝 video
  if (/^(true|1)?$/i.test(expr)) {
    const click = attrValue(materialInfoColumnBlock(vue), 'click-edit-icon');
    assert.ok(
      click,
      'show-edit-icon 为布尔形式时，必须绑定 click-edit-icon 并在其中拒绝 video（D9）'
    );
    const chain = collectHandlerBodies(
      vue,
      readFunctionBody(vue, handlerNameOfExpression(click!))
    );
    assert.match(
      chain,
      VIDEO_EXCLUSION,
      'show-edit-icon 为布尔形式时，进入编辑的 handler 必须排除 video（D9）'
    );
    return;
  }

  // 内联函数/表达式形式：表达式本身要排除 video，且经 cellParams.rowData 取行
  const isNamedReference = /^[A-Za-z_$][\w$]*$/.test(expr);
  if (!isNamedReference) {
    assert.match(
      expr,
      VIDEO_EXCLUSION,
      `show-edit-icon 表达式必须排除 video（D9）：${expr}`
    );
    assert.match(
      expr,
      ROW_DATA_ACCESS,
      `show-edit-icon 函数形式入参是 cellParams，取行必须用 cellParams.rowData：${expr}`
    );
    return;
  }

  // 具名函数引用（function 声明或 const 箭头）：需跟随其（本地）调用链
  const chain = collectHandlerBodies(vue, readFunctionBody(vue, expr));
  assert.match(
    chain,
    VIDEO_EXCLUSION,
    `show-edit-icon 守卫函数 ${expr} 必须排除 video（D9）`
  );
  assert.match(
    chain,
    ROW_DATA_ACCESS,
    `show-edit-icon 守卫函数 ${expr} 必须从 cellParams 取行（cellParams.rowData）`
  );
};

/** 取 click-edit-icon 绑定的「进入编辑」交接链路 */
const collectEditEntryChain = (vue: string, expression: string): string => {
  const expr = expression.trim();
  const bare = expr.match(/^([A-Za-z_$][\w$]*)$/);
  if (bare) {
    const body = readFunctionBody(vue, bare[1]);
    return body + collectHandlerBodies(vue, body);
  }
  return collectHandlerBodies(vue, expr);
};

test('i18n：material_page.rename* 在 5 个语种都存在（D8）', () => {
  const keyPaths = [
    'material_page.rename',
    'material_page.rename_placeholder',
    'material_page.rename_empty',
    'material_page.rename_success',
    'material_page.rename_fail'
  ];
  for (const locale of LOCALES) {
    const json = readLocale(locale);
    for (const keyPath of keyPaths) {
      const value = valueAtPath(json, keyPath);
      assert.equal(
        typeof value,
        'string',
        `${locale} 缺少 i18n key ${keyPath}`
      );
      assert.ok((value as string).length > 0, `${locale}.${keyPath} 不应为空`);
    }
  }
});

test('素材名称列：改名入口来自 pwc-table-column 的 show-edit-icon，且按行排除 video（D9）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);

  const showEditIcon = attrValue(block, 'show-edit-icon');
  assert.ok(
    showEditIcon !== null,
    '名称列必须启用 pwc-table-column 的 show-edit-icon（改名入口；行 hover 由组件负责）'
  );
  assertNonVideoGuard(vue, showEditIcon!);

  // 入口只能来自组件：不得再自绘编辑图标（否则与组件图标重复）
  assert.doesNotMatch(
    block,
    /material-title-edit-icon|plv-admin-icon-edit/,
    '不得再自绘改名图标——行 hover 显隐由 pwc-table 的 show-edit-icon 负责'
  );
});

test('点击编辑图标进入行内编辑：click-edit-icon 只交接给编辑入口，不直接保存（D8）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);

  const clickExpr = attrValue(block, 'click-edit-icon');
  assert.ok(
    clickExpr !== null,
    '名称列必须绑定 pwc-table-column 的 click-edit-icon（点击进入行内编辑）'
  );

  const chain = collectEditEntryChain(vue, clickExpr!);
  assert.doesNotMatch(
    chain,
    /updateMaterialApi\s*\(/,
    'click-edit-icon 只负责进入编辑，不得直接调用 updateMaterialApi 保存'
  );
  assert.match(
    chain,
    /\.(value)\s*=/,
    'click-edit-icon 必须进入行内编辑（置位编辑态 / 草稿）'
  );
  assert.match(
    chain,
    /\.rowData\b|\browData\b/,
    'click-edit-icon 载荷是 cellParams，取行必须用 cellParams.rowData'
  );
});

test('Enter 保存：调 updateMaterialApi(materialId, { title })，成功后刷新列表（D8/D10）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);

  assert.match(
    vue,
    /import[\s\S]*?\bupdateMaterialApi\b[\s\S]*?from\s*['"]@\/apis\/material['"]/,
    '必须复用既有素材接口 updateMaterialApi'
  );

  const saveFn = handlerNameOf(block, /@enter="([^"]+)"/);
  const body = readFunctionBody(vue, saveFn);

  assert.match(
    body,
    /updateMaterialApi\s*\(/,
    `${saveFn} 必须调用 updateMaterialApi 保存`
  );
  assert.match(body, /title/, '保存 payload 必须带 title');
  assert.match(body, /\.trim\(\)/, '空值判断必须基于 trim 后的名称');
  assert.match(body, /materialId/, '必须按 materialId 调用更新接口');

  // 空值：先判空提示 + 提前返回，再调更新接口
  const trimIndex = body.indexOf('.trim()');
  const updateIndex = body.indexOf('updateMaterialApi');
  assert.ok(
    trimIndex !== -1 && trimIndex < updateIndex,
    '必须先判空（rename_empty）再调 updateMaterialApi'
  );

  // loading：保存中置位、结束复位；并禁止重复提交
  assert.match(
    body,
    /[A-Za-z_$]*saving[A-Za-z_$]*\.value\s*=\s*true/i,
    '保存中必须有 loading 状态'
  );
  assert.match(
    body,
    /[A-Za-z_$]*saving[A-Za-z_$]*\.value\s*=\s*false/i,
    '保存结束必须复位 loading（finally）'
  );
  const hasReentryGuard =
    /if\s*\([^)]*saving[^)]*\)[\s\S]{0,80}return/i.test(body) ||
    /:\s*disabled="[^"]*saving/i.test(block);
  assert.ok(
    hasReentryGuard,
    '保存中必须禁止重复提交（loading 早退或输入框 disabled）'
  );

  // 成功：toast + 刷新列表（展示服务端唯一化后的名称）
  assert.match(body, /Toast\.success/, '保存成功要有 toast');
  assert.match(
    body,
    /fetchMaterialList\s*\(/,
    '保存成功后必须刷新列表（服务端可能唯一化加序号）'
  );
});

test('重名自动唯一化：保存前不需要前端判重，交由服务端（D10）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);
  const saveFn = handlerNameOf(block, /@enter="([^"]+)"/);
  const body = readFunctionBody(vue, saveFn);

  // 前端不得自己加序号：唯一化真源在服务端（与上传/替换同口径）
  assert.doesNotMatch(
    body,
    /\(\s*maxSuffix|\(\$\{[^}]*\}\s*\+\s*1\)|`\$\{[^}]*\}\(\$\{/,
    '前端不得自行拼接 name(n)，唯一化必须由服务端完成（D10）'
  );
});

test('trim 后为空 → 不提交（提示 + 提前返回）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);
  const saveFn = handlerNameOf(block, /@enter="([^"]+)"/);
  const body = readFunctionBody(vue, saveFn);

  const updateIndex = body.indexOf('updateMaterialApi');
  assert.notEqual(updateIndex, -1, '保存函数必须调用 updateMaterialApi');

  // 必须先 trim；空名提示来自 material_page.rename_empty，且提示后提前 return（不提交）
  assert.ok(body.indexOf('.trim()') !== -1, '必须对输入做 trim');
  const emptyIndex = body.indexOf('rename_empty');
  assert.ok(
    emptyIndex !== -1 && emptyIndex < updateIndex,
    '必须在调用更新接口前处理空名（material_page.rename_empty）'
  );
  const returnAfterEmpty = body.indexOf('return', emptyIndex);
  assert.ok(
    returnAfterEmpty !== -1 && returnAfterEmpty < updateIndex,
    '空名必须提前返回，不得提交'
  );
});

test('失败 toast 文案来自 material_page.rename_fail；失败保留编辑态', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);

  const saveFn = handlerNameOf(block, /@enter="([^"]+)"/);
  const saveBody = readFunctionBody(vue, saveFn);
  assert.match(
    saveBody,
    /Toast\.error[\s\S]{0,200}rename_fail|rename_fail[\s\S]{0,200}Toast\.error/,
    '保存失败 toast 文案必须来自 material_page.rename_fail'
  );

  const catchIndex = saveBody.indexOf('catch');
  assert.notEqual(catchIndex, -1, '保存失败必须有 catch 分支');
  const catchBlock = saveBody.slice(catchIndex);
  assert.doesNotMatch(
    catchBlock,
    /\b(?:close|reset|cancel)[A-Za-z_$]*\s*\(/,
    '保存失败必须保留编辑态（catch 分支不得关闭/重置编辑器）'
  );
  assert.doesNotMatch(
    catchBlock,
    /editing[A-Za-z_$]*\.value\s*=\s*['"]/,
    '保存失败必须保留编辑态（catch 分支不得清空编辑中的素材 id）'
  );
});

test('Esc / 失焦不保存，且退出编辑态（恢复原值）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const block = materialInfoColumnBlock(vue);

  // Esc 取消
  const escExpr = attrValue(block, '@keydown.esc') ?? attrValue(block, '@esc');
  assert.ok(escExpr !== null, '改名输入框必须有 Esc 取消绑定');
  const escBody = readFunctionBody(vue, handlerNameOfExpression(escExpr!));
  assert.doesNotMatch(
    escBody,
    /updateMaterialApi/,
    'Esc 取消不得调用 updateMaterialApi（不保存）'
  );

  // 失焦取消
  const blurExpr = attrValue(block, '@blur');
  assert.ok(blurExpr !== null, '改名输入框必须有失焦绑定');
  const blurBody = readFunctionBody(vue, handlerNameOfExpression(blurExpr!));
  assert.doesNotMatch(
    blurBody,
    /updateMaterialApi/,
    '失焦取消不得调用 updateMaterialApi（不失焦保存）'
  );

  // 取消动作要真的关闭编辑态（恢复原值），不是什么都不做
  const cancelChain = collectHandlerBodies(vue, escBody + blurBody);
  assert.match(
    cancelChain,
    /[A-Za-z_$][\w$]*\.value\s*=/,
    'Esc / 失焦必须复位编辑状态（恢复原值）'
  );
});

/* ------------------------------------------------------------------ *
 * M2 几何前提：编辑图标必须能跟在「名称」同一行
 *
 * pwc-table-column 把 show-edit-icon 渲染在默认插槽内容**之后**（内联元素）。
 * 实测：插槽根 `.material-info` 是块级 `display:flex`（占满 308px 单元格），
 * 内联的图标被挤到第二行、落在缩略图左下 → 不符 D8「名称右侧」。
 *
 * 真实几何（getBoundingClientRect / 同行判定）由 §9 TestRunner 在浏览器里量，
 * 这里只锁 3 条**结构性前提**——它们是把图标约束到同行的必要条件，且不涉及像素值：
 *   1. 插槽根必须能收缩到内容宽（不是占满整行的块级 flex）；
 *   2. 必须为行尾图标预留空间（max-width 的负偏移 calc，或非 0 的 padding-right）；
 *   3. `.meta` 必须 `min-width: 0`，否则收缩 + `flex: 1` 下省略号失效。
 * ------------------------------------------------------------------ */

/** 取 `<style>` 块内的 CSS 文本（本页仅一个 scoped style 块） */
const styleBlock = (vue: string): string => {
  const open = vue.indexOf('<style');
  assert.notEqual(open, -1, '素材页缺少 <style> 块');
  const bodyStart = vue.indexOf('>', open) + 1;
  const close = vue.lastIndexOf('</style>');
  assert.notEqual(close, -1, '素材页缺少 </style>');
  return vue.slice(bodyStart, close);
};

/** 用括号配对取选择器的规则体（支持 SCSS 嵌套；可传 fromIndex 只在片段内找，如 `.material-info` 里的 `.meta`） */
const cssRuleBody = (css: string, selector: string, fromIndex = 0): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[\\s;}])${escaped}\\s*\\{`, 'g');
  re.lastIndex = fromIndex;
  const match = re.exec(css);
  assert.ok(match, `未找到 CSS 规则 ${selector}`);
  const open = match!.index + match![0].length - 1;
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  assert.fail(`CSS 规则 ${selector} 缺少闭合括号`);
};

/** 只取规则体的顶层声明（跳过 SCSS 嵌套子规则体；子规则的选择器名无冒号，不会干扰属性匹配） */
const topLevelDeclarations = (body: string): string => {
  let depth = 0;
  let out = '';
  for (const ch of body) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (depth === 0) out += ch;
  }
  return out;
};

/** 取某属性的声明值（属性名整体匹配，`width` 不会误命中 `max-width` / `min-width`） */
const declarationValue = (
  declarations: string,
  property: string
): string | null => {
  const re = new RegExp(`(?:^|[;\\s])${property}\\s*:\\s*([^;]+)`, 'i');
  const match = declarations.match(re);
  return match ? match[1].trim() : null;
};

test('编辑图标能跟在名称同一行：`.material-info` 收缩到内容宽并为行尾图标留位（M2 几何前提）', () => {
  const vue = readRepo(MATERIAL_PAGE);
  const css = styleBlock(vue);
  const infoBody = cssRuleBody(css, '.material-info');
  const infoDecls = topLevelDeclarations(infoBody);

  // 前提 1：插槽根必须能收缩到内容宽。
  //   pwc-table-column 渲染顺序是「插槽内容 → 内联编辑图标」，若插槽根是占满整行的
  //   块级 flex（`display: flex` 且无宽度约束），图标只能换行到下一行。
  const display = declarationValue(infoDecls, 'display');
  const infoWidth = declarationValue(infoDecls, 'width');
  const shrinksToContent =
    (display !== null && /^(inline-flex|inline-block)\b/.test(display)) ||
    (infoWidth !== null && /\b(fit-content|max-content)\b/.test(infoWidth));
  assert.ok(
    shrinksToContent,
    '`.material-info` 必须收缩到内容宽（display: inline-flex|inline-block，或 width: fit-content|max-content），' +
      `否则块级 flex 占满整行会把行尾编辑图标挤到下一行、落到缩略图左下（D8/M2）。当前 display=${display}, width=${infoWidth}`
  );

  // 前提 2：必须为行尾图标真实留出空间（否则收缩后名称会与图标重叠）。
  //   主写法 `max-width: calc(100% - 20px)`（负偏移），亦接受 width 的同类 calc
  //   或非 0 的 padding-right / padding-inline-end。正则宽松但不接受「什么都没写」。
  const maxWidth = declarationValue(infoDecls, 'max-width');
  const paddingRight =
    declarationValue(infoDecls, 'padding-right') ??
    declarationValue(infoDecls, 'padding-inline-end');
  const hasCalcOffset = (value: string | null): boolean =>
    value !== null && /calc\([^)]*-/.test(value);
  const reservesIconSpace =
    hasCalcOffset(maxWidth) ||
    hasCalcOffset(infoWidth) ||
    (paddingRight !== null &&
      !/^(0|0px|0rem|0em|initial|unset|none)$/i.test(paddingRight));
  assert.ok(
    reservesIconSpace,
    '`.material-info` 必须为行尾编辑图标留位（max-width / width 的 `calc(... - ...)`，或非 0 的 padding-right），' +
      `否则收缩后名称会顶到图标下面。当前 max-width=${maxWidth}, width=${infoWidth}, padding-right=${paddingRight}`
  );

  // 前提 3：`.meta`（名称所在列）必须 `min-width: 0`。
  //   inline-flex/收缩 + `flex: 1` 的子项默认 min-width:auto（内容宽），会让省略号失效、名称撑破容器。
  const metaDecls = topLevelDeclarations(cssRuleBody(infoBody, '.meta'));
  const minWidth = declarationValue(metaDecls, 'min-width');
  assert.ok(
    minWidth !== null && /^0(px|rem|em|%)?$/.test(minWidth),
    '`.meta` 必须有 `min-width: 0`（否则收缩容器 + `flex: 1` 下省略号失效）。' +
      `当前 min-width=${minWidth}`
  );
});
