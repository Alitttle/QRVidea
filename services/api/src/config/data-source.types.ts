/** Redis 连接（原 Apollo vod.redis.*） */
export interface RedisConnectionConfig {
  host: string;
  port: number;
  password: string;
  /**
   * Sentinel 模式（私有化 INFRA_MODE=cluster）：
   * 有 sentinels + masterName 时走 Sentinel，忽略单一 host 作为直连。
   */
  sentinels?: Array<{ host: string; port: number }>;
  /** Sentinel master 名，默认 mymaster */
  masterName?: string;
}

/**
 * MySQL JDBC 连接（原 Apollo vod.mysql.*.url/username/password）
 * url 示例: jdbc:mysql://host:3306/dbname?useUnicode=true&...
 */
export interface MysqlJdbcConfig {
  url: string;
  username: string;
  password: string;
  /** 覆盖 URL 解析出的库名，用于 TypeORM @Entity database */
  database?: string;
  /** 可选只读副本 host（私有化主从；v1 读写仍打 primary） */
  replicaHost?: string;
}

/** 小程序扫码登录（原 Apollo wx.applet.*） */
export interface WxAppletLoginConfig {
  appId: string;
  appSecret: string;
  page: string;
  envVersion: 'release' | 'trial' | 'develop';
  maxQueueSize: number;
  expireTime: number;
}

/** 编码等仍使用的阿里云 OSS RAM 配置（原 Apollo aliyun.oss.*） */
export interface LegacyAliyunOssConfig {
  accessKeyId: string;
  accessKeySecret: string;
  roleArn: string;
  endpoint: string;
  bucket: string;
  definedDomain: string;
  group?: string;
  publicDomain?: string;
  publicEndpoint?: string;
  internalEndpoint?: string;
  internalDomain?: string;
}

/** 按 bucket 的 OSS 配置键值（原 Apollo imageAliyun 命名空间） */
export type ImageAliyunBucketConfig = Record<string, string | undefined>;

export interface DataSourceConfig {
  mysql: {
    cuplayer: MysqlJdbcConfig;
    primary: MysqlJdbcConfig;
    analytics: MysqlJdbcConfig;
  };
  redis: {
    /** 主 Redis / vod.redis（Nest RedisModule、initRedis） */
    vod: RedisConnectionConfig;
    /** vod.redis.v2 */
    vodV2: RedisConnectionConfig;
    /** vod.redis.singlepoint */
    singlepoint: RedisConnectionConfig;
  };
}
