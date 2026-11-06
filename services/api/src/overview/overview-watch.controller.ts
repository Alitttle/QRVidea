import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';
import { RequestWithUser } from '../types/request';
import { WatchStatsQueryDto, CreateWatchVisitDto } from './watch-visit.dto';
import { WatchVisitService } from './watch-visit.service';

@ApiTags('概览观看统计')
@Controller()
export class OverviewWatchController {
  constructor(private readonly watchVisitService: WatchVisitService) {}

  @Post('watch-visit')
  @ApiOperation({ summary: '观看端行为上报' })
  @ApiPortResult()
  async recordWatchVisit(@Body() body: CreateWatchVisitDto) {
    const result = await this.watchVisitService.recordVisit(body);
    return portResult.success('上报成功', result);
  }

  @Get('overview/watch-stats')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '概览观看访问与业务统计' })
  @ApiPortResult()
  async getOverviewWatchStats(
    @Req() req: RequestWithUser,
    @Query() query: WatchStatsQueryDto,
  ) {
    const data = await this.watchVisitService.getOverviewStats(
      req.user.ccUserId || req.user.userid,
      query,
    );
    return portResult.success('', data);
  }
}
