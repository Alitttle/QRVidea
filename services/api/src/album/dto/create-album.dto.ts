import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateAlbumDto {
  @ApiProperty({
    description: '专辑标题',
    required: true,
    maxLength: 30,
  })
  @IsNotEmpty({ message: '专辑标题不能为空' })
  @IsString({ message: '专辑标题必须是字符串' })
  @MaxLength(30, { message: '专辑标题不能超过30个字符' })
  title: string;
}
