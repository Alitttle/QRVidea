import { ApiProperty } from '@nestjs/swagger';
import { Viewer } from '../entity/viewer.entity';
import { VTag } from '../entity/vtag.entity';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class ViewerListItemDto {
  @ApiProperty({ description: '观众ID' })
  id: string;

  @ApiProperty({ description: '昵称' })
  nickname: string;

  @ApiProperty({ description: '头像' })
  avatar: string;

  @ApiProperty({ description: '邮箱' })
  email: string;

  @ApiProperty({ description: '手机号' })
  phone: string;

  @ApiProperty({ description: '用户姓名', example: '张三' })
  realName: string;

  @ApiProperty({ description: '创建时间' })
  created_at: Date;

  @ApiProperty({ description: '更新时间' })
  updated_at: Date;

  @ApiProperty({
    description: '标签列表',
    type: () => VTag,
    isArray: true,
  })
  tags: VTag[];

  @ApiProperty({ description: '是否被拉黑', example: false })
  isBlocked: boolean;

  @ApiProperty({ description: '是否已被激活', example: false })
  isActivated: boolean;

  constructor(
    viewer: Viewer,
    isBlocked: boolean = false,
    isActivated: boolean = false,
    realName: string = '',
  ) {
    this.id = viewer.id;
    this.nickname = viewer.nickname;
    this.avatar = viewer.avatar;
    this.email = viewer.email;
    this.phone = viewer.phone;
    this.realName = realName || '';
    this.created_at = viewer.created_at;
    this.updated_at = viewer.updated_at;
    this.isBlocked = isBlocked;
    this.isActivated = isActivated;

    // 从viewer.viewerToTags关系中提取标签
    if (viewer.viewerToTags && viewer.viewerToTags.length > 0) {
      this.tags = viewer.viewerToTags
        .map((viewerToTag) => viewerToTag.tag)
        .filter((tag) => tag !== null && tag !== undefined);
    } else {
      this.tags = [];
    }
  }
}

export class ViewerListResponseDto extends PaginationDto<ViewerListItemDto> {
  @ApiProperty({
    type: () => ViewerListItemDto,
    isArray: true,
    description: '观众列表',
  })
  declare contents: ViewerListItemDto[];

  constructor(options: {
    pageSize: number;
    page: number;
    totalItems: number;
    contents?: Array<{
      viewer: Viewer;
      isBlocked: boolean;
      isActivated: boolean;
      realName?: string;
    }>;
  }) {
    const { pageSize, page, totalItems, contents = [] } = options;
    super({
      pageSize,
      page,
      totalItems,
      contents: contents.map(
        (item) =>
          new ViewerListItemDto(
            item.viewer,
            item.isBlocked,
            item.isActivated,
            item.realName || '',
          ),
      ),
    });
  }
}
