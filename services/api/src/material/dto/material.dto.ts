import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { MaterialReplaceUploadCredential } from '../../cos/cos.service';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsEnum,
  IsArray,
  Min,
  MaxLength,
  MinLength,
  ValidateNested,
  IsUrl,
  IsBoolean,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { MaterialStatus, MaterialType } from '../entity/material.entity';

export class UploadMaterialItemDto {
  @ApiProperty({
    description: '素材名称',
  })
  @IsString()
  @MinLength(1)
  // 与 material.title（varchar(200)）同口径：在入口先拦超长名。
  // 注：服务端已会夹取派生 title（保证落库 ≤200），这里拦是为了避免创建出「名字被截断」的素材
  @MaxLength(200)
  title: string;

  @ApiProperty({
    description: '文件名称',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  filename: string;

  @ApiProperty({
    description: '文件大小, 单位B(字节)',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @Min(0)
  size: number;

  @ApiProperty({
    description: '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件',
    enum: MaterialType,
  })
  @IsEnum(MaterialType)
  type: MaterialType;

  @ApiPropertyOptional({
    description: '分组id，不传则不属于任何分组',
  })
  @IsOptional()
  @Transform(({ value }) => (value ? Number(value) : undefined))
  @IsNumber()
  groupId?: number;

  @ApiPropertyOptional({
    description: '标签',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  tag?: string;

  @ApiPropertyOptional({
    description: '描述',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  describ?: string;

  @ApiPropertyOptional({
    description: '关联的视频id（当type为video时使用）',
  })
  @IsOptional()
  @IsString()
  videoPoolId?: string;

  @ApiPropertyOptional({
    description: 'OSS可访问地址（上传时可为空，上传成功后更新）',
  })
  @IsOptional()
  @IsString()
  fileUrl?: string;
}

export class UploadMaterialDto {
  @ApiProperty({
    description: '上传的素材列表',
    type: () => UploadMaterialItemDto,
    isArray: true,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UploadMaterialItemDto)
  materials: UploadMaterialItemDto[];
}

export class GetMaterialListDto {
  @ApiPropertyOptional({
    description: '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件',
    enum: MaterialType,
  })
  @IsNotEmpty()
  @IsEnum(MaterialType)
  type: MaterialType;

  @ApiPropertyOptional({
    description: '分组id',
  })
  @IsOptional()
  @Transform(({ value }) => (value ? Number(value) : undefined))
  @IsNumber()
  groupId?: number;

  @ApiPropertyOptional({
    description: '关键词（搜索标题或文件名）',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({
    description:
      '素材上传状态：preuploading-上传中，success-成功，error-失败（不返回 deleted）',
    enum: ['preuploading', 'success', 'error'],
  })
  @IsOptional()
  @IsEnum(['preuploading', 'success', 'error'])
  status?: MaterialStatus;

  @ApiPropertyOptional({
    description: '页码',
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: '每页数量',
    default: 20,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsNumber()
  @Min(1)
  pageSize?: number;
}

export class GetGroupListDto {
  @ApiPropertyOptional({
    description: '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件',
    enum: MaterialType,
  })
  @IsOptional()
  @IsEnum(MaterialType)
  type?: MaterialType;

  @ApiPropertyOptional({
    description: '父级分组id，不传则只返回顶层分组',
  })
  @IsOptional()
  @Transform(({ value }) => (value ? Number(value) : undefined))
  @IsNumber()
  parentId?: number;

  @ApiPropertyOptional({
    description:
      '素材上传状态：preuploading-上传中，success-成功，error-失败（不返回 deleted）',
    enum: ['preuploading', 'success', 'error'],
  })
  @IsOptional()
  @IsEnum(['preuploading', 'success', 'error'])
  status?: MaterialStatus;
}

export class CreateMaterialGroupDto {
  @ApiProperty({
    description: '分组名称',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name: string;

  @ApiPropertyOptional({
    description: '排序顺序',
    default: 0,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 0)
  @IsNumber()
  sortOrder?: number;

  @ApiPropertyOptional({
    description: '父级分组id，不传则为顶层分组',
  })
  @IsOptional()
  @Transform(({ value }) => (value ? Number(value) : undefined))
  @IsNumber()
  parentId?: number;

  @ApiPropertyOptional({
    description:
      '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件；顶层分组必填，子分组自动继承父级素材类型',
    enum: MaterialType,
  })
  @IsOptional()
  @IsEnum(MaterialType)
  type?: MaterialType;
}

export class UpdateMaterialGroupDto {
  @ApiProperty({
    description: '分组名称',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description: '排序顺序',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 0)
  @IsNumber()
  sortOrder?: number;
}

export class MoveMaterialDto {
  @ApiProperty({
    description: '素材id列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @IsString({ each: true })
  materialIds: string[];

  @ApiProperty({
    description: '目标分组id',
  })
  @Transform(({ value }) => Number(value))
  @IsNumber()
  groupId: number;
}

export class DeleteMaterialDto {
  @ApiProperty({
    description: '素材id列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @IsString({ each: true })
  materialIds: string[];

  @ApiPropertyOptional({
    description:
      '是否强制删除：素材被专栏学习资料引用时，缺省拦截并返回引用列表，传 true 才执行软删',
    type: Boolean,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

export class UpdateMaterialDto {
  @ApiPropertyOptional({
    description: '标题',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    description: '标签',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  tag?: string;

  @ApiPropertyOptional({
    description: '描述',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  describ?: string;
}

export class MaterialResponseDto {
  @ApiProperty({ description: '素材id' })
  materialId: string;

  @ApiProperty({ description: '用户id' })
  userid: string;

  @ApiProperty({ description: '素材类型', enum: MaterialType })
  type: MaterialType;

  @ApiProperty({ description: '标题' })
  title?: string;

  @ApiProperty({ description: '原始文件名' })
  originalFilename: string;

  @ApiProperty({ description: '文件大小（字节）' })
  fileSize: number;

  @ApiProperty({ description: 'OSS可访问地址' })
  fileUrl: string;

  @ApiProperty({ description: '分组id' })
  group_id?: number | null;

  @ApiProperty({ description: '分组名称' })
  groupName?: string;

  @ApiProperty({ description: '关联的视频id' })
  videoPoolId?: string;

  @ApiPropertyOptional({
    description: '视频首图（仅 type=video 时从视频 ext.first_image 带出）',
  })
  firstImage?: string;

  @ApiProperty({ description: 'MIME类型' })
  mimeType?: string;

  @ApiProperty({ description: '状态' })
  status: string;

  @ApiPropertyOptional({
    description: '素材标签列表（来自 material_tag + material_to_tag）',
    type: 'array',
    items: {
      type: 'object',
      properties: {
        tagId: { type: 'string', description: '标签ID' },
        name: { type: 'string', description: '标签名称' },
        color: { type: 'string', description: '标签颜色' },
      },
    },
  })
  tags?: { tagId: string; name: string; color?: string }[];

  @ApiProperty({ description: '标签（遗留字段，建议使用 tags）' })
  tag?: string;

  @ApiProperty({ description: '描述' })
  describ?: string;

  @ApiProperty({ description: '创建时间' })
  ptime?: Date;

  @ApiProperty({ description: '修改时间' })
  lmodify?: Date;

  @ApiProperty({ description: '视频分辨率，比如720x544' })
  resolution?: string;

  @ApiPropertyOptional({
    description:
      '素材分享链接（非视频素材：{观看域或自定义域名}/material/{materialId}；video 素材为空串）',
  })
  shareUrl?: string;
}

export class MaterialGroupResponseDto {
  @ApiProperty({ description: '分组id' })
  id: number;

  @ApiProperty({ description: '用户id' })
  userid: string;

  @ApiProperty({ description: '分组名称' })
  name: string;

  @ApiProperty({
    description: '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件',
    enum: MaterialType,
  })
  type: MaterialType;

  @ApiProperty({ description: '排序顺序' })
  sortOrder: number;

  @ApiProperty({
    description: '父级分组id，NULL 表示顶层分组',
    required: false,
  })
  parentId?: number;

  @ApiProperty({ description: '素材数量' })
  materialCount?: number;

  @ApiProperty({
    description: '子分组数量（直接子分组个数，不包含更深层级）',
    required: false,
  })
  childGroupCount?: number;

  @ApiProperty({ description: '创建时间' })
  ptime?: Date;

  @ApiProperty({ description: '修改时间' })
  lmodify?: Date;
}

export class MaterialListResponseDto {
  @ApiProperty({
    description: '素材列表',
    type: () => MaterialResponseDto,
    isArray: true,
  })
  list: MaterialResponseDto[];

  @ApiProperty({ description: '总数' })
  total: number;

  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页数量' })
  pageSize: number;
}

export class UploadMaterialSuccessDto {
  @ApiProperty({
    description: '素材id',
  })
  @IsString()
  materialId: string;

  @ApiProperty({
    description: 'OSS可访问地址',
  })
  @IsUrl()
  fileUrl: string;
}

export class UploadMaterialFailDto {
  @ApiProperty({
    description: '素材id',
  })
  @IsString()
  materialId: string;

  @ApiPropertyOptional({
    description: '失败原因',
  })
  @IsOptional()
  @IsString()
  failReason?: string;
}

export class CancelMaterialUploadDto {
  @ApiProperty({
    description: '素材id列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @IsString({ each: true })
  materialIdList: string[];
}

export class MaterialHeartBeatItemDto {
  @ApiProperty({
    description: '素材id',
  })
  @IsString()
  materialId: string;
}

export class UploadMaterialHeartBeatDto {
  @ApiProperty({
    description: '心跳列表',
    type: () => MaterialHeartBeatItemDto,
    isArray: true,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialHeartBeatItemDto)
  materials: MaterialHeartBeatItemDto[];
}

/**
 * 素材替换上传凭证（#23526 D3）。
 * 前端用 `upload` 里的 STS 直传 `tempKey`，成功后调 replace-success 由服务端覆盖到 `targetKey`。
 */
export class MaterialReplaceCredentialDto {
  @ApiProperty({
    description: '素材当前 OSS object key（替换后仍是它，链接不变）',
  })
  targetKey: string;

  @ApiProperty({ description: '临时 OSS object key（覆盖成功后由服务端删除）' })
  tempKey: string;

  @ApiProperty({ description: '允许上传的最大字节数' })
  maxFileSize: number;

  @ApiProperty({
    description: '云端为STS；私有化为不含长期秘密的RustFS POST policy，provider=rustfs',
    type: 'object',
    properties: {
      AccessKeyId: { type: 'string' },
      AccessKeySecret: { type: 'string' },
      SecurityToken: { type: 'string' },
      bucket: { type: 'string' },
      endpoint: { type: 'string' },
      domain: { type: 'string' },
      cdnDomain: { type: 'string' },
      provider: { type: 'string', enum: ['tencent-cos', 'rustfs'] },
      dir: { type: 'string' },
      postPolicy: { type: 'object', properties: { url: { type: 'string' }, fields: { type: 'object', additionalProperties: { type: 'string' } } } },
    },
  })
  upload: MaterialReplaceUploadCredential['upload'];
}

/** 替换成功上报（服务端不信任客户端传的 key / 文件名，只作参考） */
export class ReplaceMaterialSuccessDto {
  @ApiProperty({ description: '直传成功后上报的临时 object key' })
  @IsString()
  @IsNotEmpty()
  tempKey: string;

  @ApiProperty({ description: '替换后的原始文件名' })
  @IsString()
  @IsNotEmpty()
  // 与 material.title（varchar(200)）同口径：在入口先拦超长文件名。
  // 注：派生 title 由服务端夹取保证 ≤200，这里拦是为了避免「先直传再 400」的无效上传
  @MaxLength(200)
  fileName: string;

  @ApiProperty({ description: '替换后的文件大小，单位：字节' })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @Min(0)
  fileSize: number;
}

/** 取消替换：清理已直传的临时对象 */
export class ReplaceMaterialCancelDto {
  @ApiProperty({ description: '要清理的临时 object key' })
  @IsString()
  @IsNotEmpty()
  tempKey: string;
}

/** 免登录公开的素材预览信息（#23525 D2） */
export class MaterialPreviewDto {
  @ApiProperty({ description: '素材id' })
  materialId: string;

  @ApiProperty({
    description: '素材类型（video 不支持预览）',
    enum: ['pdf', 'audio', 'image'],
  })
  type: 'pdf' | 'audio' | 'image';

  @ApiProperty({ description: '素材标题' })
  title: string;

  @ApiProperty({ description: '原始文件名' })
  originalFilename: string;

  @ApiProperty({ description: '文件大小（字节）' })
  fileSize: number;

  @ApiPropertyOptional({ description: 'MIME类型' })
  mimeType?: string | null;

  @ApiProperty({ description: '文件直链（下载用）' })
  fileUrl: string;

  @ApiProperty({ description: '素材归属主账号（ccUserId），供观看页拉页脚' })
  userid: string;
}
