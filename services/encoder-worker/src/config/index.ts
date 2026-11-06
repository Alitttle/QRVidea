import { ENV, PLATFORM } from '../constants';
import developmentEnv from './development';
import productionEnv from './production';
import preReleaseEnv from './preRelease';
import cuplayerDevelopmentEnv from './cuplayer-development';
import cuplayerProductionEnv from './cuplayer-production';
import cuplayerPreReleaseEnv from './cuplayer-preRelease';
import type { CONFIG } from './interface';

/** Private compose sets CALLBACK_BASE_URL=http://api:3000 */
export function applyCallbackBaseUrl(
  base: CONFIG,
  callbackBaseUrl?: string,
): CONFIG {
  const raw = (callbackBaseUrl || '').trim().replace(/\/+$/, '');
  if (!raw) {
    return base;
  }
  return {
    ...base,
    callbackUrl: `${raw}/vod/encoder/encode-video-callback`,
    progressUrl: `${raw}/vod/encoder/encode-progress`,
    failUrl: `${raw}/vod/encoder/encode-fail`,
    spriteDoneUrl: `${raw}/vod/encoder/sprite-done`,
  };
}

let config: CONFIG = developmentEnv;
if (PLATFORM === 'cuplayer') {
  if (ENV === 'production') {
    config = cuplayerProductionEnv;
  } else if (ENV === 'preRelease') {
    config = cuplayerPreReleaseEnv;
  } else {
    config = cuplayerDevelopmentEnv;
  }
} else if (ENV === 'production') {
  config = productionEnv;
} else if (ENV === 'preRelease') {
  config = preReleaseEnv;
}

config = applyCallbackBaseUrl(config, process.env.CALLBACK_BASE_URL);

export default config;
