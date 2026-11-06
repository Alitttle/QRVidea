import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Allow,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class VideoOutlineStartDto {
  @ApiProperty({ description: '视频ID(vid 或 video_pool_id)' })
  @IsString()
  @IsNotEmpty()
  vid: string;

  @ApiProperty({ description: '章节大纲开关：Y-开启 N-关闭', enum: ['Y', 'N'] })
  @IsString()
  @IsIn(['Y', 'N'])
  outlineEnabled: 'Y' | 'N';
}

export class VideoOutlineGetDto {
  @ApiProperty({ description: '视频ID(vid 或 video_pool_id)' })
  @IsString()
  @IsNotEmpty()
  videoPoolId: string;
}

export class VideoOutlineCallbackDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  status: string;

  @ApiProperty()
  @IsNumber()
  @IsNotEmpty()
  code: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsNotEmpty()
  msg: string;

  @ApiProperty({ required: false, description: '字符串化json' })
  @IsString()
  @IsNotEmpty()
  data: string;
}

/**
 * 单条章节大纲。必须显式声明字段并配合 ValidateNested，
 * 否则全局 ValidationPipe（whitelist + transform）会剥掉子对象属性，
 * 表现为 outline 变成空结构（如 [[],[]]）。
 */
export class VideoOutlineChapterDto {
  @ApiProperty({ description: '章节 id' })
  @IsOptional()
  @IsNumber()
  id?: number;

  @ApiProperty({ description: '章节标题' })
  @IsString()
  title: string;

  @ApiProperty({ description: '开始时间，如 00:00:04,090' })
  @IsString()
  startTime: string;

  @ApiProperty({ description: '结束时间' })
  @IsString()
  endTime: string;

  @ApiProperty({ type: [String], description: '关键词列表' })
  @IsArray()
  @IsString({ each: true })
  keyword: string[];

  @ApiProperty({
    required: false,
    description: '摘要（部分来源可能为字符串或其它 JSON 结构）',
  })
  @Allow()
  @IsOptional()
  summary?: unknown;
}

export class VideoOutlineUpdateDto {
  @ApiProperty({ description: '视频ID(vid 或 video_pool_id)' })
  @IsString()
  @IsNotEmpty()
  videoPoolId: string;

  @ApiProperty({ required: false, description: '大纲简介' })
  @IsOptional()
  @IsString()
  introduction?: string;

  @ApiProperty({ type: [VideoOutlineChapterDto], description: '章节大纲数组' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VideoOutlineChapterDto)
  outline: VideoOutlineChapterDto[];
}
