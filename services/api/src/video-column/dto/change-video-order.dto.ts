import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class ChangeVideoOrderDto {
  @ApiProperty({
    description: '当前视频序号（从1开始）',
    example: 1,
  })
  @Transform(({ value }) => Number(value))
  @IsInt({ message: '当前序号必须为整数' })
  @Min(1, { message: '当前序号必须大于等于1' })
  currentIndex: number;

  @ApiProperty({
    description: '目标视频序号（从1开始）',
    example: 2,
  })
  @Transform(({ value }) => Number(value))
  @IsInt({ message: '目标序号必须为整数' })
  @Min(1, { message: '目标序号必须大于等于1' })
  newIndex: number;
}
