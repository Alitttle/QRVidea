import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { UserVideoCategoryService } from './user-video-category.service';
import { ChangeVideoOrderDto } from '../video-column/dto/change-video-order.dto';
import {
  AddColumnToUserCategoryDto,
  AddVideoToUserCategoryDto,
  CreateUserVideoCategoryDto,
  ListUserVideoCategoryItemsDetailedQueryDto,
  ListUserVideoCategoryItemsQueryDto,
  ListUserVideoCategoryTreeQueryDto,
  UpdateUserVideoCategoryDto,
  UserVideoCategoryCategoryIdParamDto,
  UserVideoCategoryRelationIdParamDto,
} from './dto/user-video-category.dto';

@ApiTags('用户视频/专栏分类')
@ApiExtraModels(
  CreateUserVideoCategoryDto,
  UpdateUserVideoCategoryDto,
  AddVideoToUserCategoryDto,
  AddColumnToUserCategoryDto,
  ListUserVideoCategoryTreeQueryDto,
  ChangeVideoOrderDto,
  UserVideoCategoryCategoryIdParamDto,
  UserVideoCategoryRelationIdParamDto,
  ListUserVideoCategoryItemsQueryDto,
)
@Controller('user-video-category')
export class UserVideoCategoryController {
  constructor(
    private readonly userVideoCategoryService: UserVideoCategoryService,
  ) {}

  @Post('create')
  @ApiOperation({ summary: '创建分类（最多4级）' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async create(
    @Req() req: RequestWithUser,
    @Body() dto: CreateUserVideoCategoryDto,
  ) {
    return this.userVideoCategoryService.createCategory({
      userId: req.user.userid,
      polyvUserId: req.user.userid,
      dto,
    });
  }

  @Post('update')
  @ApiOperation({ summary: '更新分类' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async update(
    @Req() req: RequestWithUser,
    @Body() dto: UpdateUserVideoCategoryDto,
  ) {
    return this.userVideoCategoryService.updateCategory(
      req.user.userid,
      req.user.userid,
      dto,
    );
  }

  @Get('tree')
  @ApiOperation({
    summary: '分类列表（懒加载）',
    description:
      '不传 parentId 时返回第一级分类；传入某分类 id 时返回其下一级子分类。hasChildren 表示是否还有下级可展开。',
  })
  @ApiPortResult()
  async tree(@Query() query: ListUserVideoCategoryTreeQueryDto) {
    return this.userVideoCategoryService.listCategoriesByParent(
      query.polyvUserId,
      query.parentId,
    );
  }

  @Post('item/video')
  @ApiOperation({
    summary: '向分类批量添加视频（可写多条 video_setting 并建关联）',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async addVideo(
    @Req() req: RequestWithUser,
    @Body() dto: AddVideoToUserCategoryDto,
  ) {
    return this.userVideoCategoryService.addVideo(
      req.user.userid,
      req.user.userid,
      dto,
    );
  }

  @Post('item/column')
  @ApiOperation({ summary: '向分类批量添加专栏' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async addColumn(
    @Req() req: RequestWithUser,
    @Body() dto: AddColumnToUserCategoryDto,
  ) {
    return this.userVideoCategoryService.addColumn(
      req.user.userid,
      req.user.userid,
      dto,
    );
  }

  @Post(':categoryId/change-item-order')
  @ApiOperation({
    summary: '调整分类内条目顺序（视频与专栏）',
    description:
      '与 GET .../items 同一列表顺序（sortOrder 升序、同分按 relationId）；序号从 1 开始。Body 字段与专栏「调整专栏视频顺序」相同（currentIndex / newIndex）。',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async changeItemOrder(
    @Req() req: RequestWithUser,
    @Param() paramDto: UserVideoCategoryCategoryIdParamDto,
    @Body() dto: ChangeVideoOrderDto,
  ) {
    return this.userVideoCategoryService.changeItemOrder(
      req.user.userid,
      req.user.userid,
      paramDto.categoryId,
      dto,
    );
  }

  @Delete('item/:relationId')
  @ApiOperation({ summary: '移除分类下的视频或专栏关联' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async removeItem(
    @Req() req: RequestWithUser,
    @Param() paramDto: UserVideoCategoryRelationIdParamDto,
  ) {
    return this.userVideoCategoryService.removeItem(
      req.user.userid,
      req.user.userid,
      paramDto.relationId,
    );
  }

  @Delete(':categoryId')
  @ApiOperation({ summary: '删除分类（子分类一并删除）' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async delete(
    @Req() req: RequestWithUser,
    @Param() paramDto: UserVideoCategoryCategoryIdParamDto,
  ) {
    return this.userVideoCategoryService.deleteCategory(
      req.user.userid,
      req.user.userid,
      paramDto.categoryId,
    );
  }

  @Get(':categoryId/items')
  @ApiOperation({
    summary: '分类下的视频与专栏列表（分页，含详情）',
    description:
      '分页返回当前分类下条目；视频条目的 detail 与 `GET /video/get-video-info`（videoService.getVideoInfo）一致；专栏条目的 detail 与 `GET /video-column/:rid`（findOne）一致。取不到详情时 detail 为 null。',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async listItems(
    @Req() req: RequestWithUser,
    @Param() paramDto: UserVideoCategoryCategoryIdParamDto,
    @Query() queryDto: ListUserVideoCategoryItemsQueryDto,
  ) {
    return this.userVideoCategoryService.listItems(
      req.user.userid,
      paramDto.categoryId,
      queryDto,
    );
  }

  @Get(':categoryId/items/detailed')
  @ApiOperation({ summary: '分类下的视频与专栏详细列表' })
  @ApiPortResult()
  async listItemsDetailed(
    @Param() paramDto: UserVideoCategoryCategoryIdParamDto,
    @Query() queryDto: ListUserVideoCategoryItemsDetailedQueryDto,
  ) {
    return this.userVideoCategoryService.listItemsDetailed(
      queryDto.polyvUserId,
      paramDto.categoryId,
      queryDto,
    );
  }
}
