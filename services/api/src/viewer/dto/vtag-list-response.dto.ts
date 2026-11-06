import { ApiProperty } from '@nestjs/swagger';
import { VTag } from '../entity/vtag.entity';

export class VTagListResponseDto {
  @ApiProperty({ description: '每页数量' })
  pageSize: number;

  @ApiProperty({ description: '当前页码' })
  page: number;

  @ApiProperty({ description: '总记录数' })
  totalItems: number;

  @ApiProperty({
    description: '标签列表',
    type: () => VTag,
    isArray: true,
  })
  contents: VTag[];

  constructor(data: {
    pageSize: number;
    page: number;
    totalItems: number;
    contents: VTag[];
  }) {
    this.pageSize = data.pageSize;
    this.page = data.page;
    this.totalItems = data.totalItems;
    this.contents = data.contents;
  }
}
