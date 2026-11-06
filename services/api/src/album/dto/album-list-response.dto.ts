import { ApiProperty } from '@nestjs/swagger';

export class AlbumItemDto {
  @ApiProperty({
    description: '专辑ID',
    required: true,
    example: 'abc123def456',
  })
  albumId: string;

  @ApiProperty({
    description: '用户ID',
    required: true,
    example: 'user123',
  })
  userId: string;

  @ApiProperty({
    description: '专辑标题',
    required: true,
    example: '我的视频专辑',
  })
  title: string;

  @ApiProperty({
    description: '专辑状态',
    required: true,
    example: 'Y',
  })
  status: string | null;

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
}

export class AlbumListResponseDto {
  @ApiProperty({
    description: '专辑列表',
    required: true,
    type: () => AlbumItemDto,
    isArray: true,
  })
  albums: AlbumItemDto[];
}
