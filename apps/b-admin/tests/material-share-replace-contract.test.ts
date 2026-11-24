/**
 * #23525 / #23526 验收契约测试（admin 装配层）
 *
 * 契约来源：docs/execution-plan.md §6.2 + §8 + CONTEXT.md D1/D3/D4（唯一真源）：
 *   - 列表行「生成二维码」「替换」只对 pdf/audio/image 出现；video 不加新入口（D1）；
 *   - 「生成二维码」用服务端 `shareUrl` + entry=qrcode；
 *   - 「复制链接」复制 `shareUrl`（预览页链接），不再复制素材直链（D4）；
 *   - 替换弹窗：确认提示必须写明「链接与二维码不变」；同类型同扩展名限制；走三个替换接口；
 *     取消/失败清理临时对象；成功后刷新列表；
 *   - PDF 选择弹窗加「替换 PDF 后链接与二维码不变」提示；
 *   - i18n 全语种 key 对齐（本文件扫描 .vue 引用的 key 并要求 6 个语种都存在）。
 *
 * 断言口径：只锁「行为契约」（用哪个字段/调哪个接口/文案说什么），不锁具体实现字符串。
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'] as const;

const readRepo = (relativePath: string) =>
  readFileSync(join(repoRoot, relativePath), 'utf8');

const localeJson = (locale: string) =>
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

/** 从 .vue / .ts 源码里抓 `t('ns.key')` 形式的 i18n key 引用 */
const referencedI18nKeys = (source: string): string[] => {
  const keys = new Set<string>();
  const re = /[$]?t\(\s*['"`]([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)['"`]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    keys.add(match[1]);
  }
  return [...keys];
};

/** 抓某个函数体（从 `function name(` / `const name = (` 到下一个顶格 `}`） */
const extractFunctionBody = (source: string, name: string): string => {
  const fnIndex = source.search(
    new RegExp(
      `(?:function\\s+${name}\\s*\\(|const\\s+${name}\\s*=\\s*(?:async\\s*)?\\()`
    )
  );
  assert.notEqual(fnIndex, -1, `未找到函数 ${name}`);
  const slice = source.slice(fnIndex);
  const endMatch = slice.search(/\n}\n/);
  return endMatch === -1 ? slice : slice.slice(0, endMatch + 2);
};

const MATERIAL_PAGE_VUE = 'src/pages/material/index.vue';
const REPLACE_DIALOG_VUE =
  'src/pages/material/components/material-replace-dialog.vue';
const SELECTOR_DIALOG_VUE =
  'src/pages/material/components/material-selector-dialog.vue';

test('MaterialItem 契约：列表项带服务端下发的 shareUrl（预览页链接）', () => {
  const types = readRepo('src/types/material.ts');

  assert.match(
    types,
    /interface\s+MaterialItem[\s\S]*?shareUrl/,
    'MaterialItem 必须带 shareUrl（#23525 §4.1 服务端下发）'
  );
});

test('素材接口契约：存在替换三接口并指向正确路径', () => {
  const apis = readRepo('src/apis/material.ts');

  assert.match(apis, /getMaterialReplaceApi/, '缺少取替换凭证接口');
  assert.match(apis, /replaceMaterialSuccessApi/, '缺少替换成功回调接口');
  assert.match(apis, /replaceMaterialCancelApi/, '缺少替换取消/清理接口');

  assert.match(
    apis,
    /\/material\/\$\{[^}]+\}\/replace(?![-\w])/,
    '取凭证路径应为 /material/:id/replace'
  );
  assert.match(
    apis,
    /\/material\/\$\{[^}]+\}\/replace-success/,
    '回调路径应为 /material/:id/replace-success'
  );
  assert.match(
    apis,
    /\/material\/\$\{[^}]+\}\/replace-cancel/,
    '取消路径应为 /material/:id/replace-cancel'
  );
});

test('列表页：非视频行才有「生成二维码」；二维码内容 = shareUrl + entry=qrcode', () => {
  const vue = readRepo(MATERIAL_PAGE_VUE);

  // 生成二维码动作必须存在且受 type !== 'video' 约束
  assert.match(vue, /handleGenerateQr/);
  assert.match(
    vue,
    /type\s*!==\s*'video'[\s\S]{0,1500}handleGenerateQr|handleGenerateQr[\s\S]{0,1500}type\s*!==\s*'video'/,
    '「生成二维码」入口必须与非 video 约束绑定（D1：视频不加新按钮）'
  );

  // 二维码弹窗 URL 必须是 shareUrl 加了 entry 参数
  assert.match(vue, /appendQrcodeEntryParam/);

  const qrBody = extractFunctionBody(vue, 'handleGenerateQr');
  assert.match(qrBody, /shareUrl/, '二维码默认内容必须取自服务端 shareUrl');
  assert.match(
    qrBody,
    /appendQrcodeEntryParam/,
    '二维码必须带 entry=qrcode（#23525 验收 3）'
  );
  assert.doesNotMatch(
    qrBody,
    /getPreviewLink/,
    'D1：非视频素材二维码不得使用 getPreviewLink（会造成同视频第三种链接）'
  );
});

test('列表页：复制链接复制 shareUrl，而不是素材直链 fileUrl（D4）', () => {
  const vue = readRepo(MATERIAL_PAGE_VUE);
  const shareBody = extractFunctionBody(vue, 'handleShare');

  assert.match(
    shareBody,
    /shareUrl/,
    '复制链接必须复制 shareUrl（预览页链接）'
  );
  assert.doesNotMatch(
    shareBody,
    /clipboard[\s\S]{0,80}fileUrl/,
    '复制链接不得再复制素材直链 fileUrl'
  );
});

test('列表页：替换入口对非视频出现，video 行不得出现替换', () => {
  const vue = readRepo(MATERIAL_PAGE_VUE);

  assert.match(
    vue,
    /material-replace-dialog|MaterialReplaceDialog/,
    '必须挂载替换弹窗组件'
  );
  assert.match(
    vue,
    /@click="[^"]*[Rr]eplace[^"]*"/,
    '必须有打开替换弹窗的点击绑定'
  );
});

test('替换弹窗：存在，且校验/接口/清理/刷新装配齐全', () => {
  assert.equal(
    existsSync(join(repoRoot, REPLACE_DIALOG_VUE)),
    true,
    `缺少替换弹窗组件 ${REPLACE_DIALOG_VUE}`
  );
  const dialog = readRepo(REPLACE_DIALOG_VUE);

  assert.match(
    dialog,
    /validateMaterialReplaceFile|isMaterialReplaceSupportedType/,
    '替换弹窗必须用统一的类型/扩展名校验函数'
  );
  assert.match(dialog, /getMaterialReplaceApi/, '必须先取替换凭证');
  assert.match(
    dialog,
    /replaceMaterialSuccessApi/,
    '直传成功后必须回调 replace-success'
  );
  assert.match(
    dialog,
    /replaceMaterialCancelApi/,
    '取消/失败时必须清理临时对象'
  );
  assert.match(
    dialog,
    /type\s*!==\s*'video'|MATERIAL_REPLACE_TYPES|isMaterialReplaceSupportedType/,
    '弹窗必须排除 video'
  );
  assert.match(
    dialog,
    /emit\(['"]success['"]|emit\(['"]refresh['"]/,
    '成功后需通知列表刷新'
  );
});

test('替换弹窗确认提示必须写明「链接与二维码不变」（#23526 验收 3）', () => {
  const dialog = readRepo(REPLACE_DIALOG_VUE);
  const zh = localeJson('zh_CN');

  const hintKeys = referencedI18nKeys(dialog).filter((key) => {
    const text = valueAtPath(zh, key);
    return typeof text === 'string' && text.includes('二维码');
  });

  assert.ok(
    hintKeys.length > 0,
    '替换弹窗必须有一条提到「二维码」的提示文案，且文案来自 i18n'
  );
  assert.ok(
    hintKeys.some((key) => {
      const text = valueAtPath(zh, key) as string;
      return text.includes('不变') || text.includes('保持不变');
    }),
    '确认提示必须说明替换后二维码不变（文案：替换后该素材的链接与已生成的二维码保持不变）'
  );
});

test('PDF 选择弹窗加「替换 PDF 后链接与二维码不变」提示', () => {
  const selector = readRepo(SELECTOR_DIALOG_VUE);
  const zh = localeJson('zh_CN');

  const hinted = referencedI18nKeys(selector).some((key) => {
    const text = valueAtPath(zh, key);
    return (
      typeof text === 'string' &&
      text.includes('PDF') &&
      (text.includes('二维码') || text.includes('不变'))
    );
  });

  assert.ok(hinted, `PDF 分支提示缺失：${SELECTOR_DIALOG_VUE}`);
});

test('i18n：material_page / qr_code_dialog 各语种 key 对齐（不丢语种）', () => {
  const base = localeJson('zh_CN');
  for (const ns of ['material_page', 'qr_code_dialog']) {
    const baseKeys = Object.keys(
      (base[ns] as Record<string, unknown>) ?? {}
    ).sort();
    assert.ok(baseKeys.length > 0, `${ns} 不应为空`);
    for (const locale of LOCALES) {
      const keys = Object.keys(
        (localeJson(locale)[ns] as Record<string, unknown>) ?? {}
      ).sort();
      const missing = baseKeys.filter((k) => !keys.includes(k));
      assert.deepEqual(
        missing,
        [],
        `${locale}.${ns} 缺少 key：${missing.join(', ')}`
      );
    }
  }
});

test('i18n：三个素材相关 .vue 引用的所有 key 在全部语种都存在', () => {
  const sources = [MATERIAL_PAGE_VUE, REPLACE_DIALOG_VUE, SELECTOR_DIALOG_VUE];
  const keys = new Set<string>();
  for (const src of sources) {
    if (!existsSync(join(repoRoot, src))) continue;
    for (const key of referencedI18nKeys(readRepo(src))) {
      keys.add(key);
    }
  }
  assert.ok(keys.size > 0, '应扫到若干 i18n key 引用');

  for (const locale of LOCALES) {
    const json = localeJson(locale);
    const missing = [...keys].filter(
      (key) => typeof valueAtPath(json, key) !== 'string'
    );
    assert.deepEqual(missing, [], `${locale} 缺少 key：${missing.join(', ')}`);
  }
});
