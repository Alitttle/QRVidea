import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiExtraModels,
  ApiHeader,
} from '@nestjs/swagger';
import { ViewerService } from '../../viewer/viewer.service';
import { GetViewerListDto } from '../../viewer/dto/get-viewer-list.dto';
import { ViewerListResponseDto } from '../../viewer/dto/viewer-list-response.dto';
import { UpdateViewerPhoneDto } from './dto/update-viewer-phone.dto';
import { PortResultType } from '../../common/common';
import { ApiPortResult } from '../../common/apiPortResult';
import { portResult } from '../../common/common';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { NotFoundException } from '@nestjs/common';

@ApiTags('超级管理员-观众管理')
@ApiExtraModels(ViewerListResponseDto, GetViewerListDto)
@Controller('super-manager/viewer')
export class SuperManagerViewerController {
  constructor(private readonly viewerService: ViewerService) {}

  @Get('list')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({
    summary: '获取观众列表',
    description: '超级管理员获取全部观众列表，支持分页和昵称/手机/邮箱搜索',
  })
  @ApiHeader({
    name: 'x-auth-token',
    description: '超级管理员认证令牌',
    required: true,
  })
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(ViewerListResponseDto)
  async getViewerList(
    @Query() query: GetViewerListDto,
  ): Promise<PortResultType<ViewerListResponseDto>> {
    const result =
      await this.viewerService.getAllViewerListForSuperAdmin(query);
    return portResult.success('获取观众列表成功', result);
  }

  @Patch(':viewerId/phone')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({
    summary: '修改观众手机号',
    description: '超级管理员修改指定观众的手机号码',
  })
  @ApiHeader({
    name: 'x-auth-token',
    description: '超级管理员认证令牌',
    required: true,
  })
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async updateViewerPhone(
    @Param('viewerId') viewerId: string,
    @Body() dto: UpdateViewerPhoneDto,
  ): Promise<PortResultType<{ viewer: { id: string; phone: string } }>> {
    try {
      const { viewer } = await this.viewerService.updateViewerPhone({
        viewerId,
        phone: dto.phone,
      });
      return portResult.success('修改手机号成功', {
        viewer: { id: viewer.id, phone: viewer.phone },
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        return portResult.fail('观众不存在');
      }
      throw error;
    }
  }
}
