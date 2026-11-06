import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { portResult } from '../common/common';
import { RefreshMaterialCdnDirsDto } from './dto/refresh-material-cdn-dirs.dto';
import { MaterialCdnService } from './material-cdn.service';

/**
 * 素材 CDN 管理接口（含测试用刷新目录缓存）
 */
@ApiTags('素材CDN')
@Controller('material-cdn')
export class MaterialCdnController {
  constructor(private readonly materialCdnService: MaterialCdnService) {}

  /**
   * 清除指定用户的素材 CDN 目录缓存（refresh_dir）。
   * 用于流量为 0 时主动清除缓存，使后续访问回源到 material-origin 并得到 403。
   */
  @Post('refresh-user-dirs')
  @ApiOperation({
    summary: '清除用户素材 CDN 目录缓存',
    description:
      '传入用户 ID 列表，刷新其素材 CDN 目录缓存（refresh_dir），用于测试或流量耗尽后主动清缓存',
  })
  async refreshUserDirs(
    @Body() dto: RefreshMaterialCdnDirsDto,
  ): Promise<ReturnType<typeof portResult.success>> {
    await this.materialCdnService.refreshUserDirectories(dto.userIds);
    return portResult.success('已提交刷新任务', { count: dto.userIds.length });
  }
}
