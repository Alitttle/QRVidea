import local from './local';
import development from './development';
import production from './production';
import preRelease from './preRelease';
import privateOverlay from './private';
import Config from './interface';
import { EncoderConfig } from '../encoder/encoder.interface';
import { emptyImageAliyunBuckets, emptyLegacyAliyunOss } from './defaults';
import { resolveDeployMode } from './deploy-mode';

const allowedEnvs = [
  'local',
  'development',
  'preRelease',
  'production',
  'test',
];
const nodeEnv = process.env.NODE_ENV;

if (!nodeEnv || !allowedEnvs.includes(nodeEnv)) {
  throw new Error(
    `Invalid or missing NODE_ENV: '${nodeEnv}'. Must be one of ${allowedEnvs.join(
      ', ',
    )}`,
  );
}

export const env = nodeEnv as
  | 'local'
  | 'development'
  | 'preRelease'
  | 'production'
  | 'test';

const envConfig =
  env === 'local'
    ? local
    : env === 'production'
      ? production
      : env === 'preRelease'
        ? preRelease
        : development;

const deployMode = resolveDeployMode();

/** 私有化 overlay 浅合并会覆盖整个 encoder，需对 encoder 做深合并 */
const buildPrivateOverlay = (): Partial<Config> => {
  const overlay = privateOverlay as unknown as Partial<Config> & {
    encoder?: Partial<EncoderConfig>;
  };
  const { encoder: privateEncoder, ...rest } = overlay;
  const baseEncoder = (envConfig as { encoder?: EncoderConfig }).encoder;
  return {
    ...rest,
    ...(privateEncoder && baseEncoder
      ? { encoder: { ...baseEncoder, ...privateEncoder } }
      : privateEncoder
        ? { encoder: privateEncoder as EncoderConfig }
        : {}),
  };
};

const baseGoogleConfig = (envConfig as { googleConfig?: Config['googleConfig'] })
  .googleConfig;
const privateGoogleConfig =
  deployMode === 'private'
    ? (privateOverlay as { googleConfig?: Config['googleConfig'] }).googleConfig
    : undefined;
const googleConfig: Config['googleConfig'] = {
  clientId:
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    privateGoogleConfig?.clientId ||
    baseGoogleConfig?.clientId ||
    '',
  clientSecret:
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    privateGoogleConfig?.clientSecret ||
    baseGoogleConfig?.clientSecret ||
    '',
  redirectUri:
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    privateGoogleConfig?.redirectUri ||
    baseGoogleConfig?.redirectUri ||
    '',
  loginExpires:
    privateGoogleConfig?.loginExpires ||
    baseGoogleConfig?.loginExpires ||
    4 * 60 * 60,
};

const config: Config = {
  deployMode: 'cloud',
  cdnEnabled: true,
  billingEnabled: true,
  emailVerificationRequired: true,

  AliyunSms: {
    signName: '酷播云',
    accessKeyId: '',
    accessKeySecret: '',
    codeTemplateId: 'SMS_168730684',
    registerMessageTemplateId: 'SMS_168821910',
    saleMessageTemplateId: 'SMS_168821759',
  },

  emailConfig: {
    user: 'service@kingswayvideo.com',
    pass: '',
    SMTP: 'c2.icoremail.net',
    IMAP: 'c2.icoremail.net',
    name: 'QRVidea',
    port: 25,
    secure: false,
  },

  polyvInfo: {
    email: 'service@polyv.net',
    telephone: '400-158-8816',
    mobile: '13288484543',
  },

  registerEmailDefaultTemplate: '',
  legacyAliyunOss: emptyLegacyAliyunOss,
  imageAliyunBuckets: emptyImageAliyunBuckets,
  videoDfnNumMap: {},
  forceUseUseridCatatreeStatusIdxUserIds: '',
  albumGroupMaxVideoLimit: 200,
  apolloNamespace: {
    global: 'backend.vod-datasource',
    application: 'application',
    aliyun: 'backend.vod-common',
    imageAliyun: 'backend.aliyun',
  },

  jwtConfig: {
    secret: '',
    expireTime: 4 * 60 * 60,
  },

  rememberMeTime: 24 * 60 * 60 * 15,

  files: {
    htmlPath: '/data/htmlfile/',
  },

  llmConfig: {
    baseURL: 'https://api.deepseek.com',
    apiKey: '',
    model: 'deepseek-reasoner',
  },

  imageAliyunConfig: {
    accessKey: '',
    secretKey: '',
    spaceName: 'polyv-vod', // 素材库点播空间名称，可在环境 config 中覆盖
  },

  ...envConfig,

  ...(deployMode === 'private' ? buildPrivateOverlay() : {}),

  // Google OAuth must be resolved after the environment and private overlays;
  // otherwise an empty cloud/default value can overwrite deployment secrets.
  googleConfig,

  ...(deployMode !== 'private' ? {
    payConfig: {
      ...envConfig.payConfig,
      publicKey: process.env.STRIPE_PUBLIC_KEY?.trim() || envConfig.payConfig.publicKey,
      privateKey: process.env.STRIPE_SECRET_KEY?.trim() || envConfig.payConfig.privateKey,
      endpointSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || envConfig.payConfig.endpointSecret,
      stripePrices: {
        standard: process.env.STRIPE_PRICE_STANDARD?.trim() || envConfig.payConfig.stripePrices.standard,
        premium: process.env.STRIPE_PRICE_PREMIUM?.trim() || envConfig.payConfig.stripePrices.premium,
      },
    },
  } : {}),

  ...(process.env.FRONT_END_URL
    ? { frontEndUrl: process.env.FRONT_END_URL }
    : {}),

  ...(process.env.API_HOST ? { apiHost: process.env.API_HOST } : {}),

  ...(process.env.HTTPS_PROXY ? { HTTPS_PROXY: process.env.HTTPS_PROXY } : {}),
};

export default config;
