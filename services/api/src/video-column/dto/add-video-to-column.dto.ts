import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString } from 'class-validator';

export class AddVideoToColumnDto {
  @ApiProperty({
    description: '视频ID列表（video_pool_id）',
    example: ['video123', 'video456'],
  })
  @IsArray({ message: '视频ID必须是数组' })
  @IsString({ each: true, message: '视频ID列表中的每个元素必须是字符串' })
  @IsNotEmpty({ message: '视频ID列表不能为空' })
  vids: string[];
}
