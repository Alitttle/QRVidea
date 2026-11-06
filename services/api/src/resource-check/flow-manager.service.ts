import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Flow } from './entity/flow.entity';
import { UserFlow, UserResourceUsageChange } from './resource.types';

@Injectable()
export class FlowManager {
  constructor(
    @InjectRepository(Flow, 'polyv')
    private flowRepository: Repository<Flow>,
  ) {}

  // 根据用户ID及开始结束时间获取期间的总的流量值
  async getSumFlow(
    userId: string,
    startDate: string,
    endDate: string,
  ): Promise<number> {
    const result = await this.flowRepository
      .createQueryBuilder('flow')
      .select('SUM(flow.flowsize)', 'sumFlow')
      .where('flow.userid = :userId', { userId })
      .andWhere('flow.indate BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .getRawOne<{
        sumFlow: number;
      }>();

    return result?.sumFlow || 0;
  }

  // 获取某一天的流量使用量
  async getSumFlowOfOneDay(userId: string, date: Date): Promise<number> {
    const result = await this.flowRepository
      .createQueryBuilder('flow')
      .select('SUM(flow.flowsize)', 'sumFlow')
      .where('flow.userid = :userId', { userId })
      .andWhere('DATE(flow.indate) = DATE(:date)', { date })
      .getRawOne<{
        sumFlow: number;
      }>();

    return result?.sumFlow || 0;
  }

  // 获取多个用户某一天的流量使用量
  async getSumUsersFlowOfOneDay(
    userIds: string[],
    date: Date,
  ): Promise<UserFlow[]> {
    if (!userIds || userIds.length === 0) {
      return [];
    }

    return await this.flowRepository
      .createQueryBuilder('flow')
      .select('flow.userid', 'userId')
      .addSelect('SUM(flow.flowsize)', 'sumFlow')
      .where('flow.userid IN (:...userIds)', { userIds })
      .andWhere('DATE(flow.indate) = DATE(:date)', { date })
      .groupBy('flow.userid')
      .getRawMany();
  }

  // 批量获取多个用户某一天的流量使用量
  async getSumFlowOfOneDayBatch(
    userIds: string[],
    date: Date,
  ): Promise<UserResourceUsageChange[]> {
    return await this.flowRepository
      .createQueryBuilder('flow')
      .select('flow.userid', 'userId')
      .addSelect('SUM(flow.flowsize)', 'sumFlow')
      .addSelect('0', 'sumSpace') // 这里需要结合space表，暂时设为0
      .where('flow.userid IN (:...userIds)', { userIds })
      .andWhere('DATE(flow.indate) = DATE(:date)', { date })
      .groupBy('flow.userid')
      .getRawMany();
  }

  /**
   * 累加用户当日 CDN 流量（网宿日志同步）
   */
  async incrementDailyFlow(
    userId: string,
    flowBytes: number,
    date: Date = new Date(),
  ): Promise<void> {
    if (!userId || flowBytes <= 0) {
      return;
    }
    const indate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
    );
    const existing = await this.flowRepository.findOne({
      where: { userid: userId, indate },
    });
    if (existing) {
      await this.flowRepository.increment(
        { userid: userId, indate },
        'flowsize',
        flowBytes,
      );
      return;
    }
    const row = this.flowRepository.create({
      userid: userId,
      indate,
      flowsize: flowBytes,
      times: 0,
      ipnum: 0,
      ip_avg_playtimes: 0,
      playlong: 0,
      moflowsize: 0,
      dlflowsize: 0,
      moflowsize2: 0,
      moflowsize3: 0,
      dlflowsize2: 0,
      dtsflowsize: 0,
      dpvflowsize: 0,
      ovsflowsize: 0,
    });
    await this.flowRepository.save(row);
  }
}
