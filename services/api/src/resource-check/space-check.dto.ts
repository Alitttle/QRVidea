export class SpaceCheckResponseDto {
  isExceed: boolean;
  residualSpaceFormat: string;
  videoSizeFormat: string;
  residualSpace: number;
  videoSize: number;
}

export class PackageTypeDto {
  id: number;
  name: string;
}

export class UserMainInfoDto {
  // 空间使用情况
  spaceUsage: {
    total: number;
    used: number;
    available: number;
    totalFormat: string;
    usedFormat: string;
    availableFormat: string;
  };

  // 流量使用情况
  flowUsage: {
    total: number;
    used: number;
    available: number;
    totalFormat: string;
    usedFormat: string;
    availableFormat: string;
    // 详细的流量分类
    periodAvailable: number; // 主套餐可用流量
    periodAvailableFormat: string;
    tempAvailable: number; // 临时可用流量
    tempAvailableFormat: string;
    permanentAvailable: number; // 流量包可用流量
    permanentAvailableFormat: string;
  };

  // 视频总数
  totalVideos: number;

  // 服务套餐
  packageType: PackageTypeDto | null;

  // 服务期限
  serviceExpiration: Date | null;
  remainingDays: number;

  // 已开通待生效套餐
  pendingPackage?: {
    startDate: string;
    endDate: string;
    packageName: string;
  } | null;
}
