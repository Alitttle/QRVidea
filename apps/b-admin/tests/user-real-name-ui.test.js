/**
 * PQYO-23196：管理端用户姓名 UI / API / i18n 接线（D6、D11、D15–D19）。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readRepo = (rel) => readFileSync(join(__dirname, '..', rel), 'utf8');

test('types/viewer.ts + apis/viewer.ts：realName + create/update/export（D18/D15）', () => {
  const types = readRepo('src/types/viewer.ts');
  assert.match(types, /realName/);
  assert.match(types, /CreateViewerParams/);
  assert.match(types, /UpdateViewerParams|interface UpdateViewer/);

  const api = readRepo('src/apis/viewer.ts');
  assert.match(api, /realName/);
  assert.match(api, /\/viewer\/update|updateViewer/);
  assert.match(api, /\/viewer\/export|exportViewer/);
});

test('user-list.vue：用户信息列优先姓名 + hover 行内编辑仅主账号（D6/D15/D16 + 行内编辑）', () => {
  const vue = readRepo('src/pages/user/user-list.vue');
  assert.match(vue, /realName/);
  assert.match(vue, /search_placeholder/);
  assert.match(vue, /export|导出|user_list\.btn_export/);
  assert.match(vue, /isChild|ynToBool/);
  // 已合并为单列：不再有独立的「用户姓名」列
  assert.doesNotMatch(vue, /col_real_name/);
  // 用户信息列：realName 优先，回退 nickname
  assert.match(
    vue,
    /\.trim\(\) \|\| row\.nickname|realName[\s\S]{0,120}nickname/
  );
  // 用户信息列行内编辑：hover 编辑图标 + 更新接口 + 回车保存
  assert.match(vue, /plv-admin-icon-edit/);
  assert.match(vue, /updateViewerApi/);
  assert.match(vue, /@enter/);
});

test('add-user-popup.vue：主账号姓名框；子账号不渲染（D17/D19）', () => {
  const vue = readRepo('src/pages/user/components/add-user-popup.vue');
  assert.match(vue, /realName/);
  assert.match(vue, /isChild|ynToBool/);
  assert.match(vue, /v-if=/);
});

test('user-detail.vue：展示姓名；主账号可用编辑图标 + 回车保存（D17）', () => {
  const vue = readRepo('src/pages/user/user-detail.vue');
  assert.match(vue, /realName/);
  assert.match(vue, /isChild|ynToBool/);
  // 姓名旁边的编辑图标入口
  assert.match(vue, /plv-admin-icon-edit/);
  // 输入框内回车保存
  assert.match(vue, /@enter="saveRealName"/);
});

test('import-user-dialog.vue：accept 含 .csv（D11/D15）', () => {
  const vue = readRepo('src/pages/user/components/import-user-dialog.vue');
  assert.match(vue, /accept=.*\.csv|\.csv/);
});

test('i18n zh_CN：姓名/导出/仅主账号文案（D12/D16/D19）', () => {
  const zh = JSON.parse(readRepo('src/intl/locales/zh_CN.json'));
  const ul = zh.user_list || {};
  const joined = JSON.stringify(ul);
  assert.ok(
    Object.keys(ul).some((k) => /real_name|realName|姓名/.test(k)) ||
      /用户姓名/.test(joined),
    'user_list 应含用户姓名相关词条'
  );
  assert.ok(
    /导出/.test(joined) || Object.keys(ul).some((k) => /export/.test(k))
  );
  assert.ok(/仅主账号可设置姓名/.test(joined) || /仅主账号/.test(joined));
});

test('搜索 placeholder 提及姓名（D6）', () => {
  const zh = JSON.parse(readRepo('src/intl/locales/zh_CN.json'));
  const ph = zh.user_list?.search_placeholder || '';
  assert.match(String(ph), /姓名/);
});

test('选择用户弹窗/订阅记录/专栏详情：姓名优先显示（测试缺陷修复）', () => {
  // 选择授权用户弹窗：列表与已选面板优先 realName，回退 nickname/phone
  const dialog = readRepo('src/components/viewer/user-viewer-dialog.vue');
  assert.match(dialog, /rowData\.realName\s*\|\|/);
  assert.match(dialog, /viewer\.realName\s*\|\|/);
  // 选中项需携带 realName，右侧已选面板才能显示姓名
  assert.match(dialog, /realName:\s*viewer\.realName/);

  // 订阅记录：realName 优先、nickname 回退
  const editVue = readRepo('src/pages/video-column/edit.vue');
  assert.match(editVue, /rowData\.realName\s*\|\|\s*rowData\.nickname/);

  // 专栏观众项 / 权限 viewerInfo 类型补 realName
  const apiTypes = readRepo('src/apis/video-column.ts');
  assert.match(apiTypes, /realName\?:\s*string/);

  // 专栏编辑回显：优先用户姓名
  const createVue = readRepo('src/pages/video-column/create.vue');
  assert.match(createVue, /realName\s*\|\|\s*nickname\s*\|\|\s*phone/);
});
