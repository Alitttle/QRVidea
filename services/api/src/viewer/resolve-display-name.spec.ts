/**
 * PQYO-23196：展示名纯函数 resolveDisplayName 验收（D3 / D4 / D14）。
 * 落地路径：src/viewer/utils/resolve-display-name.ts（CodingAgent）
 */
import { resolveDisplayName } from './utils/resolve-display-name';

describe('resolveDisplayName (D3 / D4 / D14)', () => {
  it('有 realName → 用 trim 后的 realName（优先于 nickname）', () => {
    expect(resolveDisplayName('  张三  ', '微信昵称')).toBe('张三');
  });

  it('realName 为空串 / undefined / 仅空白 → 回退 nickname（D4）', () => {
    expect(resolveDisplayName('', '李四')).toBe('李四');
    expect(resolveDisplayName(undefined, '李四')).toBe('李四');
    expect(resolveDisplayName('   ', '李四')).toBe('李四');
    expect(resolveDisplayName(null, '李四')).toBe('李四');
  });

  it('两者皆空 → 空串', () => {
    expect(resolveDisplayName('', '')).toBe('');
    expect(resolveDisplayName(undefined, undefined)).toBe('');
    expect(resolveDisplayName('  ', '  ')).toBe('');
  });

  it('nickname 亦 trim', () => {
    expect(resolveDisplayName('', '  王五  ')).toBe('王五');
  });
});
