import { EncoderConfig } from '../encoder/encoder.interface';
import type {
  DataSourceConfig,
  ImageAliyunBucketConfig,
  LegacyAliyunOssConfig,
} from './data-source.types';

export interface EMAIL_CONFIG {
  user: string;
  pass: string;
  SMTP: string;
  IMAP: string;
  name: string;
  port?: number;
  secure?: boolean;
}

export interface TencentCosBucketConfig {
  bucket: string;
  region: string;
  /**
   * 公网访问 host（与 global-live-server 一致）。
   * 可为 COS 默认域名 `bucket.cos.region.myqcloud.com` 或 CDN 自定义域名，不含 `https://`。
   */
  host: string;
  /** STS 策略路径前缀，如 uploadvideo/* 或 {userId}/uploadmaterial/* */
  allowPrefix: string;
}

export interface TencentCosConfig {
  secretId: string;
  secretKey: string;
  durationSeconds: number;
  /** 点播：原视频与转码 mp4 分桶存放 */
  vod: {
    /** 原视频（管理端上传直传目标桶） */
    video: TencentCosBucketConfig;
    /** 转码后 mp4（播放/CDN，编码任务写入） */
    mp4: TencentCosBucketConfig;
  };
  /** 素材库（图片/音频/PDF/自定义页等） */
  material: TencentCosBucketConfig;
}

/** cloud = SaaS；private = 私有化部署（与 NODE_ENV 正交） */
export type DeployMode = 'cloud' | 'private';

/** 编排目标：K8s/K3s 或 Docker Compose */
export type DeployTarget = 'k8s' | 'compose';

export interface RustfsConfig {
  /** 集群内 endpoint，供 API/encoder/nginx-vod，如 http://rustfs.vod-private.svc:9000 */
  internalEndpoint: string;
  /** 对外 endpoint，供浏览器预签名，如 http://localhost:9000 */
  publicEndpoint: string;
  accessKey: string;
  secretKey: string;
  region?: string;
  buckets: {
    video: string;
    mp4: string;
    material: string;
  };
}

export default interface Config {
  /**
   * 部署模式，与 NODE_ENV 正交。
   * 未设置 DEPLOY_MODE 时默认为 cloud。
   */
  deployMode: DeployMode;

  /** 编排目标（私有化下由安装脚本注入） */
  deployTarget?: DeployTarget;

  /** 私有化：是否启用 CDN（默认 false，可配置开启） */
  cdnEnabled: boolean;

  /** 私有化：是否启用支付/套餐购买（默认 false） */
  billingEnabled: boolean;

  /** 私有化：注册是否要求邮箱验证码（无 SMTP 时为 false） */
  emailVerificationRequired: boolean;

  /** 私有化 HLS 网关域名（nginx-vod），浏览器可达，如 http://localhost:30090 */
  vodHlsDomain?: string;

  /**
   * 私有化 HLS 网关集群内地址（API/Worker 拉截帧用），
   * 如 http://nginx-vod:8080；缺省回退 vodHlsDomain
   */
  vodHlsInternalDomain?: string;
  mediaInternalToken?: string;

  /** 私有化 RustFS 配置 */
  rustfsConfig?: RustfsConfig;

  /** License 文件路径（私有化挂载；可选覆盖） */
  licensePath?: string;
  /** License 签名文件路径（私有化挂载；可选覆盖） */
  licenseSigPath?: string;

  // ALIYUN_SMS
  AliyunSms: {
    // 短信签名
    signName: string;
    // 阿里云短信的ACCESSID
    accessKeyId: string;
    // 阿里云短信的ACCESSSECRET
    accessKeySecret: string;
    // 阿里云验证码的短信模板ID
    codeTemplateId: string;
    // 阿里云注册成功的短信模板ID
    registerMessageTemplateId: string;
    // 阿里云注册成功发送给销售短信模板ID
    saleMessageTemplateId: string;
  };

  /** MySQL / Redis（原 Apollo backend.vod-datasource 等，请在各环境 config 文件填写） */
  dataSource: DataSourceConfig;

  /** 注册默认邮箱模板，如 polyv-default-%s@polyv.net */
  registerEmailDefaultTemplate: string;

  /** 编码等使用的阿里云 OSS RAM（原 Apollo aliyun.oss.*） */
  legacyAliyunOss: LegacyAliyunOssConfig;

  /** 按 bucket 的 OSS 键值（原 Apollo imageAliyun 命名空间） */
  imageAliyunBuckets: ImageAliyunBucketConfig;

  /** 用户自定义清晰度映射 userId -> dfNum */
  videoDfnNumMap: Record<string, number>;

  /** 强制使用 userid 分类树索引的用户 ID，逗号分隔 */
  forceUseUseridCatatreeStatusIdxUserIds: string;

  albumGroupMaxVideoLimit: number;

  emailConfig: EMAIL_CONFIG;

  polyvInfo: {
    email: string;
    telephone: string;
    mobile: string;
  };

  allowReferer: string[];

  apiHost: string;

  apolloNamespace: {
    global: string;
    /** Apollo 默认 namespace；小程序提醒 / 上传上限等本期 key 可配在此 */
    application: string;
    aliyun: string;
    imageAliyun: string;
  };

  // 前端页面地址
  frontEndUrl: string;

  jwtConfig: {
    secret: string;
    expireTime: number;
  };

  rememberMeTime: number;

  files: {
    htmlPath: string;
  };

  /** 本机开发访问 Google API 时代理，如 http://127.0.0.1:1087 */
  HTTPS_PROXY?: string;

  /** Google OAuth（管理端登录） */
  googleConfig: {
    clientId: string;
    clientSecret: string;
    /** OAuth 回调地址，需在 Google Cloud Console 配置 */
    redirectUri: string;
    loginExpires?: number;
  };

  watchDomain: string;

  /**
   * 平台默认观看域名（不带协议），用于拼接视频观看链接 https://{playerWatchDomain}/front/video/view?vid=。
   * 与 PC 管理后台的 VITE_PLAYER_WATCH_DOMAIN 保持一致（cuplayer-admin/src/utils/resolveWatchShareBaseUrl.ts）。
   * 注意与 watchDomain 区分：watchDomain 是酷播云自定义页面/专栏的观看域（watch.52player.net），
   * playerWatchDomain 是视频观看页（front/video/view）的域名。
   */
  playerWatchDomain: string;

  llmConfig: {
    baseURL: string;
    apiKey: string;
    model: string;
  };

  // 火山云（素材库 CDN 刷新用）：点播空间 + AK/SK
  imageAliyunConfig: {
    accessKey: string;
    secretKey: string;
    /** 点播空间名称，CreateCdnRefreshTask 必填 */
    spaceName: string;
  };

  // 素材库cdn地址域名
  materialCdnDomain: string;

  encoder: EncoderConfig;

  payConfig: {
    publicKey: string;
    privateKey: string;
    endpointSecret: string;
    stripePrices: {
      standard: string;
      premium: string;
    };
  };

  /** 新用户默认套餐 ID（packagetype.id，酷播免费版一般为 49） */
  defaultPackageId: number;

  /** 腾讯云 COS（视频源站上传、素材库上传、服务端删除预览对象） */
  cosConfig: TencentCosConfig;

  /** 网宿 CDN：回调解析 + 主动拉取日志/流量（AK/SK） */
  wangsuConfig: WangsuConfig;

  /** 腾讯云 EdgeOne 自定义域名（CNAME）配置，密钥由运维通过环境变量注入 */
  eoConfig: {
    zoneId: string;
    targetName: string;
    secretId: string;
    secretKey: string;
  };
}

export interface WangsuConfig {
  accessKey: string;
  secretKey: string;
  vodDomains: {
    mp4: string;
    m3u8: string;
    static?: string;
  };
  /** CDN 日志 URL 中 userId 路径段索引，默认 3 */
  userIdPathIndex: number;
}
