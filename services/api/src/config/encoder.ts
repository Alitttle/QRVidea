import { EncoderConfig } from '../encoder/encoder.interface';

const defaultBw = [
  {
    width: 640,
    height: 360,
    bitrate: 400,
    fps: 30,
    maxrate: 2000,
    bufsize: 2000,
    level: 1,
    crf: 28,
    br: 1,
  },
  {
    width: 1280,
    height: 720,
    bitrate: 1000,
    fps: 30,
    maxrate: 3000,
    bufsize: 3000,
    level: 2,
    crf: 25,
    br: 2,
  },
  {
    width: 1920,
    height: 1080,
    bitrate: 2000,
    fps: 30,
    maxrate: 6000,
    bufsize: 6000,
    level: 3,
    crf: 22,
    br: 3,
  },
];

const parsePositiveInt = (
  raw: string | undefined,
  fallback: number,
): number => {
  const n = Number.parseInt(raw || '', 10);
  return Number.isFinite(n) && n >= 1 ? n : fallback;
};

export const encoderDevelopment: EncoderConfig = {
  enabled: process.env.ENCODER_ENABLED !== 'false',
  image:
    process.env.VOD_ENCODER_IMAGE ||
    'uswccr.ccs.tencentyun.com/kingsway-live/vod-encoder:mexico-0.0.4',
  namespace: process.env.ENCODER_K8S_NAMESPACE || 'kingsway-job',
  kubeConfigPath: process.env.KUBECONFIG,
  bwDefault: defaultBw,
  vedioBitRateLimit: { min: 200, max: 2000 },
  audioBitRateLimit: { min: 48, max: 120 },
  maxConcurrentEncodes: parsePositiveInt(
    process.env.VOD_MAX_CONCURRENT_ENCODES,
    1,
  ),
  jobCpu: process.env.VOD_ENCODER_CPU || '4000m',
  jobMemory: process.env.VOD_ENCODER_MEMORY || '8192Mi',
};

export const encoderLocal: EncoderConfig = {
  ...encoderDevelopment,
  enabled: false,
};

export const encoderProduction: EncoderConfig = {
  ...encoderDevelopment,
  enabled: true,
};
