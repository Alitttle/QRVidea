import type {
  DataSourceConfig,
  ImageAliyunBucketConfig,
  LegacyAliyunOssConfig,
  WxAppletLoginConfig,
} from './data-source.types';

/** 空 MySQL JDBC，请在 local / development / production 中填写 */
export const emptyMysqlJdbc = {
  url: '',
  username: '',
  password: '',
} as const;

export const emptyRedis = {
  host: '',
  port: 6379,
  password: '',
} as const;

/** 各环境可覆盖的 dataSource 占位（Apollo 已移除） */
export const emptyDataSourceConfig: DataSourceConfig = {
  mysql: {
    cuplayer: { ...emptyMysqlJdbc, database: 'cuplayer' },
    primary: { ...emptyMysqlJdbc, database: 'polyv' },
    analytics: { ...emptyMysqlJdbc, database: 'polyv_analytics' },
  },
  redis: {
    vod: { ...emptyRedis },
    vodV2: { ...emptyRedis },
    singlepoint: { ...emptyRedis },
  },
};

export const emptyWxAppletLogin: WxAppletLoginConfig = {
  appId: '',
  appSecret: '',
  page: 'pages/auth/auth',
  envVersion: 'release',
  maxQueueSize: 20,
  expireTime: 300,
};

export const emptyLegacyAliyunOss: LegacyAliyunOssConfig = {
  accessKeyId: '',
  accessKeySecret: '',
  roleArn: '',
  endpoint: '',
  bucket: '',
  definedDomain: '',
};

export const emptyImageAliyunBuckets: ImageAliyunBucketConfig = {};
