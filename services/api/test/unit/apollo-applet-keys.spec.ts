/**
 * D7 / D12 契约测试 —— 新增 Apollo key 必须被「按 key 白名单逐个监听」
 *
 * 背景（docs/research-notes.md §2、CONTEXT.md D7「Apollo 职责边界」）：
 * cuplayer-node 的 Apollo 是 `src/common/apollo/index.ts` 里 switch/对象字面量按 key 白名单逐个监听，
 * **不加 case 就等于没读**（顺序必须「先代码后配置」）。本期新增 3 个 key：
 *   - `upload.applet.maxFileSize`（D7，默认 524288000）
 *   - `notification.applet.templateId`（D12，默认空 → 不发送）
 *   - `notification.applet.keywordMap`（D12，默认 {}）
 *
 * `_onConfigUpdate` / `_onConfigDelete` 是模块私有函数（只 `export default ex`），
 * 无法直接从外部触发，所以这里做两件事：
 *   ① 源码级断言：3 个 key 在「增量更新」与「删除回落」两处都被登记；
 *   ② 运行时断言：默认导出实例上真的有读取这些配置的 getter，且默认值正确。
 * 可测性建议（已报主代理）：把 `_onConfigUpdate`/`_onConfigDelete` 导出，即可直接做行为级测试。
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const apolloIndexPath = join(__dirname, '../../src/common/apollo/index.ts');
const apolloSource = readFileSync(apolloIndexPath, 'utf8');

const APOLLO_KEYS = [
  'upload.applet.maxFileSize',
  'notification.applet.templateId',
  'notification.applet.keywordMap',
];

const countOccurrences = (haystack: string, needle: string) =>
  haystack.split(needle).length - 1;

describe('Apollo 新增 key 的监听登记（D7 / D12）', () => {
  it.each(APOLLO_KEYS)('`%s` 在增量更新与删除回落两处都登记了', (key) => {
    // 一次在 _onConfigUpdate 的 key 表里，一次在 _onConfigDelete 的 switch-case 里
    expect(countOccurrences(apolloSource, `'${key}'`)).toBeGreaterThanOrEqual(2);
  });

  it('删除 key 时回落的是代码默认值（500MB / 空模板 / 空 keywordMap）', () => {
    const deleteBlock = apolloSource.slice(
      apolloSource.indexOf('function _onConfigDelete'),
    );

    expect(deleteBlock).toMatch(/upload\.applet\.maxFileSize/);
    expect(deleteBlock).toMatch(/DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE/);
    expect(deleteBlock).toMatch(/notification\.applet\.templateId/);
    expect(deleteBlock).toMatch(/notification\.applet\.keywordMap/);
  });

  it('默认导出实例暴露了读取这两个设置的 getter，且默认值可离线跑通', () => {
    // jest.setup.ts 全局 mock 了 src/common/apollo，这里必须拿真实模块
    const realApollo = jest.requireActual('../../src/common/apollo').default;

    expect(typeof realApollo.getUploadSetting).toBe('function');
    expect(typeof realApollo.getNotificationSetting).toBe('function');
    // D7：不配 Apollo 也有可用默认值
    expect(realApollo.getUploadSetting().maxFileSize).toBe(524288000);
    // D12：模板未配置 → 空串，任务只扫描不发送
    expect(realApollo.getNotificationSetting().templateId).toBe('');
    expect(realApollo.getNotificationSetting().keywordMap).toEqual({});
  });

  it('会订阅 Apollo 默认 namespace application（提醒模板可配在 portal 默认页）', () => {
    const configSource = readFileSync(
      join(__dirname, '../../src/config/index.ts'),
      'utf8',
    );
    expect(configSource).toMatch(/application:\s*'application'/);
    expect(apolloSource).toMatch(
      /initNamespace\(apolloConfig,\s*config\.apolloNamespace\.application\)/,
    );
  });
});
