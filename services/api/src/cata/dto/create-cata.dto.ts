// src/cata/dto/create-cata.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  MaxLength,
  IsNumber,
  IsArray,
  IsBoolean,
  IsIn,
} from 'class-validator';
import { CataProfile } from '../entity/cata_profile.entity';
import { Transform } from 'class-transformer';

export enum CataTreeSort {
  /** 日期升序（默认） */
  DATE_ASC = 'dateAsc',

  /** 日期降序 */
  DATE_DESC = 'dateDesc',

  /** 名称排序 */
  NAME = 'name',
}

export class CreateCataDto {
  @ApiProperty({
    description: '父分类ID',
    required: false,
  })
  @IsOptional()
  parentid?: number = 1;

  @ApiProperty({ description: '分类名称', required: true })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  cataname: string;
}

export class CreateCataResDto {
  // cataid
  @ApiProperty({ description: '分类ID', required: true })
  @IsNumber()
  @IsNotEmpty()
  cataid: number;
}

export class CataItemDto {
  @ApiProperty({ description: '分类ID', required: true })
  @IsNumber()
  @IsNotEmpty()
  cataid: number;

  @ApiProperty({ description: '父分类ID', required: true })
  @IsNumber()
  @IsNotEmpty()
  parentid: number;

  @ApiProperty({ description: '分类名称', required: true })
  @IsString()
  @IsNotEmpty()
  cataname: string;

  @ApiProperty({ description: '分类层次', required: true })
  @IsString()
  @IsNotEmpty()
  catatree: string;

  @ApiProperty({ description: '分类类型', required: true })
  @IsNumber()
  @IsNotEmpty()
  catatype: number;

  @ApiProperty({ description: '视频数量', required: true })
  @IsNumber()
  @IsNotEmpty()
  articles: number;

  @ApiProperty({ description: '一级分类设置信息', required: true })
  @IsString()
  @IsOptional()
  cataProfile?: CataProfile;

  @ApiProperty({
    description: '一级分类设置信息（同 cataProfile）',
    required: true,
  })
  @IsString()
  @IsOptional()
  profile?: CataProfile;

  @ApiProperty({
    description: '子分类列表',
    required: true,
    type: () => CataItemDto,
    isArray: true,
  })
  @IsArray()
  @IsOptional()
  children?: CataItemDto[];
}

export class ChangeCataDto {
  @ApiProperty({
    description: '目标分类ID',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  targetCataid: number;

  @ApiProperty({
    description: '是否全选',
  })
  @IsBoolean()
  @IsNotEmpty()
  isAll: boolean;

  @ApiProperty({
    description: '视频ID列表',
  })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty()
  vids: string[];

  @ApiProperty({
    required: false,
    description: '当前分类ID(全选时用)',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @IsOptional()
  currentCataid?: number;

  @ApiProperty({
    required: false,
    description: '搜索关键词',
  })
  @IsString()
  @IsOptional()
  keyword?: string;

  @ApiProperty({
    required: false,
    description: '视频状态',
  })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiProperty({
    required: false,
    description: '搜索类型',
  })
  @IsString()
  @IsOptional()
  searchType?: string;

  @ApiProperty({
    required: false,
    description: '是否包含子分类',
  })
  @IsBoolean()
  containSubCata?: boolean;

  @ApiProperty({
    required: false,
    description: '起始时间',
  })
  @IsNumber()
  @IsOptional()
  startTime?: number;

  @ApiProperty({
    required: false,
    description: '结束时间',
  })
  @IsNumber()
  @IsOptional()
  endTime?: number;
}

export class UpdateCataDto {
  @ApiProperty({ description: '分类名称', example: '新分类名称' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  cataname: string;
}

export class MoveCataDto {
  @ApiProperty({ description: '目标分类ID', example: 2 })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @IsNotEmpty()
  destCataid: number;
}

export class SettingsDto {
  @ApiProperty({ description: '是否启用设置', example: 'Y' })
  @IsString()
  @IsNotEmpty()
  isSettings: string;

  @ApiProperty({ description: '是否保持源文件', example: 0 })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @IsNotEmpty()
  keepSource: number;
}

export class GetAllCataQueryDto {
  @ApiProperty({ description: '分类树前缀', required: false })
  @IsOptional()
  @IsString()
  catatree?: string;

  @ApiProperty({
    description: '是否返回一级分类配置',
    required: false,
    example: 'Y',
  })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'])
  showProfile?: 'Y' | 'N';

  @ApiProperty({
    description: '是否统计根节点视频数',
    required: false,
    example: 'Y',
  })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'])
  countVideo?: 'Y' | 'N';

  @ApiProperty({ description: '排序方式', required: false, enum: CataTreeSort })
  @IsOptional()
  sort?: CataTreeSort;
}
