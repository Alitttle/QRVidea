import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Query,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiTags, ApiExtraModels } from '@nestjs/swagger';
import { ViewerService } from '../../viewer/viewer.service';
import { CreateWebGuestDto } from './dto/create-web-guest.dto';
import { CheckViewerTokenDto } from './dto/check-viewer-token.dto';
import { CheckViewerTokenResponseDto } from './dto/check-viewer-token-response.dto';
import { CheckColumnViewerTokenDto } from './dto/check-column-viewer-token.dto';
import { CheckColumnViewerTokenResponseDto } from './dto/check-column-viewer-token-response.dto';
import { ApiPortResult } from '../../common/apiPortResult';
import { portResult } from '../../common/common';
import { WebService } from './web.service';

@ApiTags('Web 专栏游客')
@ApiExtraModels(
  CreateWebGuestDto,
  CheckViewerTokenDto,
  CheckViewerTokenResponseDto,
  CheckColumnViewerTokenDto,
  CheckColumnViewerTokenResponseDto,
)
@Controller('auth/web')
export class WebController {
  constructor(
    private readonly viewerService: ViewerService,
    private readonly webService: WebService,
  ) {}

  @Post('guest')
  @ApiOperation({
    summary: '创建 Web 专栏游客',
    description:
      '专栏 publishChannel 为 web 时创建匿名观众并返回 token；需在 Redis payload 中标记游客 token',
  })
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiPortResult(Object)
  async createWebGuest(@Body() dto: CreateWebGuestDto) {
    console.log(`1_yao_guest_dto:${JSON.stringify(dto)}`);
    const { viewer, token } = await this.viewerService.createWebGuestViewer(
      dto.rid,
    );
    return portResult.success('创建游客成功', { viewer, token });
  }

  @Post('standalone-guest')
  @ApiOperation({
    summary: '创建 Web 游客（不关联专栏）',
    description:
      '用于无需登录的静态页等：创建匿名观众并返回 token；无需请求体。后续观众端接口在请求头携带返回的 token（与现有观众鉴权一致，如 x-auth-token）；Redis payload 含 isGuestToken 标记',
  })
  @ApiPortResult(Object)
  async createStandaloneWebGuest() {
    const { viewer, token } =
      await this.viewerService.createStandaloneWebGuestViewer();
    return portResult.success('创建游客成功', { viewer, token });
  }

  @Get('token-expired')
  @ApiOperation({
    summary: '校验观众 token 是否过期',
    description: '根据 token 判断是否为有效的观众 token',
  })
  @ApiPortResult(CheckViewerTokenResponseDto)
  async checkViewerToken(@Query() query: CheckViewerTokenDto) {
    const expired = await this.webService.checkViewerToken(query.token);
    return portResult.success('校验观众 token 是否过期', { expired });
  }

  @Get('column-token-expired')
  @ApiOperation({
    summary: '校验观众 token 是否过期（需传专栏 rid）',
    description:
      '观看端使用；必填 rid、token，可选 guestViewerId。专栏不存在时返回 404。',
  })
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @ApiPortResult(CheckColumnViewerTokenResponseDto)
  async checkColumnViewerToken(@Query() query: CheckColumnViewerTokenDto) {
    try {
      const result = await this.webService.checkColumnViewerToken(
        query.rid,
        query.token,
        query.guestViewerId,
      );
      return portResult.success('校验token是否过期', result);
    } catch (err) {
      if (err instanceof NotFoundException) {
        return portResult.notFound(err.message, { expired: true });
      }
      throw err;
    }
  }
}
