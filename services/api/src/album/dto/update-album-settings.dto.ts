import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsIn } from 'class-validator';

export class UpdateAlbumSettingsDto {
  @ApiProperty({
    description: '专辑ID',
    example: 'abc123def456',
  })
  @IsString()
  albumId: string;

  @ApiProperty({
    description: '专辑标题',
    example: '我的专辑',
    required: false,
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({
    description: '专辑描述',
    example: '这是一个测试专辑',
    required: false,
  })
  @IsOptional()
  @IsString()
  describ?: string;

  @ApiProperty({
    description: '专辑封面类型',
    example: 'image',
    enum: ['image', 'video'],
    required: false,
  })
  @IsOptional()
  @IsIn(['image', 'video'])
  coverType?: string;

  @ApiProperty({
    description: '专辑封面内容',
    example: 'https://example.com/cover.jpg',
    required: false,
  })
  @IsOptional()
  @IsString()
  coverContent?: string;

  @ApiProperty({
    description: '封面按钮文字',
    example: '点击播放',
    required: false,
  })
  @IsOptional()
  @IsString()
  coverBtnTip?: string;

  @ApiProperty({
    description: '主题颜色',
    example: '#FF0000',
    required: false,
  })
  @IsOptional()
  @IsString()
  themeColor?: string;

  @ApiProperty({
    description: '背景颜色',
    example: 'black',
    enum: ['black', 'white', 'transparent'],
    required: false,
  })
  @IsOptional()
  @IsIn(['black', 'white', 'transparent'])
  bgColor?: string;

  @ApiProperty({
    description: '对齐方式',
    example: 'center',
    enum: ['left', 'center', 'right'],
    required: false,
  })
  @IsOptional()
  @IsIn(['left', 'center', 'right'])
  align?: string;

  @ApiProperty({
    description: '是否展示专辑标题',
    example: 'Y',
    enum: ['Y', 'N'],
    required: false,
  })
  @IsOptional()
  @IsIn(['Y', 'N'])
  titleShowFlag?: string;
}
