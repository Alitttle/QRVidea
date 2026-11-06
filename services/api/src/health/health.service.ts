import { Injectable } from '@nestjs/common';
import { Request, Response } from 'express';
import { healthLogger } from '../common/initLogger';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { delay } from '../common/utils';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class HealthService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    @InjectDataSource('default') private defaultDataSource: DataSource,
    @InjectDataSource('polyv') private polyvDataSource: DataSource,
    @InjectDataSource('analytics') private analyticsDataSource: DataSource,
  ) {}
  async healthCheck(req: Request, res: Response) {
    if (!this.isLocalIp(req)) {
      const ip = this.getIp(req);
      healthLogger.error({
        type: 'health check',
        error: 'ip Unauthorized',
        ip,
      });
      res.status(400).send();
      return;
    }
    const result = await this.normalCheck();
    if (!result) {
      healthLogger.error({ type: 'healthCheck', message: 'overtime' });
    }
    res.status(result ? 200 : 500).send();
  }

  private isLocalIp(req: Request) {
    const ip = this.getIp(req);
    if (!ip) {
      return false;
    }
    return (
      ip.indexOf('172.18') === 0 ||
      ip.indexOf('10.101') === 0 ||
      ip.indexOf('127') === 0
    );
  }

  private getIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    return raw || req.ip?.replace(/::ffff:/, '') || '';
  }

  private async normalCheck() {
    try {
      const [mysqlStatus, redisStatus] = await Promise.all([
        Promise.race([this.getAllDBHealth(), delay(3000)]),
        this.checkRedisStatus(),
      ]);
      if (!mysqlStatus) {
        healthLogger.error({
          type: 'healthnormalCheck',
          message: 'mysql overtime',
        });
      }
      return mysqlStatus && redisStatus;
    } catch (error: unknown) {
      healthLogger.error({ type: 'health check', error: error as Error });
      return false;
    }
  }

  private async getAllDBHealth() {
    const dbChecks = await Promise.all([
      this.getDBHealth(this.defaultDataSource, 'default'),
      this.getDBHealth(this.polyvDataSource, 'polyv'),
      this.getDBHealth(this.analyticsDataSource, 'analytics'),
    ]);
    return dbChecks.every((status) => status === true);
  }

  private async getDBHealth(dataSource: DataSource, dbName: string) {
    const queryRunner = dataSource.createQueryRunner();
    try {
      await queryRunner.query('SELECT 1 + 1 AS solution');
      return true;
    } catch (error: unknown) {
      healthLogger.error({
        type: 'health check mysql',
        dbName,
        error: error as Error,
      });
      return false;
    } finally {
      await queryRunner.release();
    }
  }

  private async checkRedisStatus() {
    let isReady = this.redis.status === 'ready';
    while (!isReady) {
      await delay(500);
      healthLogger.error({
        type: 'health check redis',
        error: 'redis unready',
        status: this.redis.status,
      });
      isReady = this.redis.status === 'ready';
    }
    return true;
  }
}
