import { ApiProperty } from '@nestjs/swagger';
import { VideoBasicInfoDto } from '../../video/dto/video.dto';

/**
 * 专辑分组视频列表响应 DTO
 */
export class AlbumGroupVideosResponseDto {
  @ApiProperty({
    description: '分组视频列表',
    required: true,
    type: () => VideoBasicInfoDto,
    isArray: true,
    example: [
      {
        videoPoolId: 'abc123def456',
        title: '测试视频标题',
        coverImage: 'https://example.com/cover.jpg',
        coverImageBig: 'https://example.com/cover_big.jpg',
        duration: 120,
        durationFormatted: '02:00',
        playCount: 1000,
        status: 60,
      },
    ],
  })
  videos: VideoBasicInfoDto[];
}
