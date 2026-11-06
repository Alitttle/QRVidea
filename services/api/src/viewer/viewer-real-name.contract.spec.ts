/**
 * PQYO-23196：模型 / DTO 行为契约（D1/D7/D13/D18）。
 * 错误文案与超长由 DTO validate / helper.spec / service.spec 行为覆盖。
 */
import { getMetadataArgsStorage } from 'typeorm';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ViewerToUser } from './entity/viewer-to-user.entity';
import { CreateViewerDto } from './dto/create-viewer.dto';
import { UpdateViewerDto } from './dto/update-viewer.dto';
import { ViewerResponseDto } from './dto/viewer-response.dto';
import { REAL_NAME_TOO_LONG_MSG } from './viewer-real-name.helper';

describe('ViewerToUser realName metadata (D1/D13/D18)', () => {
  it('Column 元数据：property realName → name real_name，length 32，default 空串', () => {
    // 触发装饰器注册
    expect(ViewerToUser).toBeDefined();
    const cols = getMetadataArgsStorage().columns.filter(
      (c) => c.target === ViewerToUser && c.propertyName === 'realName',
    );
    expect(cols.length).toBe(1);
    const opts = cols[0].options as any;
    expect(opts.name).toBe('real_name');
    expect(opts.length).toBe(32);
    expect(opts.default === '' || opts.default === undefined).toBe(true);
  });

  it('无 unique Index 绑在 real_name（空值不参与唯一，D8）', () => {
    const indexes = getMetadataArgsStorage().indices.filter(
      (i) => i.target === ViewerToUser,
    );
    const uniqueOnReal = indexes.some(
      (i) =>
        i.unique &&
        Array.isArray(i.columns) &&
        i.columns.includes('realName' as never),
    );
    expect(uniqueOnReal).toBe(false);
  });
});

describe('DTO realName transform+validate (D7/D18)', () => {
  it('CreateViewerDto：trim；undefined 保持；31字+两侧空格通过；33字失败', async () => {
    const trimmed = plainToInstance(CreateViewerDto, {
      phone: '13800138000',
      realName: '  张三  ',
    });
    expect(trimmed.realName).toBe('张三');
    expect(
      (await validate(trimmed)).filter((e) => e.property === 'realName'),
    ).toHaveLength(0);

    const missing = plainToInstance(CreateViewerDto, {
      phone: '13800138000',
    });
    expect(missing.realName).toBeUndefined();

    const padded31 = plainToInstance(CreateViewerDto, {
      phone: '13800138000',
      realName: `  ${'字'.repeat(31)}  `,
    });
    expect(padded31.realName).toBe('字'.repeat(31));
    expect(
      (await validate(padded31)).filter((e) => e.property === 'realName'),
    ).toHaveLength(0);

    const tooLong = plainToInstance(CreateViewerDto, {
      phone: '13800138000',
      realName: '字'.repeat(33),
    });
    const errs = await validate(tooLong);
    const realNameErr = errs.find((e) => e.property === 'realName');
    expect(realNameErr).toBeDefined();
    expect(Object.values(realNameErr!.constraints ?? {})).toContain(
      REAL_NAME_TOO_LONG_MSG,
    );
  });

  it('UpdateViewerDto：trim；仅空白→空串（清空）；31+空格通过；33失败', async () => {
    const trimmed = plainToInstance(UpdateViewerDto, {
      viewerId: 'v1',
      realName: '  李四  ',
    });
    expect(trimmed.realName).toBe('李四');
    expect(
      (await validate(trimmed)).filter((e) => e.property === 'realName'),
    ).toHaveLength(0);

    const clear = plainToInstance(UpdateViewerDto, {
      viewerId: 'v1',
      realName: '   ',
    });
    expect(clear.realName).toBe('');
    expect(
      (await validate(clear)).filter((e) => e.property === 'realName'),
    ).toHaveLength(0);

    const padded31 = plainToInstance(UpdateViewerDto, {
      viewerId: 'v1',
      realName: `  ${'字'.repeat(31)}  `,
    });
    expect(padded31.realName).toBe('字'.repeat(31));
    expect(
      (await validate(padded31)).filter((e) => e.property === 'realName'),
    ).toHaveLength(0);

    const tooLong = plainToInstance(UpdateViewerDto, {
      viewerId: 'v1',
      realName: '字'.repeat(33),
    });
    const errs = await validate(tooLong);
    const realNameErr = errs.find((e) => e.property === 'realName');
    expect(realNameErr).toBeDefined();
    expect(Object.values(realNameErr!.constraints ?? {})).toContain(
      REAL_NAME_TOO_LONG_MSG,
    );
  });

  it('DTO transform 后「张三」与「 张三 」同为张三（重名口径）', () => {
    const a = plainToInstance(UpdateViewerDto, {
      viewerId: 'v1',
      realName: '张三',
    });
    const b = plainToInstance(UpdateViewerDto, {
      viewerId: 'v1',
      realName: ' 张三 ',
    });
    expect(a.realName).toBe(b.realName);
    expect(a.realName).toBe('张三');
  });

  it('ViewerResponseDto 构造写入 realName', () => {
    const viewer = {
      id: 'v1',
      nickname: 'n',
      avatar: '',
      email: '',
      phone: '13800138000',
      created_at: new Date(),
      updated_at: new Date(),
    } as any;
    const dto = new ViewerResponseDto(viewer, [], false, true, '真名');
    expect(dto.realName).toBe('真名');
  });
});

