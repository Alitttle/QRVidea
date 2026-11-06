import {
  IsOptional,
  IsString,
  IsNumber,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 查询视频列表接口的请求参数模型类
 * 对应Java中的ListVideoParam
 */
export class ListVideoParamDto {
  // 页号，默认为1
  @ApiProperty({
    description: '页号，默认为1',
    example: 1,
    required: false,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    description: '每页大小，默认为25',
    example: 25,
    required: false,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  @Min(1)
  @Max(100)
  pageSize?: number = 25;

  @ApiProperty({
    description: '筛选关键词',
    example: '测试视频',
    required: false,
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({
    description: '筛选类型, 默认为title',
    example: 'title',
    required: false,
    enum: ['title', 'vid', 'uploader', 'status', 'titleAndStatus'],
  })
  @IsOptional()
  @IsString()
  searchType?: string = 'title';

  @ApiProperty({
    description: '筛选的状态',
    example: '60',
    required: false,
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiProperty({
    description: '分类ID',
    example: 1,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  cataid?: number;

  @ApiProperty({
    description: '播放列表ID',
    example: 'playlist123',
    required: false,
  })
  @IsOptional()
  @IsString()
  videoid?: string;

  @ApiProperty({
    description: '排序条件, 默认为ptime',
    example: 'ptime',
    required: false,
    enum: ['ptime', 'lmodify', 'times', 'title'],
  })
  @IsOptional()
  @IsString()
  order?: string = 'ptime';

  @ApiProperty({
    description: '是否包含子分类的视频, 默认为true',
    example: true,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  containSubCata?: boolean = true;

  @ApiProperty({
    description: '视频加密类型：null 获取所有，0 非加密视频，1 加密视频',
    example: 0,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  seed?: number;

  @ApiProperty({
    description: '开始时间',
    example: 1640995200000,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  startTime?: number;

  @ApiProperty({
    description: '结束时间',
    example: 1641081600000,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  endTime?: number;
}
