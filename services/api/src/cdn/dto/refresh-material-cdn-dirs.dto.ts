import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString, ArrayMinSize } from 'class-validator';

export class RefreshMaterialCdnDirsDto {
  @ApiProperty({
    description: '要清除素材 CDN 目录缓存的用户 ID 列表',
    type: [String],
    example: ['userId1', 'userId2'],
    minItems: 1,
  })
  @IsArray()
  @ArrayMinSize(1, { message: '至少需要传入一个用户 ID' })
  @IsString({ each: true })
  userIds: string[];
}
