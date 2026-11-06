import {
  Controller,
  Get,
  Query,
  UseGuards,
  HttpException,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { UserResourceAvailableService } from './user-resource-available-service';
import { PackagetypeService } from '../user/packagetype.service';
import { UserPackageService } from '../user/user-package.service';
import { UserService } from '../user/user.service';
import { FileSizeUtil } from './file-size.util';
import {
  SpaceCheckResponseDto,
  UserMainInfoDto,
  PackageTypeDto,
} from './space-check.dto';
import { portResult, PortResultType } from '../common/common';
import { resolveRemainingDays } from './remaining-days.util';

@Controller('secure/uploadvideo_v2')
@UseGuards(ManageAuthGuard)
export class SpaceCheckController {
  constructor(
    private readonly userResourceAvailableService: UserResourceAvailableService,
    private readonly packagetypeService: PackagetypeService,
    private readonly userPackageService: UserPackageService,
    private readonly userService: UserService,
  ) {}

  @Get('space-check')
  async checkAvailSpace(
    @Query('size') size: string,
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<SpaceCheckResponseDto>> {
    try {
      const userId = await this.userService.resolveManageUserId(req.user);
      const videoSize = parseInt(size) || 0;

      const spaceItemState =
        await this.userResourceAvailableService.getSpaceItemStateByUserId(
          userId,
        );

      // 获取剩余空间
      const residualSpace = spaceItemState.getDisplayTotalAvailable();

      // 判断是否超出空间限制
      const isExceed = spaceItemState.isNoAmountAndOutOfAvailable();

      // 格式化文件大小
      const residualSpaceFormat = FileSizeUtil.formatFileSize(residualSpace);
      const videoSizeFormat = FileSizeUtil.formatFileSize(videoSize);

      const result: SpaceCheckResponseDto = {
        isExceed,
        residualSpaceFormat,
        videoSizeFormat,
        residualSpace,
        videoSize,
      };

      return portResult.success('', result);
    } catch (error) {
      console.error('check space failed:', error);
      throw new HttpException(
        'Check space failed. Please check the backend log',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('main-info')
  async getMainInfo(
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<UserMainInfoDto>> {
    try {
      const userId = await this.userService.resolveManageUserId(req.user);

      const spaceItemState =
        await this.userResourceAvailableService.getSpaceItemStateByUserId(
          userId,
        );

      const flowItemState =
        await this.userResourceAvailableService.getFlowItemStateByUserId(
          userId,
        );

      // 获取视频总数
      const totalVideos =
        await this.userResourceAvailableService.countVideoPool(userId);

      // 套餐：cuplayer.user.packagetypeId，未设置时由配额或默认套餐推断
      let packageType: PackageTypeDto | null = null;
      const packagetypeId =
        await this.userPackageService.resolvePackagetypeIdForUser(userId);
      const packagetype =
        await this.packagetypeService.getPackagetype(packagetypeId);
      if (packagetype) {
        packageType = {
          id: packagetype.id,
          name: packagetype.name || '未知套餐',
        };
      }

      // 计算服务期限和剩余天数
      // 天数口径统一走 resolveRemainingDays（到期日 +1 天后与 now 取整天差，对应 Java 逻辑），
      // 到期/流量提醒（D9 第 3 条）复用同一函数，避免两端差一天。
      let serviceExpiration: Date | null = null;
      let remainingDays = 0;

      if (spaceItemState.getPackageExpireDate()) {
        serviceExpiration = spaceItemState.getPackageExpireDate();
        remainingDays = resolveRemainingDays(serviceExpiration, new Date());
      }

      // 与 Java MainSecureController 一致：已用 = 总量 - PCS 展示可用量
      const totalSpace = spaceItemState.getTotal();
      const displaySpaceAvailable = spaceItemState.getDisplayTotalAvailable();
      const usedSpace = totalSpace - displaySpaceAvailable;
      const pendingPackage: UserMainInfoDto['pendingPackage'] = null;

      // 构建返回数据
      const result: UserMainInfoDto = {
        spaceUsage: {
          total: totalSpace,
          used: usedSpace,
          available: displaySpaceAvailable,
          totalFormat: FileSizeUtil.formatFileSize(totalSpace),
          usedFormat: FileSizeUtil.formatFileSize(usedSpace),
          availableFormat: FileSizeUtil.formatFileSize(displaySpaceAvailable),
        },
        flowUsage: {
          total: flowItemState.getTotal(),
          used:
            flowItemState.getTotal() - flowItemState.getDisplayTotalAvailable(),
          available: flowItemState.getDisplayTotalAvailable(),
          totalFormat: FileSizeUtil.formatFileSize(flowItemState.getTotal()),
          usedFormat: FileSizeUtil.formatFileSize(
            flowItemState.getTotal() - flowItemState.getDisplayTotalAvailable(),
          ),
          availableFormat: FileSizeUtil.formatFileSize(
            flowItemState.getDisplayTotalAvailable(),
          ),
          // 详细的流量分类 - 严格按照Java逻辑
          periodAvailable:
            flowItemState.getDisplayDetail()?.periodAvailable || 0,
          periodAvailableFormat: FileSizeUtil.formatFileSize(
            flowItemState.getDisplayDetail()?.periodAvailable || 0,
          ),
          tempAvailable: flowItemState.getDisplayDetail()?.tempAvailable || 0,
          tempAvailableFormat: FileSizeUtil.formatFileSize(
            flowItemState.getDisplayDetail()?.tempAvailable || 0,
          ),
          permanentAvailable:
            flowItemState.getDisplayDetail()?.permanentAvailable || 0,
          permanentAvailableFormat: FileSizeUtil.formatFileSize(
            flowItemState.getDisplayDetail()?.permanentAvailable || 0,
          ),
        },
        totalVideos,
        packageType,
        serviceExpiration,
        remainingDays,
        pendingPackage,
      };

      return portResult.success('', result);
    } catch (error) {
      console.error('get main info failed:', error);
      throw new HttpException(
        'Get main info failed. Please check the backend log',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
