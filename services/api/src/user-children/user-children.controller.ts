import {
  Body,
  Controller,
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
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ApiPortResult } from '../common/apiPortResult';
import { RequestWithUser } from '../types/request';
import { UserChildrenService } from './user-children.service';
import {
  CheckEmailQueryDto,
  CreateUserChildrenDto,
  ListUserChildrenQueryDto,
  UpdateAccessDto,
  UpdateUserChildrenDto,
} from './dto/user-children.dto';

@ApiTags('子账号')
@ApiExtraModels(
  CreateUserChildrenDto,
  UpdateUserChildrenDto,
  UpdateAccessDto,
  ListUserChildrenQueryDto,
)
@Controller('user-children')
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class UserChildrenController {
  constructor(private readonly userChildrenService: UserChildrenService) {}

  @Get('list')
  @ApiOperation({ summary: '子账号分页列表' })
  @ApiPortResult()
  list(@Req() req: RequestWithUser, @Query() query: ListUserChildrenQueryDto) {
    return this.userChildrenService.list(req.user, query);
  }

  @Get('quota')
  @ApiOperation({ summary: '子账号额度 used/max' })
  @ApiPortResult()
  quota(@Req() req: RequestWithUser) {
    return this.userChildrenService.getQuota(req.user);
  }

  @Get('check-email')
  @ApiOperation({ summary: '检查邮箱是否可用' })
  @ApiPortResult()
  checkEmail(@Req() req: RequestWithUser, @Query() query: CheckEmailQueryDto) {
    return this.userChildrenService.checkEmail(req.user, query.email);
  }

  @Post('create')
  @ApiOperation({ summary: '创建子账号' })
  @ApiPortResult()
  create(@Req() req: RequestWithUser, @Body() dto: CreateUserChildrenDto) {
    return this.userChildrenService.create(req.user, dto);
  }

  @Get(':childUserId')
  @ApiOperation({ summary: '子账号详情' })
  @ApiPortResult()
  getOne(
    @Req() req: RequestWithUser,
    @Param('childUserId') childUserId: string,
  ) {
    return this.userChildrenService.getOne(req.user, childUserId);
  }

  @Post(':childUserId/update')
  @ApiOperation({ summary: '更新子账号' })
  @ApiPortResult()
  update(
    @Req() req: RequestWithUser,
    @Param('childUserId') childUserId: string,
    @Body() dto: UpdateUserChildrenDto,
  ) {
    return this.userChildrenService.update(req.user, childUserId, dto);
  }

  @Post(':childUserId/delete')
  @ApiOperation({ summary: '删除子账号' })
  @ApiPortResult()
  delete(
    @Req() req: RequestWithUser,
    @Param('childUserId') childUserId: string,
  ) {
    return this.userChildrenService.delete(req.user, childUserId);
  }

  @Post(':childUserId/secret/change')
  @ApiOperation({ summary: '轮换 secretKey' })
  @ApiPortResult()
  changeSecret(
    @Req() req: RequestWithUser,
    @Param('childUserId') childUserId: string,
  ) {
    return this.userChildrenService.changeSecretKey(req.user, childUserId);
  }

  @Get(':childUserId/access')
  @ApiOperation({ summary: '获取内容分发 access' })
  @ApiPortResult()
  getAccess(
    @Req() req: RequestWithUser,
    @Param('childUserId') childUserId: string,
  ) {
    return this.userChildrenService.getAccess(req.user, childUserId);
  }

  @Post(':childUserId/access')
  @ApiOperation({ summary: '保存内容分发 access' })
  @ApiPortResult()
  updateAccess(
    @Req() req: RequestWithUser,
    @Param('childUserId') childUserId: string,
    @Body() dto: UpdateAccessDto,
  ) {
    return this.userChildrenService.updateAccess(req.user, childUserId, dto);
  }
}
