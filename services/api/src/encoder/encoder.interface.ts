export interface EncoderBw {
  width: number;
  height: number;
  bitrate: number;
  fps: number;
  maxrate: number;
  bufsize: number;
  level: number;
  crf: number;
  br: number;
}

export interface EncoderConfig {
  enabled: boolean;
  image: string;
  namespace: string;
  kubeConfigPath?: string;
  bwDefault: EncoderBw[];
  vedioBitRateLimit: { min: number; max: number };
  audioBitRateLimit: { min: number; max: number };
  /** 私有化编码并发上限（默认 1），云端直发路径不使用 */
  maxConcurrentEncodes?: number;
  /** 私有化单 Job CPU，如 4000m / 2000m */
  jobCpu?: string;
  /** 私有化单 Job Memory，如 8192Mi / 4096Mi */
  jobMemory?: string;
}
