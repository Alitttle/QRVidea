import { IsNotEmpty, IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateAlbumGroupDto {
  @ApiProperty({
    description: '专辑ID',
    required: true,
  })
  @IsNotEmpty({ message: '专辑ID不能为空' })
  @IsString({ message: '专辑ID必须是字符串' })
  albumId: string;

  @ApiProperty({
    description: '分组标题',
    required: false,
  })
  @IsOptional()
  @IsString({ message: '分组标题必须是字符串' })
  @MaxLength(30, { message: '分组标题不能超过30个字符' })
  title?: string;
}
