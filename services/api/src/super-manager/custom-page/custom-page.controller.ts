import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import {
  CustomPageListDto,
  CustomPageListResDto,
} from 'src/custom-page/dto/custom-page.dto';
import { CustomPageService } from 'src/custom-page/custom-page.service';
import { portResult } from 'src/common/common';
import { SuperAdminGuard } from '../guards/super-admin.guard';

@Controller('super-manager/custom-page')
export class SuperManagerCustomPageController {
  constructor(private readonly customPageService: CustomPageService) {}

  @Get('list')
  @ApiOperation({
    summary: '获取全平台自定义页面列表',
    description: '超级管理员分页获取全平台自定义页面列表',
  })
  @ApiPortResult(CustomPageListResDto)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async getGlobalCustomPageList(@Query() query: CustomPageListDto) {
    const result = await this.customPageService.getGlobalList(query);
    return portResult.success('', result);
  }

  @Post(':id/delete')
  @ApiOperation({
    summary: '删除指定自定义页面',
    description: '超级管理员删除任意用户的自定义页面',
  })
  @ApiParam({ name: 'id', description: '自定义页面ID' })
  @ApiPortResult()
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async deleteCustomPageBySuperAdmin(@Param('id') id: string) {
    return this.customPageService.deleteGlobalById(id);
  }
}
