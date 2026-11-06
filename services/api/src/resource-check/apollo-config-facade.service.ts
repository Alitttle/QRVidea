import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ApolloConfigFacade {
  constructor(private readonly configService: ConfigService) {}

  // 获取最大可用量配置
  getMaximumAvailable(): number {
    // 从配置中获取最大可用量，默认值可以根据业务需求设置
    return this.configService.get<number>(
      'MAXIMUM_AVAILABLE',
      100 * 1024 * 1024 * 1024,
    ); // 默认100GB
  }

  // 获取PCS灰度用户配置
  getPcsGrayUserConfig(): Record<string, unknown> {
    return this.configService.get('PCS_GRAY_USER_CONFIG', {});
  }

  // 获取资源检查配置
  getResourceCheckConfig(): Record<string, unknown> {
    return this.configService.get('RESOURCE_CHECK_CONFIG', {
      cacheExpireTime: 3600, // 1小时
      maxRetryTimes: 3,
    });
  }
}
