import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import {
  OverviewPlaybackTopVideosQueryDto,
  OverviewPlaybackTrendQueryDto,
} from './dto/overview-playback.dto';
import { OverviewPlaybackService } from './overview-playback.service';

@Controller('overview/playback')
@ApiTags('概览播放统计')
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class OverviewPlaybackController {
  constructor(
    private readonly overviewPlaybackService: OverviewPlaybackService,
  ) {}

  @Get('today')
  @ApiOperation({ summary: '概览今日播放量KPI与小时曲线' })
  @ApiPortResult()
  async getToday(@Req() req: RequestWithUser) {
    const data = await this.overviewPlaybackService.getTodayKpi(
      req.user.ccUserId,
    );
    return portResult.success('', data);
  }

  @Get('trend')
  @ApiOperation({ summary: '概览播放量与完播率趋势' })
  @ApiPortResult()
  async getTrend(
    @Req() req: RequestWithUser,
    @Query() query: OverviewPlaybackTrendQueryDto,
  ) {
    const data = await this.overviewPlaybackService.getTrend(
      req.user.ccUserId,
      query,
    );
    return portResult.success('', data);
  }

  @Get('top-videos')
  @ApiOperation({ summary: '概览视频播放排行TOP5' })
  @ApiPortResult()
  async getTopVideos(
    @Req() req: RequestWithUser,
    @Query() query: OverviewPlaybackTopVideosQueryDto,
  ) {
    const data = await this.overviewPlaybackService.getTopVideos(
      req.user.ccUserId,
      query.limit ?? 5,
    );
    return portResult.success('', data);
  }
}
