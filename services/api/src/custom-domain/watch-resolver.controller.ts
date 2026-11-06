import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { portResult } from '../common/common';
import { AssertAccessDto } from './dto/custom-domain.dto';
import { WatchResolverService } from './watch-resolver.service';

@Controller('watch-resolver')
@ApiTags('观看页域名校验')
export class WatchResolverController {
  constructor(private readonly watchResolverService: WatchResolverService) {}

  @Post('assert-access')
  @ApiOperation({ summary: '观看页三类入口统一域名校验' })
  async assertAccess(@Body() dto: AssertAccessDto) {
    return this.watchResolverService.assertAccessWithCcUserIdFallback(dto);
  }

  @Get('column-watch-origin')
  @ApiOperation({
    summary: '按专栏 rid 解析已启用的自定义观看域（微信登录回跳补全）',
  })
  async columnWatchOrigin(@Query('rid') rid: string) {
    const watchOrigin =
      await this.watchResolverService.resolveColumnWatchOrigin(rid || '');
    return portResult.success('', { watchOrigin });
  }
}
