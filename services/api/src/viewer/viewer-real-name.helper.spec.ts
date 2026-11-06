/**
 * PQYO-23196：姓名纯函数行为验收（D7/D8/D9/D16）；ACL 在 controller 层覆盖。
 * 直接 import 执行，不用读源码字符串。
 */
import {
  normalizeRealName,
  assertRealNameLength,
  checkRealNameBadwords,
  findDuplicateRealName,
  withNumericSuffix,
  resolveUniqueRealName,
  REAL_NAME_MAX_LENGTH,
  REAL_NAME_TOO_LONG_MSG,
  REAL_NAME_ONLY_MAIN_EXPORT_MSG,
  REAL_NAME_DUPLICATE_MSG,
} from './viewer-real-name.helper';

describe('viewer-real-name.helper (behavioral)', () => {
  it('D7：normalizeRealName trim；超长 assertRealNameLength', () => {
    expect(normalizeRealName('  张三  ')).toBe('张三');
    expect(normalizeRealName('   ')).toBe('');
    expect(assertRealNameLength('字'.repeat(REAL_NAME_MAX_LENGTH))).toBeNull();
    expect(assertRealNameLength('字'.repeat(REAL_NAME_MAX_LENGTH + 1))).toBe(
      REAL_NAME_TOO_LONG_MSG,
    );
  });

  it('D16：导出文案常量可用（controller 应返回该 message）', () => {
    expect(REAL_NAME_ONLY_MAIN_EXPORT_MSG).toBe('仅主账号可导出用户列表');
  });

  it('D9：checkRealNameBadwords 命中返回 message + badwords', async () => {
    const censor = {
      checkDefaultBadword: jest.fn().mockResolvedValue({
        ok: false,
        message: '内容命中系统严禁词：违禁',
        badwords: ['违禁'],
      }),
    };
    const result = await checkRealNameBadwords(censor as any, '违禁名');
    expect(result?.status).toBe('fail');
    expect(result?.message).toContain('违禁');
    expect((result?.data as any)?.badwords).toEqual(['违禁']);
  });

  it('空串跳过违禁词检测（调用方已 trim）', async () => {
    const censor = { checkDefaultBadword: jest.fn() };
    expect(await checkRealNameBadwords(censor as any, '')).toBeNull();
    expect(censor.checkDefaultBadword).not.toHaveBeenCalled();
  });

  it('D8：findDuplicateRealName 空姓名不查库；非空走 query', async () => {
    const getOne = jest.fn().mockResolvedValue({ id: 'dup' });
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne,
    };
    const manager = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    expect(await findDuplicateRealName(manager as any, 'u1', '')).toBeNull();
    expect(manager.createQueryBuilder).not.toHaveBeenCalled();

    const hit = await findDuplicateRealName(
      manager as any,
      'u1',
      '张三',
      'v-self',
    );
    expect(hit).toEqual({ id: 'dup' });
    expect(qb.andWhere).toHaveBeenCalled();
    expect(REAL_NAME_DUPLICATE_MSG).toBe('用户姓名重复，请更换后重试');
  });

  it('withNumericSuffix：追加后缀且不超 32 字（过长截断基名）', () => {
    expect(withNumericSuffix('momo', 1)).toBe('momo1');
    const long = '字'.repeat(REAL_NAME_MAX_LENGTH);
    const out = withNumericSuffix(long, 12);
    expect(out.length).toBe(REAL_NAME_MAX_LENGTH);
    expect(out.endsWith('12')).toBe(true);
  });

  it('resolveUniqueRealName：无 base 行→原名；有 base→从 nameIndex+1 探空号并回写计数器', async () => {
    const mk = (rows: unknown[]) => {
      const getOne = jest.fn();
      rows.forEach((r) => getOne.mockResolvedValueOnce(r));
      const qb: any = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne,
      };
      const update = jest.fn().mockResolvedValue(undefined);
      return { createQueryBuilder: jest.fn().mockReturnValue(qb), update };
    };

    // 没有 base 行 → 直接用原名，不回写
    const m1 = mk([null]);
    expect(await resolveUniqueRealName(m1 as any, 'u1', 'momo')).toBe('momo');
    expect(m1.update).not.toHaveBeenCalled();

    // base.nameIndex=5 → 探 momo6 空 → 返回 momo6 并回写 6
    const m2 = mk([{ id: 'base-1', nameIndex: 5 }, null]);
    expect(
      await resolveUniqueRealName(m2 as any, 'u1', 'momo', 'v-self'),
    ).toBe('momo6');
    expect(m2.update).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'base-1' },
      { nameIndex: 6 },
    );

    // 水位 1，momo2 被占 → 探到 momo3
    const m3 = mk([{ id: 'base-1', nameIndex: 1 }, { id: 'x' }, null]);
    expect(await resolveUniqueRealName(m3 as any, 'u1', 'momo')).toBe('momo3');
    expect(m3.update).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'base-1' },
      { nameIndex: 3 },
    );
  });
});
