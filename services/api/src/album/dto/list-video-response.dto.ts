import { ApiProperty } from '@nestjs/swagger';
import { VideoItemDto } from './video-item.dto';

/**
 * 视频列表响应 DTO
 * 用于 list-video 接口的响应
 */
export class ListVideoResponseDto {
  @ApiProperty({
    description: '当前页数据列表',
    type: () => VideoItemDto,
    isArray: true,
  })
  contents: VideoItemDto[];

  @ApiProperty({
    description: '每页大小',
    example: 25,
  })
  pageSize: number;

  @ApiProperty({
    description: '当前页码',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: '总记录数',
    example: 100,
  })
  totalItems: number;

  @ApiProperty({
    description: '总页数',
    example: 4,
  })
  totalPages: number;

  @ApiProperty({
    description: '是否有下一页',
    example: true,
  })
  hasNext: boolean;

  @ApiProperty({
    description: '是否有上一页',
    example: false,
  })
  hasPrevious: boolean;
}
