import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUrl,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/** GET /user-video-category/tree 查询参数 */
export class ListUserVideoCategoryTreeQueryDto {
  @ApiPropertyOptional({
    description: '父分类 id，不传则返回第一级（根）分类',
    type: Number,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'parentId 必须是整数' })
  @Min(1, { message: 'parentId 必须大于等于 1' })
  parentId?: number;

  @ApiPropertyOptional({
    description: 'Polyv 用户 id',
    type: String,
    example: '1234567890',
  })
  @IsNotEmpty()
  @IsString()
  polyvUserId: string;
}

/** GET /user-video-category/:categoryId/items 查询参数（分页） */
export class ListUserVideoCategoryItemsQueryDto {
  @ApiPropertyOptional({
    description: '页码',
    type: Number,
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page 必须是整数' })
  @Min(1, { message: 'page 必须大于等于 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: '每页条数',
    type: Number,
    example: 10,
    default: 10,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize 必须是整数' })
  @Min(1, { message: 'pageSize 必须大于等于 1' })
  pageSize?: number = 10;
}

/** GET /user-video-category/:categoryId/items/detailed 查询参数 */
export class ListUserVideoCategoryItemsDetailedQueryDto {
  @ApiPropertyOptional({
    description: '页码',
    type: Number,
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page 必须是整数' })
  @Min(1, { message: 'page 必须大于等于 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: '每页条数',
    type: Number,
    example: 10,
    default: 10,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize 必须是整数' })
  @Min(1, { message: 'pageSize 必须大于等于 1' })
  pageSize?: number = 10;

  @ApiPropertyOptional({
    description: 'Polyv 用户 id',
    type: String,
    example: '1234567890',
  })
  @IsNotEmpty()
  @IsString()
  polyvUserId: string;
}

export class CreateUserVideoCategoryDto {
  @ApiProperty({ description: '分类名称' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  categoryName: string;

  @ApiPropertyOptional({
    description: '父分类 id，不传或 null 表示根分类',
    nullable: true,
  })
  @ValidateIf(
    (o: CreateUserVideoCategoryDto) =>
      o.parentId !== undefined && o.parentId !== null,
  )
  @IsInt()
  @Min(1)
  parentId?: number | null;

  @ApiPropertyOptional({ description: '同级排序，默认0' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({
    description: '分类封面图地址（非必填）',
    maxLength: 500,
  })
  @IsOptional()
  @Transform(({ value }): string | undefined => {
    if (value === '' || value === null) return undefined;
    return typeof value === 'string' ? value : undefined;
  })
  @IsString()
  @MaxLength(500)
  coverImageUrl?: string;

  @ApiPropertyOptional({
    description: '分类说明（非必填）',
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(({ value }): string | undefined => {
    if (value === '' || value === null) return undefined;
    return typeof value === 'string' ? value : undefined;
  })
  @IsString()
  @MaxLength(5000)
  description?: string;
}

export class UpdateUserVideoCategoryDto {
  @ApiProperty({ description: '分类 id' })
  @IsInt()
  @Min(1)
  categoryId: number;

  @ApiPropertyOptional({ description: '新名称' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  categoryName?: string;

  @ApiPropertyOptional({ description: '同级排序' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({
    description: '封面图地址；不传则不修改，传 null 或空字符串表示清空',
    nullable: true,
    maxLength: 500,
  })
  @IsOptional()
  @Transform(({ value }): string | null | undefined => {
    if (value === '') return null;
    if (value === undefined) return undefined;
    if (value === null) return null;
    return typeof value === 'string' ? value : undefined;
  })
  @ValidateIf(
    (o: UpdateUserVideoCategoryDto) =>
      o.coverImageUrl !== undefined && o.coverImageUrl !== null,
  )
  @IsUrl()
  @MaxLength(500)
  coverImageUrl?: string | null;

  @ApiPropertyOptional({
    description: '分类说明；不传则不修改，传 null 或空字符串表示清空',
    nullable: true,
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(({ value }): string | null | undefined => {
    if (value === '') return null;
    if (value === undefined) return undefined;
    if (value === null) return null;
    return typeof value === 'string' ? value : undefined;
  })
  @ValidateIf(
    (o: UpdateUserVideoCategoryDto) =>
      o.description !== undefined && o.description !== null,
  )
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({
    description: '父分类 id，传 null 表示移到根；不传则不修改父节点',
    nullable: true,
  })
  @ValidateIf(
    (o: UpdateUserVideoCategoryDto) =>
      o.parentId !== undefined && o.parentId !== null,
  )
  @IsInt()
  @Min(1)
  parentId?: number | null;
}

export class AddVideoToUserCategoryDto {
  @ApiProperty({ description: '分类 id' })
  @IsInt()
  @Min(1)
  categoryId: number;

  @ApiProperty({
    description:
      '视频池 id 列表（video_setting.video_pool_id，可与上传侧一致，如带 _p 后缀）',
    type: [String],
    example: ['p7db5b91c383450285aec580425c5f12_p'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  videoPoolIds: string[];
}

export class AddColumnToUserCategoryDto {
  @ApiProperty({ description: '分类 id' })
  @IsInt()
  @Min(1)
  categoryId: number;

  @ApiProperty({
    description: '专栏 id 列表（video_column.columnId）',
    type: [Number],
    example: [1, 2],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(1, { each: true })
  columnIds: number[];
}

/** 路径参数：:categoryId */
export class UserVideoCategoryCategoryIdParamDto {
  @ApiProperty({
    description: '分类 id',
    type: Number,
    example: 1,
    minimum: 1,
  })
  @Transform(({ value }) => parseInt(String(value), 10))
  @IsInt({ message: 'categoryId 必须是整数' })
  @Min(1, { message: 'categoryId 必须大于等于 1' })
  categoryId: number;
}

/** 路径参数：item/:relationId */
export class UserVideoCategoryRelationIdParamDto {
  @ApiProperty({
    description: '关联关系 id（user_category_item.relation_id）',
    type: Number,
    example: 1,
    minimum: 1,
  })
  @Transform(({ value }) => parseInt(String(value), 10))
  @IsInt({ message: 'relationId 必须是整数' })
  @Min(1, { message: 'relationId 必须大于等于 1' })
  relationId: number;
}
