import { IsString, IsNotEmpty, IsNumber } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 从分组中移除视频的请求DTO
 */
export class RemoveVideoFromGroupDto {
  /**
   * 分组ID
   */
  @ApiProperty({
    description: '分组ID',
    example: 1,
    required: true,
  })
  @IsNumber({}, { message: '分组ID必须是数字' })
  @IsNotEmpty({ message: '分组ID不能为空' })
  id: number;

  /**
   * 视频ID
   */
  @ApiProperty({
    description: '视频ID',
    example: 'vid123456',
    required: true,
  })
  @IsString({ message: '视频ID必须是字符串' })
  @IsNotEmpty({ message: '视频ID不能为空' })
  vid: string;
}
