import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, Length, IsBoolean } from 'class-validator';

export class UpdateVTagDto {
  @ApiProperty({ description: '标签名称', example: 'VIP用户' })
  @IsOptional()
  @IsString({ message: '标签名称必须是字符串' })
  @Length(1, 50, { message: '标签名称长度必须在1-50个字符之间' })
  name?: string;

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

  @ApiProperty({ description: '是否启用', example: true })
  @IsOptional()
  @IsBoolean({ message: '是否启用必须是布尔值' })
  isActive?: boolean;

  @ApiProperty({
    description: '用户ID',
    example: 'user123',
    required: false,
  })
  @IsOptional()
  @IsString({ message: '用户ID必须是字符串' })
  @Length(1, 50, { message: '用户ID长度必须在1-50个字符之间' })
  userId?: string;
}
