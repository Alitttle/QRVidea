/**
 * PQYO-22908 需求3：专栏级防录屏配置（ColumnAntiRecordConfig）DTO / DDL 契约验收测试。
 *
 * 契约来源：docs/execution-plan.md §2.1（存储 + JSON 形状 + DTO 全校验）
 * + 根 CONTEXT.md D5（默认关闭、不回填）/ D6（nicknamePhone 两分支）。
 * - CreateVideoColumnDto.antiRecord? / UpdateVideoColumnDto.antiRecord?
 *   （@IsOptional + @ValidateNested + @Type，class-validator 全校验）
 * - 校验边界对齐点播弹窗：enabled 布尔、type 二选一、contentType 三选一、
 *   fixed 内容必填且 marquee ≤50 / watermark ≤20、marqueeFontSize 1~256、
 *   opacity 0~100、marqueeSpeed ∈ 点播档位、watermarkFontSize ∈ small/middle/large
 * - 响应 DTO（VideoColumnResponseDto 基类）带 antiRecord + @ApiProperty（管理端回显 §2.2）
 * - db/video-column-anti-record.sql：ALTER TABLE video_column ADD COLUMN anti_record_config
 *   TEXT NULL（NULL=关闭，D5），不允许 UPDATE 回填
 * - JSON 形状单点定义在 src/video-column/anti-record-config.ts
 *
 * 实现落地前为红。
 */
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateVideoColumnDto } from './dto/create-video-column.dto';
import { UpdateVideoColumnDto } from './dto/update-video-column.dto';

const MARQUEE_SPEED_GEARS = ['60', '140', '200', '270', '340'];

function baseCreatePlain() {
  return { columnName: '测试专栏' };
}

function errorProps(errors: Awaited<ReturnType<typeof validate>>) {
  const props = new Set<string>();
  for (const e of errors) {
    props.add(e.property);
    for (const child of e.children || []) {
      props.add(`${e.property}.${child.property}`);
    }
  }
  return props;
}

describe('CreateVideoColumnDto.antiRecord (execution-plan §2.1)', () => {
  it('is optional (absent passes validation)', async () => {
    const dto = plainToInstance(CreateVideoColumnDto, baseCreatePlain());
    const errors = await validate(dto);
    expect(errorProps(errors).has('antiRecord')).toBe(false);
  });

  it('accepts a full marquee config including nicknamePhone (D6)', async () => {
    const dto = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: {
        enabled: true,
        type: 'marquee',
        marqueeType: 'nicknamePhone',
        marqueeFontSize: 22,
        marqueeFontColor: '#000000',
        marqueeOpacity: 80,
        marqueeShowMode: 'roll',
        marqueeSpeed: '270',
        marqueeDoubleEnabled: 'N',
      },
    });
    const errors = await validate(dto);
    expect(errorProps(errors).has('antiRecord')).toBe(false);
    expect((dto as any).antiRecord.marqueeType).toBe('nicknamePhone');
  });

  it('accepts a watermark config with nicknamePhone (D6 两分支)', async () => {
    const dto = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: {
        enabled: true,
        type: 'watermark',
        watermarkType: 'nicknamePhone',
        watermarkFontSize: 'middle',
        watermarkOpacity: 30,
      },
    });
    const errors = await validate(dto);
    expect(errorProps(errors).has('antiRecord')).toBe(false);
  });

  it('rejects non-boolean enabled', async () => {
    for (const bad of ['Y', 'yes', 1, 'true']) {
      const dto = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: bad, type: 'marquee' },
      });
      const errors = await validate(dto);
      expect(errorProps(errors).has('antiRecord')).toBe(true);
    }
  });

  it('rejects type outside marquee/watermark', async () => {
    for (const bad of ['hologram', '', 'MARQUEE', null]) {
      const dto = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: true, type: bad },
      });
      const errors = await validate(dto);
      expect(errorProps(errors).has('antiRecord')).toBe(true);
    }
  });

  it('rejects contentType outside fixed/nickname/nicknamePhone', async () => {
    for (const bad of ['phone', '', 'nickname_phone']) {
      const marquee = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: true, type: 'marquee', marqueeType: bad },
      });
      expect(errorProps(await validate(marquee)).has('antiRecord')).toBe(true);

      const watermark = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: true, type: 'watermark', watermarkType: bad },
      });
      expect(errorProps(await validate(watermark)).has('antiRecord')).toBe(
        true,
      );
    }
  });

  it('requires fixed content (marquee ≤50 / watermark ≤20，对齐点播)', async () => {
    const emptyMarquee = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: { enabled: true, type: 'marquee', marqueeType: 'fixed', marquee: '' },
    });
    expect(errorProps(await validate(emptyMarquee)).has('antiRecord')).toBe(true);

    const longMarquee = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: {
        enabled: true,
        type: 'marquee',
        marqueeType: 'fixed',
        marquee: 'x'.repeat(51),
      },
    });
    expect(errorProps(await validate(longMarquee)).has('antiRecord')).toBe(true);

    const okMarquee = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: {
        enabled: true,
        type: 'marquee',
        marqueeType: 'fixed',
        marquee: 'x'.repeat(50),
      },
    });
    expect(errorProps(await validate(okMarquee)).has('antiRecord')).toBe(false);

    const longWatermark = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: {
        enabled: true,
        type: 'watermark',
        watermarkType: 'fixed',
        watermarkContent: 'x'.repeat(21),
      },
    });
    expect(errorProps(await validate(longWatermark)).has('antiRecord')).toBe(true);

    const okWatermark = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      antiRecord: {
        enabled: true,
        type: 'watermark',
        watermarkType: 'fixed',
        watermarkContent: 'x'.repeat(20),
      },
    });
    expect(errorProps(await validate(okWatermark)).has('antiRecord')).toBe(false);
  });

  it('validates fontSize / opacity / speed / showMode / doubleEnabled ranges', async () => {
    const marqueeCases: Record<string, unknown>[] = [
      { marqueeFontSize: 0 },
      { marqueeFontSize: 257 },
      { marqueeOpacity: -1 },
      { marqueeOpacity: 101 },
      { marqueeSpeed: '999' },
      { marqueeShowMode: 'spin' },
      { marqueeDoubleEnabled: 'X' },
    ];
    for (const over of marqueeCases) {
      const dto = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: true, type: 'marquee', ...over },
      });
      expect(errorProps(await validate(dto)).has('antiRecord')).toBe(true);
    }

    const watermarkCases: Record<string, unknown>[] = [
      { watermarkFontSize: 'huge' },
      { watermarkOpacity: 101 },
      { watermarkOpacity: -1 },
    ];
    for (const over of watermarkCases) {
      const dto = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: true, type: 'watermark', ...over },
      });
      expect(errorProps(await validate(dto)).has('antiRecord')).toBe(true);
    }

    for (const gear of MARQUEE_SPEED_GEARS) {
      const dto = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        antiRecord: { enabled: true, type: 'marquee', marqueeSpeed: gear },
      });
      expect(errorProps(await validate(dto)).has('antiRecord')).toBe(false);
    }
  });
});

describe('UpdateVideoColumnDto.antiRecord (execution-plan §2.2)', () => {
  it('is optional (absent = 不改动)', async () => {
    const dto = plainToInstance(UpdateVideoColumnDto, { columnName: '改名' });
    const errors = await validate(dto);
    expect(errorProps(errors).has('antiRecord')).toBe(false);
    expect((dto as any).antiRecord).toBeUndefined();
  });

  it('accepts explicit { enabled: false } (显式关闭)', async () => {
    const dto = plainToInstance(UpdateVideoColumnDto, {
      antiRecord: { enabled: false },
    });
    const errors = await validate(dto);
    expect(errorProps(errors).has('antiRecord')).toBe(false);
    expect((dto as any).antiRecord.enabled).toBe(false);
  });

  it('rejects invalid nested config the same way as create', async () => {
    const dto = plainToInstance(UpdateVideoColumnDto, {
      antiRecord: { enabled: true, type: 'hologram' },
    });
    const errors = await validate(dto);
    expect(errorProps(errors).has('antiRecord')).toBe(true);
  });
});

describe('response dto carries antiRecord (execution-plan §2.2 回显)', () => {
  it('VideoColumnResponseDto declares antiRecord with @ApiProperty', () => {
    const source = readFileSync(
      join(__dirname, 'dto', 'query-video-column.dto.ts'),
      'utf8',
    );
    const baseDtoBody = source.match(
      /export class VideoColumnResponseDto[\s\S]*?\n}/,
    );
    expect(baseDtoBody).not.toBeNull();
    const body = (baseDtoBody || [])[0] || '';
    expect(body).toMatch(/@ApiProperty\(/);
    expect(body).toMatch(/antiRecord/);
  });

  it('video list item dto declares antiRecordEnabled (execution-plan §2.3)', () => {
    const source = readFileSync(
      join(__dirname, 'dto', 'query-video-column.dto.ts'),
      'utf8',
    );
    const itemBody = source.match(
      /export class VideoColumnVideoListResponseItemDto[\s\S]*?\n}/,
    );
    expect(itemBody).not.toBeNull();
    expect(itemBody![0]).toMatch(/antiRecordEnabled/);
    expect(itemBody![0]).toMatch(/@ApiProperty\(/);
  });
});

describe('DDL sediment (execution-plan §2.1 / D5)', () => {
  it('db/video-column-anti-record.sql adds nullable anti_record_config and never backfills', () => {
    const sql = readFileSync(
      join(__dirname, '..', '..', 'db', 'video-column-anti-record.sql'),
      'utf8',
    );
    expect(sql).toMatch(/ALTER TABLE\s+`?video_column`?/i);
    expect(sql).toMatch(/anti_record_config/);
    expect(sql).toMatch(/TEXT/i);
    expect(sql).toMatch(/NULL/i);
    expect(sql).toMatch(/防录屏/);
    // D5 存量零感知：不允许 UPDATE 回填语句
    expect(sql).not.toMatch(/UPDATE\s+`?video_column`?/i);
  });
});

describe('single-point JSON shape module (execution-plan §2.1)', () => {
  it('src/video-column/anti-record-config.ts exists and defines the shape + pure helpers', () => {
    const path = join(__dirname, 'anti-record-config.ts');
    expect(existsSync(path)).toBe(true);
    const source = readFileSync(path, 'utf8');
    expect(source).toMatch(/ColumnAntiRecordConfig/);
    expect(source).toMatch(/nicknamePhone/);
    // 观看端最小暴露投影（§2.3）与身份串组装（§2.3 / D3 / D4）单点在此
    expect(source).toMatch(/toPublicColumnAntiRecord/);
    expect(source).toMatch(/buildColumnAntiRecordIdentity/);
  });

  it('entity declares the anti_record_config column (TEXT NULL)', () => {
    const source = readFileSync(
      join(__dirname, 'entities', 'video-column.entity.ts'),
      'utf8',
    );
    expect(source).toMatch(/anti_record_config/);
    expect(source).toMatch(/antiRecordConfig/);
  });
});

describe('ADR sediment (execution-plan §2.4)', () => {
  it('docs/adr/000x-column-anti-record-context-signal.md exists (编号接续仓内既有)', () => {
    const adrDir = join(__dirname, '..', '..', 'docs', 'adr');
    expect(existsSync(adrDir)).toBe(true);
    const files = readdirSync(adrDir);
    const hit = files.find((f) => /column-anti-record-context-signal/.test(f));
    expect(hit).toBeDefined();
    expect(hit).toMatch(/^\d{4}-/);
    const source = readFileSync(join(adrDir, hit!), 'utf8');
    // ADR 必须解释：为何用 code 通道带 rid+id、为何不带 token、兼容策略
    expect(source).toMatch(/rid/);
    expect(source).toMatch(/token/i);
  });
});
