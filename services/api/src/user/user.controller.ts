import { Controller, Get, Post, Req, UseGuards, Body } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { UserService } from './user.service';
import { UserPackageService } from './user-package.service';
import { PackagetypeService } from './packagetype.service';
import {
  UserInfoVO,
  UpdateProfileDto,
  ChangeUserPasswordDto,
  SetPasswordDto,
} from './dto/user.dto';
import apollo from '../config/runtime-settings';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { portResult } from '../common/common';
import { resolveCuplayerRegisterUser } from './purchase-account';

@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly userPackageService: UserPackageService,
    private readonly packagetypeService: PackagetypeService,
  ) {}
  @Get('get-user')
  @ApiOperation({ summary: '获取用户信息' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async getUser(@Req() req: RequestWithUser) {
    const user = await this.userService.findUserByEmailForFront(req.user.email);

    const vo = new UserInfoVO();
    Object.assign(vo, user);

    if (apollo.isDefaultEmail(req.user.userid, req.user.email)) {
      vo.email = null;
    }

    vo.job = undefined;
    vo.cuplayerRegisterUser = resolveCuplayerRegisterUser(req.user.childuserid);
    vo.accountType = this.userService.getAccountType(req.user.userid) || null;

    if (user?.userId) {
      const packagetypeId =
        await this.userPackageService.resolvePackagetypeIdForUser(user.userId);
      const packagetype =
        await this.packagetypeService.getPackagetype(packagetypeId);
      const traffic = await this.userPackageService.getAvailableTraffic(
        user.userId,
      );
      vo.packagetypeId = packagetypeId;
      vo.packagetypeName = packagetype?.name ?? null;
      vo.serviceExpiration = traffic?.expirationtime ?? null;
    }

    vo.serviceExpiration =
      (await this.userService.getServiceExpirationTime(req.user.userid)) ??
      vo.serviceExpiration;

    if (req.user.childuserid) {
      vo.isChild = 'Y';
      vo.childuserid = req.user.childuserid;
      vo.childusername = req.user.childusername;
      vo.childEmail = req.user.childEmail;
      vo.userlevel = req.user.userlevel;
      // 概览展示登录账号用子账号邮箱
      if (req.user.childEmail) {
        vo.email = req.user.childEmail;
      }
    } else {
      vo.isChild = 'N';
    }

    return portResult.success('success', vo);
  }

  @Post('update-profile')
  @ApiOperation({ summary: '修改用户资料' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async updateProfile(
    @Req() req: RequestWithUser,
    @Body() body: UpdateProfileDto,
  ) {
    return await this.userService.updateProfile(
      req.user.userid,
      body,
      req.user.email,
    );
  }

  @Post('change-password')
  @ApiOperation({ summary: '修改密码' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async changePassword(
    @Req() req: RequestWithUser,
    @Body() body: ChangeUserPasswordDto,
  ) {
    return await this.userService.changePassword(
      req.user.userid,
      req.user.email,
      body,
    );
  }

  @Post('set-password')
  @ApiOperation({ summary: '设置密码' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async setPassword(@Req() req: RequestWithUser, @Body() body: SetPasswordDto) {
    return await this.userService.setPassword(req.user.userid, body);
  }
}
