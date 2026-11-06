import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetVTagListDto {
  @ApiProperty({ description: '页码', example: 1, required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码必须是整数' })
  @Min(1, { message: '页码必须大于等于1' })
  page?: number = 1;

  @ApiProperty({ description: '每页数量', example: 20, required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量必须是整数' })
  @Min(1, { message: '每页数量必须大于等于1' })
  pageSize?: number = 20;

  @ApiProperty({ description: '标签名称搜索', example: 'VIP', required: false })
  @IsOptional()
  @IsString({ message: '标签名称必须是字符串' })
  name?: string;

  @ApiProperty({
    description: '标签类型',
    example: 'custom',
    enum: ['system', 'custom'],
    required: false,
  })
  @IsOptional()
  @IsIn(['system', 'custom'], { message: '标签类型必须是system或custom' })
  type?: string;

  @ApiProperty({ description: '是否启用', example: true, required: false })
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({
    description: '是否返回标签已标记的人数，Y:是，N:否',
    example: 'N',
    required: false,
    default: 'N',
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'], { message: 'includeViewerCount必须是Y或N' })
  includeViewerCount?: string = 'N';
}
