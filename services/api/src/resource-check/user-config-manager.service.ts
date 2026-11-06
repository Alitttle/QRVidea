import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import { YesNoStatus } from './resource.types';

export interface UserConfig {
  status: YesNoStatus; // 'Y' | 'N'
  userId: string;
}

@Injectable()
export class UserConfigManager {
  constructor(
    @InjectRepository(UserConfigEntity, 'polyv')
    private userConfigRepository: Repository<UserConfigEntity>,
  ) {}

  // 获取用户配置
  async getUserConfig(userId: string): Promise<UserConfig | null> {
    try {
      const cfg = await this.userConfigRepository.findOne({
        where: { userId },
        select: ['userId', 'status'],
      });

      if (!cfg) {
        return null;
      }

      return {
        status: cfg.status ?? YesNoStatus.YES,
        userId: String(cfg.userId),
      };
    } catch (error) {
      console.error('Error getting user config:', error);
      return null;
    }
  }

  // 更新用户配置
  async updateUserConfig(userConfig: UserConfig): Promise<void> {
    try {
      await this.userConfigRepository.update(
        { userId: userConfig.userId },
        { status: userConfig.status },
      );
    } catch (error) {
      console.error('Error updating user config:', error);
      throw error;
    }
  }
}
