import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  ArrayMinSize,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ShelfStatus } from './create-video-column.dto';

export class BatchShelfVideoColumnDto {
  @ApiProperty({
    description: '专栏ID数组',
    type: Number,
    isArray: true,
    example: [1, 2, 3],
    minItems: 1,
  })
  @IsNotEmpty({ message: '专栏ID数组不能为空' })
  @IsArray({ message: '专栏ID必须是数组' })
  @ArrayMinSize(1, { message: '至少需要选择一个专栏' })
  @Transform(({ value }) =>
    Array.isArray(value)
      ? (value as unknown[]).map((v) => parseInt(String(v), 10))
      : [parseInt(String(value), 10)],
  )
  @IsInt({ each: true, message: '每个专栏ID必须是整数' })
  @Min(1, { each: true, message: '每个专栏ID必须大于0' })
  ids: number[];

  @ApiProperty({
    description: '上架状态：0-未上架，1-已上架',
    type: Number,
    enum: [ShelfStatus.NOT_ON_SHELF, ShelfStatus.IMMEDIATELY_ON_SHELF],
    example: ShelfStatus.IMMEDIATELY_ON_SHELF,
  })
  @IsNotEmpty({ message: '上架状态不能为空' })
  @Transform(({ value }) => parseInt(String(value), 10))
  @IsIn([ShelfStatus.NOT_ON_SHELF, ShelfStatus.IMMEDIATELY_ON_SHELF], {
    message: '上架状态必须是0或1',
  })
  shelfStatus: ShelfStatus.NOT_ON_SHELF | ShelfStatus.IMMEDIATELY_ON_SHELF;
}
