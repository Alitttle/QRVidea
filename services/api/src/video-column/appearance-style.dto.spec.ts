/**
 * PQYO-22908 需求1：专栏外观风格（AppearanceStyle）DTO / 契约层验收测试。
 *
 * 契约来源：docs/execution-plan.md §1 / §2.2 / §2.4 + 根 CONTEXT.md D3 / D4。
 * - 枚举值 camelCase：white / deepBlue / red / gold / whiteSlide
 * - CreateVideoColumnDto.appearanceStyle?（@IsOptional + @IsIn 枚举）
 * - UpdateVideoColumnDto.appearanceStyle?（同上）
 * - 响应 DTO（VideoColumnResponseDto 基类）带 appearanceStyle + @ApiProperty
 *
 * 本文件为验收契约：实现落地前为红。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AppearanceStyle,
  CreateVideoColumnDto,
} from './dto/create-video-column.dto';
import { UpdateVideoColumnDto } from './dto/update-video-column.dto';

const VALID_STYLES = ['white', 'deepBlue', 'red', 'gold', 'whiteSlide'];

function baseCreatePlain() {
  return { columnName: '测试专栏' };
}

describe('AppearanceStyle enum (execution-plan §1 / CONTEXT D3)', () => {
  it('exports the 5 camelCase enum values', () => {
    expect(AppearanceStyle.WHITE).toBe('white');
    expect(AppearanceStyle.DEEP_BLUE).toBe('deepBlue');
    expect(AppearanceStyle.RED).toBe('red');
    expect(AppearanceStyle.GOLD).toBe('gold');
    expect(AppearanceStyle.WHITE_SLIDE).toBe('whiteSlide');
    expect(Object.values(AppearanceStyle).sort()).toEqual(
      [...VALID_STYLES].sort(),
    );
  });
});

describe('CreateVideoColumnDto.appearanceStyle', () => {
  it('is optional (absent passes validation)', async () => {
    const dto = plainToInstance(CreateVideoColumnDto, baseCreatePlain());
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).not.toContain('appearanceStyle');
  });

  it.each(VALID_STYLES)('accepts %s', async (style) => {
    const dto = plainToInstance(CreateVideoColumnDto, {
      ...baseCreatePlain(),
      appearanceStyle: style,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).not.toContain('appearanceStyle');
    expect(dto.appearanceStyle).toBe(style);
  });

  it('rejects values outside the enum (e.g. purple / 蓝色 / White)', async () => {
    for (const bad of ['purple', '蓝色', 'White', 'white-slide', '']) {
      const dto = plainToInstance(CreateVideoColumnDto, {
        ...baseCreatePlain(),
        appearanceStyle: bad,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('appearanceStyle');
    }
  });
});

describe('UpdateVideoColumnDto.appearanceStyle', () => {
  it('is optional (absent passes validation)', async () => {
    const dto = plainToInstance(UpdateVideoColumnDto, { columnName: '改名' });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).not.toContain('appearanceStyle');
  });

  it.each(VALID_STYLES)('accepts %s', async (style) => {
    const dto = plainToInstance(UpdateVideoColumnDto, {
      appearanceStyle: style,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).not.toContain('appearanceStyle');
    expect(dto.appearanceStyle).toBe(style);
  });

  it('rejects values outside the enum', async () => {
    const dto = plainToInstance(UpdateVideoColumnDto, {
      appearanceStyle: 'neon',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('appearanceStyle');
  });
});

describe('response dto carries appearanceStyle (execution-plan §2.4)', () => {
  it('VideoColumnResponseDto declares appearanceStyle with @ApiProperty', () => {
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
    expect(body).toMatch(/appearanceStyle/);
  });
});

describe('DDL sediment (execution-plan §1)', () => {
  it('db/video-column-appearance-style.sql adds appearance_style varchar(20) default whiteSlide', () => {
    const sql = readFileSync(
      join(__dirname, '..', '..', 'db', 'video-column-appearance-style.sql'),
      'utf8',
    );
    expect(sql).toMatch(/ALTER TABLE\s+`?video_column`?/i);
    expect(sql).toMatch(/appearance_style/);
    expect(sql).toMatch(/varchar\(20\)/i);
    expect(sql).toMatch(/NOT NULL/i);
    expect(sql).toMatch(/DEFAULT\s+'whiteSlide'/i);
    // 存量不回填（D4）：不允许出现 UPDATE 回填语句
    expect(sql).not.toMatch(/UPDATE\s+`?video_column`?/i);
  });
});
