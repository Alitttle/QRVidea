/**
 * PQYO-23574：后台「专栏详情 · 学习资料」第 4 个 tab 验收测试（源码级，node:test）。
 *
 * 契约来源：docs/execution-plan.md §5.1（API 层）/ §5.2（第 4 个 tab 规格）/
 * §5.3（素材选择弹窗复用）/ §5.4（素材删除关联提醒）+ §7.2 必写用例
 * + 根 CONTEXT.md D2 / D5 / D6 / D10 / D11。
 *
 * 计划 §5.2 点名的落地位置：
 * - 页面接线：`src/pages/video-column/edit.vue`（tab 组追加「学习资料」）
 * - 新组件：`src/pages/video-column/components/learning-material-tab.vue`
 * - API：`src/apis/video-column.ts` 三个方法
 * 模式沿用 tests/column-anti-record-config.test.ts（readFileSync + 正则/结构断言）。
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readRepo = (rel: string) =>
  readFileSync(join(__dirname, '..', rel), 'utf8');
const norm = (s: string) => s.replace(/\s+/g, ' ');

const EDIT_VUE = 'src/pages/video-column/edit.vue';
const TAB_VUE = 'src/pages/video-column/components/learning-material-tab.vue';
const API_TS = 'src/apis/video-column.ts';

/* ============================== 第 4 个 tab 落点（D5） ============================== */

test('edit.vue：tab 组追加第 4 个「学习资料」tab，位于「合集」之后（D5）', () => {
  const vue = readRepo(EDIT_VUE);

  assert.match(
    vue,
    /tab_learning_material/,
    '应使用 video_column_edit_page.tab_learning_material 词条'
  );
  assert.match(
    vue,
    /'learningMaterial'/,
    "activeTab 应支持 'learningMaterial'"
  );

  const collectionIdx = vue.indexOf('tab_collection');
  const learningIdx = vue.indexOf('tab_learning_material');
  assert.ok(collectionIdx >= 0, 'edit.vue 应保留「合集」tab');
  assert.ok(learningIdx > collectionIdx, '「学习资料」tab 应在「合集」之后');
});

test('edit.vue：渲染 learning-material-tab 组件并挂在 learningMaterial 分支下', () => {
  const vue = readRepo(EDIT_VUE);

  assert.match(
    vue,
    /learning-material-tab/,
    '应引用 src/pages/video-column/components/learning-material-tab.vue'
  );
  assert.match(
    norm(vue),
    /activeTab === 'learningMaterial'/,
    "应有 activeTab === 'learningMaterial' 的内容分支"
  );
  // 新增 tab 不改动视频级 PDF 配置（§2 明确不做）
  assert.doesNotMatch(
    vue,
    /pdf-multiple="true"[\s\S]{0,120}video-edit/,
    '不得改动视频编辑页 PDF 单选'
  );
});

/* ============================== 新组件规格（§5.2 / §5.3） ============================== */

test('learning-material-tab.vue：开关行 + 文案，change 即调启用开关接口（§5.2 / D6）', () => {
  const vue = readRepo(TAB_VUE);

  assert.match(vue, /plv-switch/, '开关行用 plv-switch（Admin 形态）');
  assert.match(vue, /learning_material_enabled_label/, '开关行文案走 i18n');
  assert.match(
    vue,
    /setColumnLearningMaterialEnabledApi/,
    'change 即调 setColumnLearningMaterialEnabledApi（改动即时保存）'
  );
});

test('learning-material-tab.vue：开关保存成功给回执（打开成功 / 关闭成功）', () => {
  const vue = readRepo(TAB_VUE);

  assert.match(
    vue,
    /learning_material_enabled_on_ok/,
    '开启成功要有 i18n 词条'
  );
  assert.match(
    vue,
    /learning_material_enabled_off_ok/,
    '关闭成功要有 i18n 词条'
  );
  assert.match(
    norm(vue),
    /Toast\.success\([\s\S]{0,200}?learning_material_enabled_(?:on|off)_ok/,
    '成功回执用 Toast.success 弹出'
  );
  assert.match(
    norm(vue),
    /setColumnLearningMaterialEnabledApi[\s\S]{0,200}?Toast\.success/,
    '仅在接口成功返回后弹成功提示（先 await 再提示）'
  );
});

test('learning-material-tab.vue：开关默认值取服务端（getColumnLearningMaterialsApi.enabled）', () => {
  const vue = readRepo(TAB_VUE);
  const n = norm(vue);

  assert.match(
    vue,
    /getColumnLearningMaterialsApi/,
    '进入 tab 应拉取服务端配置'
  );
  assert.match(
    n,
    /getColumnLearningMaterialsApi[\s\S]{0,400}?\.enabled/,
    '开关值应来自服务端 enabled 字段，而非硬编码'
  );
  assert.match(
    n,
    /enabled[^;]{0,40}(\?\?|\|\|)\s*true|=\s*(?:res|response|data|result)\??\.(?:data\??\.)?enabled/,
    'enabled 缺省时兜底显示（D10 默认显示）'
  );
});

test('learning-material-tab.vue：资料列表含失效标记与行内删除 / 排序操作（§5.2 / D6 / D11）', () => {
  const vue = readRepo(TAB_VUE);
  const n = norm(vue);

  // 失效行标记
  assert.match(vue, /invalid/, '应使用服务端 invalid 标记');
  assert.match(
    n,
    /learning_material_(?:col_)?(?:invalid|status_invalid)|col_learning_material_invalid|learning_material_invalid/,
    '失效行应有「已失效」词条'
  );

  // 行内删除（二次确认）
  assert.match(n, /learning_material_remove_confirm/, '删除应有二次确认词条');
  // 行内排序（弹窗输入序号）
  assert.match(n, /learning_material_sort/, '排序应有对应词条');
  assert.match(vue, /sortOrder|sort_order/, '排序应写回 sortOrder');

  // 主按钮
  assert.match(vue, /btn_add_learning_material/, '应有「添加学习资料」主按钮');
  assert.match(vue, /learning_material_empty/, '空态词条');
  assert.match(
    vue,
    /saveColumnLearningMaterialsApi/,
    '添加/删除/排序确认即保存'
  );
});

test('learning-material-tab.vue：排序弹窗为「输入序号」形态（对齐「内容」tab）', () => {
  const vue = readRepo(TAB_VUE);
  const n = norm(vue);

  // 与 edit.vue 的 showSortDialog 同形：plv-dialog + plv-input type=number + placeholder
  assert.match(n, /plv-input/, '排序弹窗应使用 plv-input');
  assert.match(n, /type="number"|:type="'number'"/, '排序输入应为数字序号');
  assert.match(n, /min="1"|:min="1"/, '序号从 1 开始');
  assert.match(
    n,
    /learning_material_sort_placeholder|sort_placeholder/,
    '排序输入有 placeholder'
  );
});

test('learning-material-tab.vue：素材选择弹窗复用 material-selector-dialog 的 pdf 多选参数（§5.3 / D2）', () => {
  const vue = readRepo(TAB_VUE);
  const n = norm(vue);

  assert.match(
    vue,
    /material-selector-dialog/,
    '复用超级二维码同款素材选择弹窗'
  );
  assert.match(
    n,
    /default-type="pdf"|:default-type="'pdf'"/,
    "default-type='pdf'"
  );
  assert.match(n, /allowed-types[\s\S]{0,40}pdf/, 'allowed-types 只允许 pdf');
  assert.match(n, /pdf-multiple/, 'pdf-multiple 多选');
  // 已选资料回显（打开弹窗时预选）
  assert.match(n, /selected|preselect|回显|initial/i, '应支持已选资料回显');
});

/* ============================== API 层（§5.1） ============================== */

test('apis/video-column.ts：三个学习资料接口方法存在', () => {
  const api = readRepo(API_TS);

  assert.match(
    api,
    /export const getColumnLearningMaterialsApi/,
    'getColumnLearningMaterialsApi'
  );
  assert.match(
    api,
    /export const saveColumnLearningMaterialsApi/,
    'saveColumnLearningMaterialsApi'
  );
  assert.match(
    api,
    /export const setColumnLearningMaterialEnabledApi/,
    'setColumnLearningMaterialEnabledApi'
  );
  // 路径形态：全量替换 + 开关
  assert.match(api, /learning-materials/, '应调 /learning-materials');
  assert.match(
    api,
    /learning-material-enabled/,
    '应调 /learning-material-enabled'
  );
});
