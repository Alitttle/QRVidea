import { join } from 'path';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import config, { env } from './index';
import type {
  LegacyAliyunOssConfig,
  MysqlJdbcConfig,
  RedisConnectionConfig,
} from './data-source.types';

const JDBC_URL_PATTERN =
  /^jdbc:mysql:\/\/(?<host>[^:]+)(:(?<port>\d+))?\/(?<database>[^?#]+)/;

export function parseMysqlDatabaseFromUrl(
  url: string,
  fallback: string,
): string {
  const match = url.match(JDBC_URL_PATTERN);
  return match?.groups?.database ?? fallback;
}

/** 只有云端本地联调才允许 TypeORM 自动改表；私有化 schema 由安装包/增量 SQL 管理。 */
export function shouldSynchronizeSchema(
  nodeEnv: string,
  deployMode: string,
): boolean {
  return nodeEnv === 'local' && deployMode !== 'private';
}

/** 私有化本地默认不打印 SQL；需要排查时用 TYPEORM_LOGGING=true 打开。 */
export function shouldLogQueries(
  nodeEnv: string,
  deployMode: string,
): boolean {
  return (
    nodeEnv === 'local' &&
    (deployMode !== 'private' || process.env.TYPEORM_LOGGING === 'true')
  );
}

export function mysqlConfigToTypeOrm(
  jdbc: MysqlJdbcConfig,
  defaultDatabase: string,
): TypeOrmModuleOptions | null {
  const match = jdbc.url.match(JDBC_URL_PATTERN);
  if (!match || !jdbc.username) {
    return null;
  }

  const { host, port, database } = match.groups as {
    host: string;
    port?: string;
    database: string;
  };

  return {
    type: 'mysql',
    /** 优先 mysql2，兼容 MySQL 8 caching_sha2_password；勿用 legacy mysql 包 */
    connectorPackage: 'mysql2',
    host,
    port: parseInt(port || '3306', 10),
    username: jdbc.username,
    password: jdbc.password,
    database: jdbc.database ?? database ?? defaultDatabase,
    charset: 'utf8mb4',
    dateStrings: true,
    logging: shouldLogQueries(env, config.deployMode),
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
    // 私有化数据库由安装包 schema / 增量 SQL 管理，本地调试也不能让 TypeORM 改表，
    // 否则 synchronize 会尝试 DROP 外键依赖的索引（如 video_setting 的 userId 索引）。
    synchronize: shouldSynchronizeSchema(env, config.deployMode),
  };
}

export function resolveMysqlTypeOrmOptions(
  jdbc: MysqlJdbcConfig,
  defaultDatabase: string,
): TypeOrmModuleOptions {
  const options = mysqlConfigToTypeOrm(jdbc, defaultDatabase);
  if (!options || !('host' in options)) {
    throw new Error(
      `Database configuration not available (${defaultDatabase}). Fill src/config dataSource.mysql in your env file.`,
    );
  }

  // 云端 local 联调固定本机；私有化（含 NODE_ENV=local + DEPLOY_MODE=private）走 MYSQL_HOST
  if (env === 'local' && config.deployMode !== 'private') {
    return {
      ...options,
      host: '127.0.0.1',
      port: 3306,
      username: 'root',
      password: '',
      logging: false,
    };
  }

  if (options.host !== '127.0.0.1' && options.synchronize) {
    throw new Error(
      `危险操作、非本地不允许打开同步, 连接的配置: ${JSON.stringify(options)}`,
    );
  }

  return options;
}

export function getCuplayerMysqlSetting(): TypeOrmModuleOptions {
  return resolveMysqlTypeOrmOptions(
    config.dataSource.mysql.cuplayer,
    'cuplayer',
  );
}

export function getPrimaryMysqlSetting(): TypeOrmModuleOptions {
  return resolveMysqlTypeOrmOptions(config.dataSource.mysql.primary, 'polyv');
}

export function getAnalyticsMysqlSetting(): TypeOrmModuleOptions {
  return resolveMysqlTypeOrmOptions(
    config.dataSource.mysql.analytics,
    'polyv_analytics',
  );
}

export function getCuplayerMysqlDatabase(): string {
  const jdbc = config.dataSource.mysql.cuplayer;
  return jdbc.database ?? parseMysqlDatabaseFromUrl(jdbc.url, 'cuplayer');
}

export function getPrimaryMysqlDatabase(): string {
  const jdbc = config.dataSource.mysql.primary;
  return jdbc.database ?? parseMysqlDatabaseFromUrl(jdbc.url, 'polyv');
}

export function getLiveMysqlSetting(): TypeOrmModuleOptions {
  // Mexico 没有独立直播库。通知模块仍注册 livedb 连接，先复用主库，避免启动时连不上。
  return getPrimaryMysqlSetting();
}

export function getLiveMysqlDatabase(): string {
  return getPrimaryMysqlDatabase();
}

export function getAnalyticsMysqlDatabase(): string {
  const jdbc = config.dataSource.mysql.analytics;
  return (
    jdbc.database ?? parseMysqlDatabaseFromUrl(jdbc.url, 'polyv_analytics')
  );
}

export function buildRedisUrl(config: RedisConnectionConfig): string {
  if (config.password) {
    return `redis://:${encodeURIComponent(config.password)}@${config.host}:${config.port}`;
  }
  return `redis://${config.host}:${config.port}`;
}

/**
 * 供 @nestjs-modules/ioredis 使用：standalone 用 url；Sentinel 用 options。
 */
export function buildRedisModuleOptions(redis: RedisConnectionConfig): {
  type: 'single';
  url?: string;
  options?: {
    sentinels: Array<{ host: string; port: number }>;
    name: string;
    password?: string;
  };
} {
  if (redis.sentinels && redis.sentinels.length > 0) {
    return {
      type: 'single',
      options: {
        sentinels: redis.sentinels,
        name: redis.masterName || 'mymaster',
        ...(redis.password ? { password: redis.password } : {}),
      },
    };
  }
  return {
    type: 'single',
    url: buildRedisUrl(redis),
  };
}

/** ioredis 构造参数（initRedis / initVodRedis） */
export function buildIoredisOptions(redis: RedisConnectionConfig): {
  host?: string;
  port?: number;
  password?: string;
  sentinels?: Array<{ host: string; port: number }>;
  name?: string;
} {
  if (redis.sentinels && redis.sentinels.length > 0) {
    return {
      sentinels: redis.sentinels,
      name: redis.masterName || 'mymaster',
      ...(redis.password ? { password: redis.password } : {}),
    };
  }
  return {
    host: redis.host,
    port: redis.port,
    ...(redis.password ? { password: redis.password } : {}),
  };
}

export function getRedisSetting(): RedisConnectionConfig {
  const redis = config.dataSource.redis.singlepoint;
  if (env === 'local' && config.deployMode !== 'private') {
    return {
      host: redis.host || 'localhost',
      port: redis.port || 6379,
      password: redis.password ?? '',
    };
  }
  return redis;
}

export function getRedisSettingWaitUpdated(): Promise<RedisConnectionConfig> {
  return Promise.resolve(getRedisSetting());
}

export function getVodRedisSetting(): RedisConnectionConfig {
  return config.dataSource.redis.vod;
}

export function getVodRedisSettingV2(): RedisConnectionConfig {
  return config.dataSource.redis.vodV2;
}

export function getImageAliyunSettingByBucket(
  bucket: string,
): LegacyAliyunOssConfig {
  if (bucket === 'polyvupload') {
    return config.legacyAliyunOss;
  }

  const flat = config.imageAliyunBuckets;
  const prefix = `alioss.${bucket}.`;
  const group = flat[`${prefix}group`];
  const publicDomain = flat[`${prefix}domain`];
  const publicEndpoint = flat[`${prefix}endpoint`];
  const accessKeyId = flat[`alioss.group.${group}.accesskeyid`];
  const accessKeySecret =
    flat[`alioss.group.${group}.accesskeysecret.private-key`];
  const foreignBuckets = flat['alioss.foreign.buckets']?.split(',') ?? [];

  let internalEndpoint: string | undefined;
  let internalDomain: string | undefined;

  if (publicEndpoint != null) {
    if (group === 'sgu' || foreignBuckets.includes(bucket)) {
      internalEndpoint = publicEndpoint;
      internalDomain = publicDomain;
    } else {
      internalEndpoint = publicEndpoint.replace(
        '.aliyuncs.com',
        '-internal.aliyuncs.com',
      );
      internalDomain = `${bucket}.${internalEndpoint}`;
    }
  }

  return {
    group,
    publicDomain,
    publicEndpoint,
    accessKeyId: accessKeyId ?? '',
    accessKeySecret: accessKeySecret ?? '',
    internalEndpoint,
    internalDomain,
    roleArn: '',
    endpoint: internalEndpoint ?? '',
    bucket,
    definedDomain: internalDomain ?? '',
  };
}
