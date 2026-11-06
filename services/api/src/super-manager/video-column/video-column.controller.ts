import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiPortResult } from 'src/common/apiPortResult';
import {
  QueryVideoColumnDto,
  VideoColumnListResponseDto,
} from 'src/video-column/dto/query-video-column.dto';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { VideoColumnService } from 'src/video-column/video-column.service';

@Controller('super-manager/video-column')
export class VideoColumnController {
  constructor(private readonly videoColumnService: VideoColumnService) {}

  @Get('list')
  @ApiOperation({
    summary: '获取专栏列表',
    description: '分页获取专栏列表（超级管理员使用）',
  })
  @ApiPortResult(VideoColumnListResponseDto)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async findAll(@Query() queryDto: QueryVideoColumnDto) {
    return await this.videoColumnService.findAll(queryDto, queryDto.userid);
  }
}
