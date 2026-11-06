/**
 * PQYO-23196 D21：防录屏身份串组装（behavioral，无源码正则）。
 * 「昵称＋手机尾号」= 姓名-后四位；「仅昵称」永不带手机。
 */
import {
  buildColumnAntiRecordIdentity,
  phoneLast4,
  resolveAntiRecordUsername,
  needsPhoneLast4,
  withPhoneLast4ByExt,
} from './anti-record-config';

describe('phoneLast4 / buildColumnAntiRecordIdentity (D21)', () => {
  it('正常手机 → 后四位', () => {
    expect(phoneLast4('13812345678')).toBe('5678');
    expect(buildColumnAntiRecordIdentity('张三', '13812345678')).toBe(
      '张三-5678',
    );
  });

  it('不足 4 位 → 用全号', () => {
    expect(phoneLast4('123')).toBe('123');
    expect(buildColumnAntiRecordIdentity('李四', '123')).toBe('李四-123');
  });

  it('恰好 4 位 → 全用', () => {
    expect(phoneLast4('5678')).toBe('5678');
    expect(buildColumnAntiRecordIdentity('王五', '5678')).toBe('王五-5678');
  });

  it('无手机 → 仅姓名', () => {
    expect(phoneLast4('')).toBe('');
    expect(phoneLast4(null)).toBe('');
    expect(buildColumnAntiRecordIdentity('张三', '')).toBe('张三');
    expect(buildColumnAntiRecordIdentity('张三', undefined)).toBe('张三');
    expect(buildColumnAntiRecordIdentity('张三', null)).toBe('张三');
    expect(buildColumnAntiRecordIdentity('王五', '')).not.toMatch(/-$/);
  });

  it('姓名含 `-` 仍拼接后四位（人工比对，歧义可接受）', () => {
    expect(buildColumnAntiRecordIdentity('张-三', '13800000000')).toBe(
      '张-三-0000',
    );
  });

  it('无昵称 → 空串', () => {
    expect(buildColumnAntiRecordIdentity('', '13812345678')).toBe('');
    expect(buildColumnAntiRecordIdentity(null as any, '1')).toBe('');
  });

  it('nicknamePhone 结果只含后四位、不含完整手机号', () => {
    const identity = buildColumnAntiRecordIdentity('张三', '13812345678');
    expect(identity).toBe('张三-5678');
    expect(identity).not.toContain('13812345678');
    expect(identity.endsWith('-5678')).toBe(true);
  });
});

describe('resolveAntiRecordUsername (D21 nickname vs nicknamePhone)', () => {
  const name = '张三';
  const last4 = '5678';
  const fullPhone = '13812345678';

  it('nickname → 仅姓名，永不含手机数字', () => {
    const u = resolveAntiRecordUsername('nickname', name, last4);
    expect(u).toBe('张三');
    expect(u).not.toMatch(/\d/);
    // 即使误传全号也不拼进 username
    expect(resolveAntiRecordUsername('nickname', name, fullPhone)).toBe('张三');
  });

  it('nicknamePhone → 姓名-后四位；不含完整手机号', () => {
    const u = resolveAntiRecordUsername('nicknamePhone', name, last4);
    expect(u).toBe('张三-5678');
    expect(u).not.toContain(fullPhone);
  });

  it('nicknamePhone + 全号输入 → 仍只留后四位', () => {
    expect(resolveAntiRecordUsername('nicknamePhone', name, fullPhone)).toBe(
      '张三-5678',
    );
  });

  it('fixed / 其它类型 → 仅姓名（不拼手机）', () => {
    expect(resolveAntiRecordUsername('fixed', name, last4)).toBe('张三');
    expect(resolveAntiRecordUsername(undefined, name, last4)).toBe('张三');
  });
});


describe('needsPhoneLast4 / withPhoneLast4ByExt (D21)', () => {
  const parts = { displayName: '张三', phoneLast4: '5678' };

  it('marquee nicknamePhone → needs phone', () => {
    expect(
      needsPhoneLast4({
        marqueeEnabled: 'Y',
        marqueeType: 'nicknamePhone',
        watermarkEnabled: 'N',
      }),
    ).toBe(true);
    expect(withPhoneLast4ByExt(parts, {
      marqueeEnabled: 'Y',
      marqueeType: 'nicknamePhone',
    })).toEqual(parts);
  });

  it('watermark nicknamePhone → needs phone', () => {
    expect(
      needsPhoneLast4({
        marqueeEnabled: 'N',
        watermarkEnabled: 'Y',
        watermarkType: 'nicknamePhone',
      }),
    ).toBe(true);
  });

  it('both nickname / fixed → no phone', () => {
    expect(
      needsPhoneLast4({
        marqueeEnabled: 'Y',
        marqueeType: 'nickname',
        watermarkEnabled: 'N',
      }),
    ).toBe(false);
    expect(
      needsPhoneLast4({
        marqueeEnabled: 'Y',
        marqueeType: 'fixed',
        watermarkEnabled: 'Y',
        watermarkType: 'nickname',
      }),
    ).toBe(false);
    expect(
      withPhoneLast4ByExt(parts, {
        marqueeEnabled: 'Y',
        marqueeType: 'nickname',
      }),
    ).toEqual({ displayName: '张三', phoneLast4: '' });
  });

  it('disabled ext → no phone', () => {
    expect(
      needsPhoneLast4({ marqueeEnabled: 'N', watermarkEnabled: 'N' }),
    ).toBe(false);
    expect(needsPhoneLast4(null)).toBe(false);
  });

  it('type nicknamePhone but not enabled → no phone', () => {
    expect(
      needsPhoneLast4({
        marqueeEnabled: 'N',
        marqueeType: 'nicknamePhone',
        watermarkEnabled: 'N',
        watermarkType: 'nicknamePhone',
      }),
    ).toBe(false);
  });
});
