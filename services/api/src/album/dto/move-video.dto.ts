import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class MoveVideoDto {
  @ApiProperty({
    description: '视频原来的分组ID',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  from: number;

  @ApiProperty({
    description: '视频移动后的分组ID',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  target: number;

  @ApiProperty({
    description: '要移动的视频ID',
  })
  @IsString()
  @IsNotEmpty()
  vid: string;

  @ApiPropertyOptional({
    description: '将视频移动到该视频的位置，为空表示置底',
  })
  @IsOptional()
  @IsString()
  targetVid?: string;
}
