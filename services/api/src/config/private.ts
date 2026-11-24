/**
 * 私有化覆盖层：在 NODE_ENV 基座配置之上 merge。
 * 触发条件：DEPLOY_MODE=private（或 deployMode=private）。
 * 不改变 NODE_ENV；安装默认 NODE_ENV=production + DEPLOY_MODE=private。
 */
import type { DeployTarget, RustfsConfig } from './interface';
import type {
  MysqlJdbcConfig,
  RedisConnectionConfig,
} from './data-source.types';

const envOr = (key: string, fallback: string) =>
  process.env[key]?.trim() || fallback;

const parseBool = (value: string | undefined, fallback: boolean) => {
  if (value === undefined || value === '') {
    return fallback;
  }
  return !['0', 'false', 'no', 'off'].includes(value.toLowerCase());
};

/**
 * 视频观看页域名，不含协议。
 * 私有化观看页和视频页在同一入口，默认从 WATCH_DOMAIN / FRONT_END_URL 去掉协议。
 */
export function resolvePrivatePlayerWatchDomain(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const explicit = env.PLAYER_WATCH_DOMAIN?.trim();
  const raw =
    explicit ||
    env.WATCH_DOMAIN?.trim() ||
    env.FRONT_END_URL?.trim() ||
    '127.0.0.1';
  return raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

const hasSmtpConfigured = (): boolean => {
  const host = process.env.SMTP_HOST || process.env.EMAIL_SMTP;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  // 显式配置了 SMTP 才要求邮箱验证；否则跳过验证码
  return Boolean(host && user);
};

const buildRustfsConfig = (): RustfsConfig => ({
  internalEndpoint: envOr(
    'RUSTFS_INTERNAL_ENDPOINT',
    'http://rustfs.vod-private.svc:9000',
  ),
  publicEndpoint: envOr('RUSTFS_PUBLIC_ENDPOINT', 'http://127.0.0.1:9000'),
  accessKey: envOr('RUSTFS_ACCESS_KEY', 'rustfsadmin'),
  secretKey: envOr('RUSTFS_SECRET_KEY', 'rustfsadmin'),
  region: envOr('RUSTFS_REGION', 'us-east-1'),
  buckets: {
    video: envOr('RUSTFS_BUCKET_VIDEO', 'vod-upload'),
    mp4: envOr('RUSTFS_BUCKET_MP4', 'vod-mp4'),
    material: envOr('RUSTFS_BUCKET_MATERIAL', 'vod-material'),
  },
});

const deployTarget = (process.env.VOD_DEPLOY_TARGET ||
  process.env.DEPLOY_TARGET ||
  'k8s') as DeployTarget;

const parsePositiveInt = (
  raw: string | undefined,
  fallback: number,
): number => {
  const n = Number.parseInt(raw || '', 10);
  return Number.isFinite(n) && n >= 1 ? n : fallback;
};

const MYSQL_Q =
  'useUnicode=true&characterEncoding=UTF-8&zeroDateTimeBehavior=convertToNull&autoReconnect=true&allowMultiQueries=true&useSSL=false';

/**
 * 解析 REDIS_SENTINELS：`host1:26379,host2:26379` 或 `host1:26379;host2:26379`
 */
export function parseRedisSentinels(
  raw: string | undefined,
): Array<{ host: string; port: number }> | undefined {
  if (!raw?.trim()) {
    return undefined;
  }
  const parts = raw
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentinels: Array<{ host: string; port: number }> = [];
  for (const part of parts) {
    const [host, portStr] = part.split(':');
    if (!host) {
      continue;
    }
    const port = Number.parseInt(portStr || '26379', 10);
    if (!Number.isFinite(port)) {
      continue;
    }
    sentinels.push({ host, port });
  }
  return sentinels.length > 0 ? sentinels : undefined;
}

/** 由 INFRA_MODE / MYSQL_* / REDIS_* 构建私有化 dataSource（覆盖云端基座） */
export function buildPrivateDataSource(): {
  mysql: {
    cuplayer: MysqlJdbcConfig;
    primary: MysqlJdbcConfig;
    analytics: MysqlJdbcConfig;
  };
  redis: {
    vod: RedisConnectionConfig;
    vodV2: RedisConnectionConfig;
    singlepoint: RedisConnectionConfig;
  };
} {
  const mysqlHost = envOr('MYSQL_HOST', 'mysql.vod-private.svc');
  const mysqlPort = envOr('MYSQL_PORT', '3306');
  const mysqlUser = envOr('MYSQL_USER', 'root');
  const mysqlPass = envOr('MYSQL_PASSWORD', '');
  const replicaHost = process.env.MYSQL_REPLICA_HOST?.trim() || undefined;

  const jdbc = (database: string): MysqlJdbcConfig => ({
    url: `jdbc:mysql://${mysqlHost}:${mysqlPort}/${database}?${MYSQL_Q}`,
    username: mysqlUser,
    password: mysqlPass,
    database,
    ...(replicaHost ? { replicaHost } : {}),
  });

  const sentinels = parseRedisSentinels(process.env.REDIS_SENTINELS);
  const redisPassword = process.env.REDIS_PASSWORD ?? '';
  const redisBase: RedisConnectionConfig = sentinels
    ? {
        host: envOr('REDIS_HOST', sentinels[0].host),
        port: parsePositiveInt(process.env.REDIS_PORT, 6379),
        password: redisPassword,
        sentinels,
        masterName: envOr('REDIS_MASTER_NAME', 'mymaster'),
      }
    : {
        host: envOr('REDIS_HOST', 'redis.vod-private.svc'),
        port: parsePositiveInt(process.env.REDIS_PORT, 6379),
        password: redisPassword,
      };

  return {
    mysql: {
      cuplayer: jdbc(envOr('MYSQL_DB_CUPLAYER', 'cuplayer')),
      primary: jdbc(envOr('MYSQL_DB_PRIMARY', 'polyv')),
      analytics: jdbc(envOr('MYSQL_DB_ANALYTICS', 'polyv_analytics')),
    },
    redis: {
      vod: { ...redisBase },
      vodV2: { ...redisBase },
      singlepoint: { ...redisBase },
    },
  };
}

/** 与 private-deploy/db/seed/default-package.sql 中 packagetype.id 一致 */
export const PRIVATE_DEFAULT_PACKAGE_ID = 9000;

export default {
  deployMode: 'private' as const,
  deployTarget: deployTarget === 'compose' ? 'compose' : 'k8s',
  /** 私有化注册默认套餐：无限制买断档（须已执行 default-package.sql） */
  defaultPackageId: PRIVATE_DEFAULT_PACKAGE_ID,
  cdnEnabled: parseBool(process.env.CDN_ENABLED, false),
  billingEnabled: false,
  emailVerificationRequired: parseBool(
    process.env.EMAIL_VERIFICATION_REQUIRED,
    hasSmtpConfigured(),
  ),
  vodHlsDomain: envOr('VOD_HLS_DOMAIN', 'http://127.0.0.1:30090'),
  // API/Worker 容器内拉 thumb，不能用宿主机 127.0.0.1
  vodHlsInternalDomain: envOr(
    'VOD_HLS_INTERNAL_DOMAIN',
    'http://nginx-vod:8080',
  ),
  mediaInternalToken: envOr('MEDIA_INTERNAL_TOKEN', ''),
  // 观看页/分享 URL（admin 运行时注入同源值）
  watchDomain: envOr(
    'WATCH_DOMAIN',
    envOr('FRONT_END_URL', 'http://127.0.0.1:30112'),
  ),
  playerWatchDomain: resolvePrivatePlayerWatchDomain(),
  rustfsConfig: buildRustfsConfig(),
  licensePath: process.env.LICENSE_PATH || '/etc/vod-private/license.json',
  licenseSigPath:
    process.env.LICENSE_SIG_PATH || '/etc/vod-private/license.sig',
  materialCdnDomain: envOr('MATERIAL_CDN_DOMAIN', ''),
  dataSource: buildPrivateDataSource(),

  // —— 清空云端敏感默认值，避免 production/index 基座密钥在私有化运行时残留 ——
  AliyunSms: {
    signName: '',
    accessKeyId: '',
    accessKeySecret: '',
    codeTemplateId: '',
    registerMessageTemplateId: '',
    saleMessageTemplateId: '',
  },
  emailConfig: {
    user: process.env.SMTP_USER || process.env.EMAIL_USER || '',
    pass: process.env.SMTP_PASS || process.env.EMAIL_PASS || '',
    SMTP: process.env.SMTP_HOST || process.env.EMAIL_SMTP || '',
    IMAP: process.env.EMAIL_IMAP || '',
    name: process.env.EMAIL_FROM_NAME || 'QRVidea',
    port: parsePositiveInt(process.env.SMTP_PORT, 25),
    secure: parseBool(process.env.SMTP_SECURE, false),
  },
  llmConfig: {
    baseURL: process.env.LLM_BASE_URL || '',
    apiKey: process.env.LLM_API_KEY || '',
    model: process.env.LLM_MODEL || '',
  },
  imageAliyunConfig: {
    accessKey: '',
    secretKey: '',
    spaceName: '',
  },
  liveApiConfig: {
    serverBaseUrl: '',
    apiSecretKey: '',
  },
  aiApiConfig: {
    serverBaseUrl: '',
  },
  googleConfig: {
    clientId: envOr('GOOGLE_CLIENT_ID', ''),
    clientSecret: envOr('GOOGLE_CLIENT_SECRET', ''),
    redirectUri: envOr(
      'GOOGLE_REDIRECT_URI',
      envOr('GOOGLE_CALLBACK_URL', ''),
    ),
    loginExpires: 4 * 60 * 60,
  },
  payConfig: {
    publicKey: '',
    privateKey: '',
    endpointSecret: '',
    stripePrices: { standard: '', premium: '' },
  },
  wangsuConfig: {
    accessKey: '',
    secretKey: '',
    vodDomains: { mp4: '', m3u8: '', static: '' },
    userIdPathIndex: 0,
  },
  cosConfig: {
    secretId: '',
    secretKey: '',
    durationSeconds: 1800,
    vod: {
      video: { bucket: '', region: '', host: '', allowPrefix: '*' },
      mp4: { bucket: '', region: '', host: '', allowPrefix: '*' },
    },
    material: { bucket: '', region: '', host: '', allowPrefix: '*' },
  },
  eoConfig: {
    zoneId: '',
    targetName: '',
    secretId: '',
    secretKey: '',
  },
  jwtConfig: {
    secret: envOr('JWT_SECRET', 'change-me-in-private-deploy'),
    expireTime: 4 * 60 * 60,
  },

  encoder: {
    // 私有化 Job 落在业务命名空间，而非云端 kingsway-job
    namespace: process.env.ENCODER_K8S_NAMESPACE || 'vod-private',
    image:
      process.env.VOD_ENCODER_IMAGE || 'vod-private/global-vod-encoder:0.1.0',
    maxConcurrentEncodes: parsePositiveInt(
      process.env.VOD_MAX_CONCURRENT_ENCODES,
      1,
    ),
    ...(process.env.VOD_ENCODER_CPU
      ? { jobCpu: process.env.VOD_ENCODER_CPU }
      : {}),
    ...(process.env.VOD_ENCODER_MEMORY
      ? { jobMemory: process.env.VOD_ENCODER_MEMORY }
      : {}),
  },
};
