import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class DeleteAlbumDto {
  @ApiProperty({
    description: '专辑ID',
    example: 'abc123def456',
    required: true,
  })
  @IsNotEmpty({ message: '专辑ID不能为空' })
  @IsString({ message: '专辑ID必须是字符串' })
  albumId: string;
}
