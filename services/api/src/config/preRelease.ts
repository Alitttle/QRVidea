/**
 * 私有化镜像构建时由 sanitize-config-for-private-image.sh 覆盖云端 env 文件。
 * 结构对齐 production.ts，无内网地址、无云厂商密钥；连接信息来自环境变量 / private.ts。
 */
import { encoderProduction } from './encoder';
import { kingswayProductionIntegration } from './integration';

const jdbc = (database: string) => ({
  url: `jdbc:mysql://127.0.0.1:3306/${database}`,
  username: 'vod',
  password: '',
  database,
});

const redis = { host: '127.0.0.1', port: 6379, password: '' };

export default {
  dataSource: {
    mysql: {
      cuplayer: jdbc('cuplayer'),
      primary: jdbc('polyv'),
      analytics: jdbc('polyv_analytics'),
    },
    redis: {
      vod: { ...redis },
      vodV2: { ...redis },
      singlepoint: { ...redis },
    },
  },
  allowReferer: [],
  frontEndUrl: '',
  apiHost: '',
  watchDomain: '',
  /** 视频观看页域名（不含协议）。私有化运行时由 private.ts 按 WATCH_DOMAIN 覆盖。 */
  playerWatchDomain: '127.0.0.1',
  materialCdnDomain: '',
  googleConfig: {
    clientId: '',
    clientSecret: '',
    redirectUri: '',
    loginExpires: 4 * 60 * 60,
  },
  defaultPackageId: kingswayProductionIntegration.defaultPackageId,
  payConfig: kingswayProductionIntegration.payConfig,
  wangsuConfig: kingswayProductionIntegration.wangsuConfig,
  cosConfig: kingswayProductionIntegration.cosConfig,
  encoder: encoderProduction,
  /** 私有化不使用腾讯云 EdgeOne；字段保留以满足 Config，值留空。 */
  eoConfig: {
    zoneId: '',
    targetName: '',
    secretId: '',
    secretKey: '',
  },
};
