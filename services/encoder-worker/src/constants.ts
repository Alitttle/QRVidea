import path from 'path';
import { parseJson } from './common';

let {
  sourceUrl,
  codecName,
  sourceName,
  vedioBitrate,
  audioBitrate,
  width,
  height,
  id,
  toEncode,
  accountId,
  token,
  NODE_ENV,
  failCount,
  startProgress,
  duration,
  generateSprite,
  onlyGenerateSprite,
  jobName,
  index,
  isMergeVideo,
  mp4Urls,
  musicUrl,
  musicVolume,
  folderId,
  userId,
  projectId,
  quality,
  isRecord,
  platform,
} = process.env;

if (!sourceUrl) {
  sourceUrl = path.resolve(__dirname, './source/test.mp4');
}

// isMergeVideo = 'Y'
// mp4Urls = JSON.stringify([
//   "https://video-source.kingswayvideo.com/tovideo/kingsway-tovideo-project_ba0a1800-2f9d-11f0-9c0c-9999c5a556d8/20250516112502-merged_scene_bf9465f1-2f9d-11f0-b312-67f3f4615834.mp4", 
//   "https://video-source.kingswayvideo.com/tovideo/kingsway-tovideo-project_ba0a1800-2f9d-11f0-9c0c-9999c5a556d8/20250516112523-merged_scene_bf8e9991-2f9d-11f0-b312-67f3f4615834.mp4"
// ])
// width = '1080'
// height = '1920'
// musicUrl = ''

const date = new Date();
export const LOG_DIR = path.resolve(__dirname, '../logs');
export const SOURCE_URL = sourceUrl;
export const CODEC_NAME = codecName || 'libx264';
export const SOURCE_NAME = sourceName || 'test';
export const VEDIO_BITRATE = parseInt(String(vedioBitrate)) || 1000;
export const AUDIO_BITRATE = parseInt(String(audioBitrate)) || 128;
export const WIDTH = parseInt(String(width)) || 1280;
export const HEIGHT = parseInt(String(height)) || 720;
export const INDEX = parseInt(String(index)) || 0;
export const ID = id || 'test';
export const TO_ENCODE = toEncode === 'Y';
export const ACCOUNT_ID = accountId || 'test';
export const TOKEN = token;
export const ENV = NODE_ENV || 'development';
export const FAIL_COUNT = parseInt(String(failCount)) || 0;
export const START_PROGRESS = parseInt(String(startProgress)) || 0;
export const DURATION = parseInt(String(duration)) || 100;
export const GENERATE_SPRITE = generateSprite === 'Y';
export const ONLY_GENERATE_SPRITE = onlyGenerateSprite === 'Y';
export const JOB_NAME = jobName || 'test';
export const IS_MERGE_VIDEO = isMergeVideo === 'Y';
export const MP4_URLS = mp4Urls ? parseJson(mp4Urls) as string[] : [];
export const MUSIC_URL = musicUrl || '';
export const MUSIC_VOLUME = musicVolume || 1;
export const FOLDER_ID = Number(folderId)
export const USER_ID = userId as string;
export const PROJECT_ID = projectId as string | undefined;
/**
 * Log file basename must stay short. Presigned RustFS URLs (query string) used to
 * become the prefix and crash Winston with ENAMETOOLONG → child exit 1 before encode.
 */
export function resolveLoggerFilePrefix(options: {
  projectId?: string;
  id?: string;
  jobName?: string;
  now?: Date;
}): string {
  const d = options.now || new Date();
  if (options.projectId) {
    return `global-vod-encoder-merge-${options.projectId}_${d
      .toISOString()
      .replace('T', '-')
      .split('.')[0]}`;
  }
  const raw = String(options.jobName || options.id || 'encode');
  const safe = raw
    .replace(/\?.*$/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 120);
  return safe || 'encode';
}

export const LOGGER_FILE_PREFIX = resolveLoggerFilePrefix({
  projectId: PROJECT_ID,
  id: ID,
  jobName: JOB_NAME,
  now: date,
});
export const QUALITY = quality;
export const IS_RECORD = isRecord === 'Y';
export const PLATFORM = platform || 'kingsway';
