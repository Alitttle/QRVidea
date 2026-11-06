import { ApiProperty } from '@nestjs/swagger';
import { VTag } from '../entity/vtag.entity';

export class ViewerTagsResponseDto {
  @ApiProperty({
    description: '标签列表',
    type: () => VTag,
    isArray: true,
  })
  tags: VTag[];

  constructor(tags: VTag[]) {
    this.tags = tags;
  }
}
