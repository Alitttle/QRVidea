import { ApiProperty } from '@nestjs/swagger';
import { VideoPoolExtDto } from '../../video/dto/video-ext.dto';

/**
 * 视频项 DTO
 * 用于 list-video 接口响应中的单个视频项
 */
export class VideoItemDto {
  @ApiProperty({
    description: '视频池ID',
    example: 'abc123def456',
  })
  video_pool_id: string;

  @ApiProperty({
    description: '分类ID',
    example: '1',
  })
  cataid?: string;

  @ApiProperty({
    description: '分类树',
    example: '1,2,3',
  })
  catatree?: string;

  @ApiProperty({
    description: '用户ID',
    example: 'user123',
  })
  userid?: string;

  @ApiProperty({
    description: '视频标题',
    example: '测试视频标题',
  })
  title?: string;

  @ApiProperty({
    description: '视频扩展信息',
    type: () => VideoPoolExtDto,
  })
  ext?: VideoPoolExtDto;

  @ApiProperty({
    description: '视频标签',
    example: '教育,技术',
  })
  tag?: string;

  @ApiProperty({
    description: '视频描述',
    example: '这是一个测试视频的描述',
  })
  describ?: string;

  @ApiProperty({
    description: '外链地址',
    example: 'https://example.com/video',
  })
  publish_url?: string;

  @ApiProperty({
    description: '管理员ID',
    example: 'admin123',
  })
  adminid?: string;

  @ApiProperty({
    description: '最后修改时间（时间戳）',
    example: 1640995200000,
  })
  lmodify?: string;

  @ApiProperty({
    description: '发布时间（时间戳）',
    example: 1640995200000,
  })
  ptime?: string;

  @ApiProperty({
    description: '播放次数',
    example: '1000',
  })
  times?: string;

  @ApiProperty({
    description: '点赞数',
    example: '50',
  })
  digg?: string;

  @ApiProperty({
    description: '视频状态',
    example: 60,
  })
  status?: number;

  @ApiProperty({
    description: '字段1（通常用于存储子账号ID）',
    example: 'child123',
  })
  field1?: string;

  @ApiProperty({
    description: '字段2',
    example: 'extra_info',
  })
  field2?: string;

  @ApiProperty({
    description: '排序时间',
    example: 0,
  })
  ordertime: number;

  @ApiProperty({
    description: '文件大小（字节）',
    example: '1048576',
  })
  size: string;

  @ApiProperty({
    description: '存储类型',
    example: 'ab',
    enum: ['ab', 'hw'],
  })
  storage_type: string;
}
