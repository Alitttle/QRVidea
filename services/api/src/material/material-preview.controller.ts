import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { MaterialService } from './material.service';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';

/**
 * 素材公开预览接口（#23525 D2）。
 *
 * **免登录**：扫码打开的观看页需要它，且素材直链本身无鉴权（R6），
 * 所以不能放进类级挂了 `ManageAuthGuard` 的 `MaterialController`。
 * 素材不存在 / 已删除 / video 类型统一返回 404。
 */
@Controller('material')
@ApiTags('素材库')
export class MaterialPreviewController {
  constructor(private readonly materialService: MaterialService) {}

  @Get('preview/:materialId')
  @ApiOperation({
    summary: '获取素材公开预览信息',
    description: '免登录；素材不存在、已删除或为视频素材时返回 404',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async getMaterialPreviewInfo(@Param('materialId') materialId: string) {
    const result =
      await this.materialService.getMaterialPreviewInfo(materialId);
    if (!result.success) {
      throw new NotFoundException(result.message || '素材不存在');
    }
    return portResult.success('', result.data);
  }
}
