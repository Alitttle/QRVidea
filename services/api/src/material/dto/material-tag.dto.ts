import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsArray,
  ArrayMinSize,
  MinLength,
  MaxLength,
  IsInt,
  Min,
  IsIn,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class CreateMaterialTagDto {
  @ApiProperty({ description: '标签名称', example: '精选' })
  @IsString()
  @MinLength(1, { message: '标签名称不能为空' })
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: '标签颜色', example: '#1890ff' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;
}

export class UpdateMaterialTagDto {
  @ApiPropertyOptional({ description: '标签名称', example: '精选' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: '标签颜色', example: '#1890ff' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;
}

export class GetMaterialTagListDto {
  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @ApiPropertyOptional({ description: '标签名称搜索' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: '是否返回标签已关联的素材数量，Y:是，N:否',
    default: 'N',
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'])
  includeMaterialCount?: string = 'N';
}

export class AddTagToMaterialDto {
  @ApiProperty({ description: '素材ID' })
  @IsString()
  materialId: string;

  @ApiProperty({
    description: '标签ID列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1, { message: '至少需要一个标签ID' })
  @IsString({ each: true })
  tagIds: string[];
}

export class RemoveTagFromMaterialDto {
  @ApiProperty({ description: '素材ID' })
  @IsString()
  materialId: string;

  @ApiProperty({
    description: '标签ID列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1, { message: '至少需要一个标签ID' })
  @IsString({ each: true })
  tagIds: string[];
}

export class GetMaterialsByTagDto {
  @ApiProperty({ description: '标签ID' })
  @IsString()
  tagId: string;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;
}

export class BatchAddTagsToMaterialsDto {
  @ApiProperty({
    description: '素材ID列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  materialIds: string[];

  @ApiProperty({ description: '标签ID' })
  @IsString()
  tagId: string;
}

export class BatchRemoveTagsFromMaterialsDto {
  @ApiProperty({
    description: '素材ID列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  materialIds: string[];

  @ApiProperty({ description: '标签ID' })
  @IsString()
  tagId: string;
}

export class MaterialTagListResponseDto {
  @ApiProperty({ description: '每页数量' })
  pageSize: number;

  @ApiProperty({ description: '当前页码' })
  page: number;

  @ApiProperty({ description: '总记录数' })
  totalItems: number;

  @ApiProperty({ description: '标签列表', type: 'array' })
  contents: Array<Record<string, unknown>>;
}
