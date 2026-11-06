/**
 * 私有化镜像构建用：覆盖 integration.ts，不含 Stripe / 网宿 / 腾讯云 COS 密钥。
 * 注意：本文件会被复制为 ../integration.ts，故 import 路径按「位于 src/config/」书写。
 * stubs/ 目录本身不参与 nest build（见 tsconfig.build.json exclude）。
 */
import type { TencentCosConfig, WangsuConfig } from './interface';

export type StripePriceConfig = {
  standard: string;
  premium: string;
};

export type IntegrationPayConfig = {
  publicKey: string;
  privateKey: string;
  endpointSecret: string;
  stripePrices: StripePriceConfig;
};

const emptyPay: IntegrationPayConfig = {
  publicKey: '',
  privateKey: '',
  endpointSecret: '',
  stripePrices: { standard: '', premium: '' },
};

const emptyWangsu: WangsuConfig = {
  accessKey: '',
  secretKey: '',
  vodDomains: { mp4: '', m3u8: '', static: '' },
  userIdPathIndex: 0,
};

const emptyCos: TencentCosConfig = {
  secretId: '',
  secretKey: '',
  durationSeconds: 1800,
  vod: {
    video: { bucket: '', region: '', host: '', allowPrefix: '*' },
    mp4: { bucket: '', region: '', host: '', allowPrefix: '*' },
  },
  material: { bucket: '', region: '', host: '', allowPrefix: '*' },
};

export const kingswayIntegration: {
  defaultPackageId: number;
  payConfig: IntegrationPayConfig;
  wangsuConfig: WangsuConfig;
  cosConfig: TencentCosConfig;
} = {
  defaultPackageId: 9000,
  payConfig: emptyPay,
  wangsuConfig: emptyWangsu,
  cosConfig: emptyCos,
};

export const kingswayProductionIntegration = { ...kingswayIntegration };

/** @deprecated */
export const productionIntegrationPlaceholder = kingswayProductionIntegration;
