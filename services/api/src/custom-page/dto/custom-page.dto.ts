import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MinLength,
  MaxLength,
  IsUrl,
  IsNumber,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { CustomPageStatus } from '../entity/custom-page.entity';

export class CustomPageItemDto {
  @ApiProperty({ description: '自定义页面ID' })
  id: string;

  @ApiPropertyOptional({ description: '公司名称（超级管理员列表）' })
  company?: string;

  @ApiProperty({ description: '页面名称' })
  pageName: string;

  @ApiPropertyOptional({ description: '页面描述' })
  description?: string;

  @ApiProperty({
    description: '页面状态',
    enum: CustomPageStatus,
  })
  status: CustomPageStatus;

  @ApiPropertyOptional({ description: '草稿 HTML 片段地址' })
  htmlUrl?: string;

  @ApiPropertyOptional({ description: '草稿 CSS 地址' })
  cssUrl?: string;

  @ApiPropertyOptional({ description: '草稿 JS 地址' })
  jsUrl?: string;

  @ApiPropertyOptional({
    description: '发布后的完整 HTML 页面地址',
  })
  fullHtmlUrl?: string;

  @ApiPropertyOptional({
    description: '当前完整 HTML 内容的唯一 hash，用于判断页面是否被修改',
  })
  fullHtmlHash?: string;

  @ApiPropertyOptional({
    description: '创建时间',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: '最近更新时间',
  })
  updatedAt?: Date;

  @ApiPropertyOptional({
    description: '预览页地址（OSS 地址，约一天后自动删除）',
  })
  previewUrl?: string;
}

export class CustomPageListDto {
  @ApiPropertyOptional({
    description: '页码，从 1 开始',
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: '每页条数',
    default: 20,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsNumber()
  @Min(1)
  pageSize?: number;

  @ApiPropertyOptional({
    description: '按名称模糊搜索（pageName）',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  keyword?: string;

  @ApiPropertyOptional({
    description: '按账号筛选（超级管理员下钻）',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  userid?: string;
}

export class CustomPageListResDto {
  @ApiProperty({
    description: '当前页数据',
    type: () => CustomPageItemDto,
    isArray: true,
  })
  list: CustomPageItemDto[];

  @ApiProperty({
    description: '总条数',
  })
  total: number;
}

export class CreateCustomPageDto {
  @ApiProperty({
    description: '页面名称',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(255)
  pageName: string;

  @ApiPropertyOptional({
    description: '页面描述',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class UpdateCustomPageDto {
  @ApiPropertyOptional({
    description: '页面名称',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  pageName?: string;

  @ApiPropertyOptional({
    description: '页面描述',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    description:
      '草稿 HTML 片段地址（相对路径或完整 URL）；保存前服务端会请求该地址对应内容，与页面名称、描述一起做系统严禁词校验',
  })
  @IsOptional()
  @IsString()
  htmlUrl?: string;

  @ApiPropertyOptional({
    description: '草稿 CSS 地址',
  })
  @IsOptional()
  @IsString()
  cssUrl?: string;

  @ApiPropertyOptional({
    description: '草稿 JS 地址',
  })
  @IsOptional()
  @IsString()
  jsUrl?: string;

  @ApiPropertyOptional({
    description:
      '预览页地址（OSS 地址，由 get-meterial-credential 凭证上传得到），保存草稿后约一天后将从 OSS 删除',
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  previewUrl?: string;

  @ApiPropertyOptional({
    description: "页面状态，保存草稿时会传 'draft'",
    enum: CustomPageStatus,
  })
  @IsOptional()
  @IsEnum(CustomPageStatus)
  status?: CustomPageStatus;
}

export class PublishCustomPageDto {
  @ApiProperty({
    description:
      '合并后的完整 HTML 页面地址（发布用入口，<html>... 包含 CSS 和 JS）',
  })
  @IsString()
  @IsNotEmpty()
  @IsUrl()
  fullHtmlUrl: string;

  @ApiProperty({
    description: '当前页面内容的唯一 hash 值，用于后续判断页面是否被修改',
  })
  @IsString()
  @IsNotEmpty()
  fullHtmlHash: string;
}

export class ContentPresetCatalogItemDto {
  @ApiProperty({ description: '与前端内容预设列表中的 id 一致' })
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty({ description: '预设模块的简短说明，供模型选型' })
  @IsString()
  @IsNotEmpty()
  previewText: string;
}

export class ChatWithLlmDto {
  @ApiProperty({
    description: '用户聊天提问内容',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  message: string;

  @ApiProperty({
    description: '当前 GrapesJS 页面对应的 HTML',
  })
  @IsString()
  @IsNotEmpty()
  html: string;

  @ApiPropertyOptional({
    description:
      '侧栏组件预设目录（标题/正文/图片/导航等）。若提供，模型可选用占位标签 <id></id> 插入对应预设（id 须与列表一致）',
    type: [ContentPresetCatalogItemDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContentPresetCatalogItemDto)
  presetCatalog?: ContentPresetCatalogItemDto[];

  @ApiPropertyOptional({
    description:
      '底部导航多页结构说明（固定文案），供模型生成 page-container + bottom-nav；与前端约定字段名一致',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32000)
  bottomNavStructureGuide?: string;

  @ApiPropertyOptional({
    description:
      '预设优先策略与侧栏预设视觉规范（固定长文案），供模型尽量使用 <id></id> 占位并在无匹配时手写风格一致',
  })
  @IsOptional()
  @IsString()
  @MaxLength(48000)
  presetDesignGuide?: string;
}

export class ChatWithLlmResDto {
  @ApiProperty({
    description: 'LLM 修改后返回的新 HTML',
  })
  html: string;
}

export class ModifyTextWithLlmDto {
  @ApiPropertyOptional({
    description:
      '待处理的原文；可省略或传空字符串，此时模型仅根据提示词生成文本',
    default: '',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64000)
  text?: string;

  @ApiProperty({
    description: '对原文的修改说明，或在不传原文时的生成要求（必填）',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: '提示词不能为空' })
  @MaxLength(8000)
  prompt: string;
}
