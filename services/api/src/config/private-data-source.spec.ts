/**
 * @jest-environment node
 *
 * 私有化 dataSource 由环境变量构建；本文件在加载 config 前设置 DEPLOY_MODE。
 * 注意：config 模块在进程内单例，本文件应独立跑或放在最前。
 */
describe('buildPrivateDataSource (via private.ts helpers)', () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('builds standalone MySQL/Redis from MYSQL_HOST / REDIS_HOST', async () => {
    process.env.MYSQL_HOST = 'mysql.vod-private.svc';
    process.env.MYSQL_PORT = '3306';
    process.env.MYSQL_USER = 'vod';
    process.env.MYSQL_PASSWORD = 'secret';
    process.env.REDIS_HOST = 'redis.vod-private.svc';
    process.env.REDIS_PORT = '6379';
    process.env.REDIS_PASSWORD = 'rpass';
    delete process.env.REDIS_SENTINELS;
    delete process.env.MYSQL_REPLICA_HOST;

    const { buildPrivateDataSource } = await import('./private');
    const ds = buildPrivateDataSource();

    expect(ds.mysql.primary.url).toContain(
      'jdbc:mysql://mysql.vod-private.svc:3306/polyv',
    );
    expect(ds.mysql.primary.username).toBe('vod');
    expect(ds.mysql.primary.replicaHost).toBeUndefined();
    expect(ds.redis.singlepoint).toEqual({
      host: 'redis.vod-private.svc',
      port: 6379,
      password: 'rpass',
    });
    expect(ds.redis.singlepoint.sentinels).toBeUndefined();
  });

  it('builds Sentinel Redis and MySQL replica host for cluster', async () => {
    process.env.MYSQL_HOST = 'mysql-primary.vod-private.svc';
    process.env.MYSQL_REPLICA_HOST = 'mysql-replica.vod-private.svc';
    process.env.MYSQL_USER = 'vod';
    process.env.MYSQL_PASSWORD = 'secret';
    process.env.REDIS_SENTINELS =
      'redis-sentinel-0:26379,redis-sentinel-1:26379,redis-sentinel-2:26379';
    process.env.REDIS_MASTER_NAME = 'mymaster';
    process.env.REDIS_PASSWORD = 'rpass';

    const { buildPrivateDataSource } = await import('./private');
    const ds = buildPrivateDataSource();

    expect(ds.mysql.cuplayer.replicaHost).toBe(
      'mysql-replica.vod-private.svc',
    );
    expect(ds.mysql.primary.url).toContain('mysql-primary.vod-private.svc');
    expect(ds.redis.singlepoint.sentinels).toEqual([
      { host: 'redis-sentinel-0', port: 26379 },
      { host: 'redis-sentinel-1', port: 26379 },
      { host: 'redis-sentinel-2', port: 26379 },
    ]);
    expect(ds.redis.singlepoint.masterName).toBe('mymaster');
    expect(ds.redis.vod.sentinels?.length).toBe(3);
  });

  it('exports PRIVATE_DEFAULT_PACKAGE_ID 9000 for private registration', async () => {
    const { PRIVATE_DEFAULT_PACKAGE_ID } = await import('./private');
    expect(PRIVATE_DEFAULT_PACKAGE_ID).toBe(9000);
  });
});
