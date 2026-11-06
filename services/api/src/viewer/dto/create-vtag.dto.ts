import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsIn,
  Length,
} from 'class-validator';

export class CreateVTagDto {
  @ApiProperty({ description: '标签名称', example: 'VIP用户' })
  @IsNotEmpty({ message: '标签名称不能为空' })
  @IsString({ message: '标签名称必须是字符串' })
  @Length(1, 50, { message: '标签名称长度必须在1-50个字符之间' })
  name: string;

  @ApiProperty({
    description: '标签类型',
    example: 'custom',
    enum: ['system', 'custom'],
  })
  @IsOptional()
  @IsIn(['system', 'custom'], { message: '标签类型必须是system或custom' })
  type?: string;

  @ApiProperty({ description: '标签颜色', example: '#1890ff' })
  @IsOptional()
  @IsString({ message: '标签颜色必须是字符串' })
  color?: string;

  @ApiProperty({ description: '标签描述', example: 'VIP用户标签' })
  @IsOptional()
  @IsString({ message: '标签描述必须是字符串' })
  @Length(0, 200, { message: '标签描述长度不能超过200个字符' })
  description?: string;

  @ApiProperty({ description: '排序值', example: 0 })
  @IsOptional()
  sortOrder?: number;
}
