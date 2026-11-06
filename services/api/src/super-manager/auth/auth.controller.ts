import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiExtraModels,
  ApiHeader,
} from '@nestjs/swagger';
import { SuperAdminAuthService } from './auth.service';
import { SuperAdminLoginDto, SuperAdminLoginResDto } from './dto/auth.dto';
import { PortResultType } from '../../common/common';
import { ApiPortResult } from '../../common/apiPortResult';
import {
  SuperAdminGuard,
  RequestWithSuperAdmin,
} from '../guards/super-admin.guard';

@ApiTags('超级管理员认证接口')
@ApiExtraModels(PortResultType, SuperAdminLoginResDto)
@Controller('super-manager/auth')
export class SuperAdminAuthController {
  constructor(private readonly authService: SuperAdminAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '超级管理员登录',
    description: '使用帐号名称和密码进行超级管理员登录',
  })
  @ApiPortResult(SuperAdminLoginResDto)
  login(
    @Body() loginDto: SuperAdminLoginDto,
  ): Promise<PortResultType<SuperAdminLoginResDto>> {
    return this.authService.login(loginDto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  @ApiOperation({
    summary: '超级管理员登出',
    description: '登出当前超级管理员',
  })
  @ApiHeader({
    name: 'x-auth-token',
    description: '超级管理员认证令牌',
    required: true,
  })
  @ApiPortResult()
  logout(@Req() req: RequestWithSuperAdmin): Promise<PortResultType<null>> {
    return this.authService.logout(req.token);
  }
}
