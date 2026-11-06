import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SpaceStat } from './entity/space-stat.entity';
import { UserSpace, UserResourceUsageChange } from './resource.types';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

@Injectable()
export class SpaceStatManager {
  constructor(
    @InjectRepository(SpaceStat, 'polyv')
    private spaceStatRepository: Repository<SpaceStat>,

    @InjectRedis()
    private readonly redis: Redis,
  ) {}

  // 增加登陆次数
  async addLoginNums(space: Partial<SpaceStat>): Promise<boolean> {
    try {
      if (!space.userid || !space.indate) {
        return false;
      }
      const existingSpace = await this.getSpaceStatByUserIdAndIndate(
        space.userid,
        space.indate,
      );

      if (!existingSpace) {
        const newSpace = this.spaceStatRepository.create({
          ...space,
          lmodify: new Date(),
          status: 1,
          videonum: 0,
          diskspace: 0,
          logintnum: 1,
        });
        await this.spaceStatRepository.save(newSpace);
        return true;
      } else {
        existingSpace.logintnum = this.toNumber(existingSpace.logintnum) + 1;
        existingSpace.lmodify = new Date();
        await this.spaceStatRepository.save(existingSpace);
        return true;
      }
    } catch (error) {
      console.error('addLoginNums error:', error);
      return false;
    }
  }

  /** space_stat.indate 为 DATE，需按自然日匹配，避免带时分秒导致查不到当天记录 */
  private normalizeIndate(date: Date): Date {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }

  // 根据userId 和 InDate 查询空间信息
  async getSpaceStatByUserIdAndIndate(
    userId: string,
    date: Date,
  ): Promise<SpaceStat | null> {
    const indate = this.normalizeIndate(date);
    return await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .where('spaceStat.userid = :userId', { userId })
      .andWhere('DATE(spaceStat.indate) = DATE(:indate)', { indate })
      .getOne();
  }

  /** MySQL bigint 经 TypeORM 读回常为 string，必须显式转 number 再运算 */
  private toNumber(value: unknown): number {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  // 更新spacestat条目，主要用于文件增加，删除统计源文件大小
  // 使用 INSERT ... ON DUPLICATE KEY UPDATE，避免并发先查后插导致主键冲突
  async updateSpaceStat(
    space: Partial<SpaceStat>,
    changeVideoNum: number,
  ): Promise<boolean> {
    try {
      if (!space.userid || !space.indate) {
        return false;
      }
      space.indate = this.normalizeIndate(space.indate);
      const deltaDiskspace = this.toNumber(space.diskspace);
      const existingSpace = await this.getSpaceStatByUserIdAndIndate(
        space.userid,
        space.indate,
      );

      if (!existingSpace) {
        const newSpace = this.spaceStatRepository.create({
          ...space,
          diskspace: deltaDiskspace,
          lmodify: new Date(),
          videonum: 1,
          status: 1,
          logintnum: 1,
        });
        await this.spaceStatRepository.save(newSpace);
        return true;
      } else {
        const diskspace =
          deltaDiskspace + this.toNumber(existingSpace.diskspace);
        existingSpace.diskspace = diskspace;

        // 是否增加文件个数，或减少文件个数
        const existingVideoNum = this.toNumber(existingSpace.videonum);
        const videonum =
          deltaDiskspace > 0
            ? existingVideoNum + changeVideoNum
            : existingVideoNum - changeVideoNum;
        existingSpace.videonum = videonum;
        existingSpace.lmodify = new Date();

        await this.spaceStatRepository.save(existingSpace);
        return true;
      }
    } catch (error) {
      console.error('updateSpaceStat error:', error);
      return false;
    }
  }

  /** indate 按本地日历日格式化为 YYYY-MM-DD，避免 toISOString 时区偏移 */
  private formatIndate(indate: Date | string): string {
    if (typeof indate === 'string') {
      return indate.slice(0, 10);
    }
    const y = indate.getFullYear();
    const m = String(indate.getMonth() + 1).padStart(2, '0');
    const d = String(indate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // 加锁更新space stat
  async lockUpdateSpaceStat(
    userid: string,
    space: Partial<SpaceStat>,
    changeVideoNum: number,
  ): Promise<boolean> {
    const spaceStatLockKey = `UPDATE_SPACE_STAT_LOCK:${userid}`;
    const lockExp = 5 * 1000; // 5秒
    const lockValue = await this.redisLock(spaceStatLockKey, lockExp);

    if (!lockValue) {
      return false;
    }

    try {
      return await this.updateSpaceStat(space, changeVideoNum);
    } catch (error) {
      console.error('lockUpdateSpaceStat error. userid=', userid, error);
    } finally {
      await this.redisUnlock(spaceStatLockKey, lockValue);
    }
    return false;
  }

  // 根据用户查询空间的总使用量
  async getSumSpace(userId: string): Promise<number> {
    const result = await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .select('SUM(spaceStat.diskspace)', 'sumSpace')
      .where('spaceStat.userid = :userId', { userId })
      .getRawOne<{
        sumSpace: number;
      }>();

    return Number(result?.sumSpace) || 0;
  }

  // 根据用户以及活动时间获取用户活动时间内上传的视频数量
  async getSumVideoNum(
    userId: string,
    fromDay: Date,
    toDay: Date,
  ): Promise<number> {
    const result = await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .select('SUM(spaceStat.videonum)', 'sumVideoNum')
      .where('spaceStat.userid = :userId', { userId })
      .andWhere('spaceStat.indate BETWEEN :fromDay AND :toDay', {
        fromDay,
        toDay,
      })
      .getRawOne<{
        sumVideoNum: number;
      }>();

    return Number(result?.sumVideoNum) || 0;
  }

  // 根据用户以及活动时间获取用户活动时间内上传的视频空间
  async getSumSpaceByDate(
    userId: string,
    fromDay: Date,
    toDay: Date,
  ): Promise<number> {
    const result = await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .select('SUM(spaceStat.diskspace)', 'sumSpace')
      .where('spaceStat.userid = :userId', { userId })
      .andWhere('spaceStat.indate BETWEEN :fromDay AND :toDay', {
        fromDay,
        toDay,
      })
      .getRawOne<{
        sumSpace: number;
      }>();

    return Number(result?.sumSpace) || 0;
  }

  // 获取某一天的空间使用量
  async getSumSpaceOfOneDay(userId: string, date: Date): Promise<number> {
    const result = await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .select('SUM(spaceStat.diskspace)', 'sumSpace')
      .where('spaceStat.userid = :userId', { userId })
      .andWhere('DATE(spaceStat.indate) = DATE(:date)', { date })
      .getRawOne<{
        sumSpace: number;
      }>();

    return Number(result?.sumSpace) || 0;
  }

  // 获取多个用户某一天的空间使用量
  async getSumUsersSpaceOfOneDay(
    userIds: string[],
    date: Date,
  ): Promise<UserSpace[]> {
    if (!userIds || userIds.length === 0) {
      return [];
    }

    return await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .select('spaceStat.userid', 'userId')
      .addSelect('SUM(spaceStat.diskspace)', 'sumSpace')
      .where('spaceStat.userid IN (:...userIds)', { userIds })
      .andWhere('DATE(spaceStat.indate) = DATE(:date)', { date })
      .groupBy('spaceStat.userid')
      .getRawMany();
  }

  // 批量获取多个用户某一天的空间使用量
  async getSumSpaceOfOneDayBatch(
    userIds: string[],
    date: Date,
  ): Promise<UserResourceUsageChange[]> {
    return await this.spaceStatRepository
      .createQueryBuilder('spaceStat')
      .select('spaceStat.userid', 'userId')
      .addSelect('SUM(spaceStat.diskspace)', 'sumSpace')
      .addSelect('0', 'sumFlow') // 这里需要结合flow表，暂时设为0
      .where('spaceStat.userid IN (:...userIds)', { userIds })
      .andWhere('DATE(spaceStat.indate) = DATE(:date)', { date })
      .groupBy('spaceStat.userid')
      .getRawMany();
  }

  // Redis锁实现
  private async redisLock(key: string, expire: number): Promise<string | null> {
    const lockValue = Math.random().toString(36).substring(2);
    const result = await this.redis.set(key, lockValue, 'PX', expire, 'NX');
    return result === 'OK' ? lockValue : null;
  }

  private async redisUnlock(key: string, lockValue: string): Promise<void> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    await this.redis.eval(script, 1, key, lockValue);
  }
}
