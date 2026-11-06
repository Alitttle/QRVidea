import { ApiProperty } from '@nestjs/swagger';
import { VideoBasicInfoDto } from '../../video/dto/video.dto';

export class AlbumGroupItemDto {
  @ApiProperty({
    description: '分组ID',
    required: true,
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: '用户ID',
    required: true,
    example: 'user123',
  })
  userId: string;

  @ApiProperty({
    description: '专辑ID',
    required: true,
    example: 'abc123def456',
  })
  albumId: string;

  @ApiProperty({
    description: '分组标题',
    required: true,
    example: '我的分组',
  })
  title: string;

  @ApiProperty({
    description: '分组包含视频数量',
    required: false,
    example: 5,
  })
  videoCount: number | null;

  @ApiProperty({
    description: '分组状态',
    required: true,
    example: 'Y',
  })
  status: string | null;

  @ApiProperty({
    description: '排序值',
    required: true,
    example: 1,
  })
  rank: number | null;

  @ApiProperty({
    description: '扩展字段',
    required: false,
    example: null,
  })
  ext: string | null;

  @ApiProperty({
    description: '创建时间',
    required: true,
    example: '2024-01-01T00:00:00.000Z',
  })
  createdTime: Date | null;

  @ApiProperty({
    description: '最后修改时间',
    required: true,
    example: '2024-01-01T00:00:00.000Z',
  })
  lastModified: Date | null;

  @ApiProperty({
    description: '分组包含的视频列表',
    required: false,
    type: () => VideoBasicInfoDto,
    isArray: true,
    example: [],
  })
  videos?: VideoBasicInfoDto[];
}

export class AlbumGroupListResponseDto {
  @ApiProperty({
    description: '专辑分组列表',
    required: true,
    type: () => AlbumGroupItemDto,
    isArray: true,
  })
  groups: AlbumGroupItemDto[];
}
