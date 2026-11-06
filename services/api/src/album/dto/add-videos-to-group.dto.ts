import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 批量添加视频到分组的请求DTO
 */
export class AddVideosToGroupDto {
  /**
   * 分组ID
   */
  @ApiProperty({
    description: '分组ID',
    example: 1,
    required: true,
  })
  @IsNotEmpty({ message: '分组ID不能为空' })
  id: number;

  /**
   * 视频ID列表，用逗号分隔
   */
  @ApiProperty({
    description: '视频ID列表',
    example: '1,2,3',
    required: true,
  })
  @IsString({ message: '视频ID列表必须是字符串' })
  @IsNotEmpty({ message: '视频ID列表不能为空' })
  vids: string;
}

export class AlbumGroupExtVideoParam {
  vid: string;
  rank: number;

  constructor(vid: string, rank: number) {
    this.vid = vid;
    this.rank = rank;
  }
}
