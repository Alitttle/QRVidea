import {
  AliOssBucketPrivilege,
  ALI_OSS_BUCKET_PRIVILEGE_ALL,
  hasAll,
  hasOnly,
} from './ali-oss-bucket-privilege';

export interface BucketProperties {
  readonly name: string;
  readonly configName: string;
  readonly privilege: number;
  readonly region?: string;
  readonly accessKeyId?: string;
  readonly accessKeySecret?: string;
}

export const BUCKETS = {
  LIVE_IMAGES: {
    name: 'liveimages',
    configName: 'liveimages',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_LIVE_HB: {
    name: 'polyvlive-hb',
    configName: 'polyvlive-hb',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VIDEOLIB_HB: {
    name: 'videolib-hb',
    configName: 'videolib-hb',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_LIVE: {
    name: 'polyvlive',
    configName: 'polyvlive',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VIDEO_LIB: {
    name: 'videolib',
    configName: 'videolib',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_UPLOAD: {
    name: 'polyvupload',
    configName: 'polyvupload',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_UPLOAD2: {
    name: 'polyvupload2',
    configName: 'polyvupload2',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_VOD: {
    name: 'polyv-vod',
    configName: 'polyv-vod',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_TMP: {
    name: 'polyvtmp',
    configName: 'polyvtmp',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_TEST: {
    name: 'polyvtest',
    configName: 'polyvtest',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_PPT: {
    name: 'polyvppt',
    configName: 'polyvppt',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_DOC: {
    name: 'polyv-doc',
    configName: 'polyv-doc',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_VIDEO_MPV: {
    name: 'vod-video-mpv',
    configName: 'vod-video-mpv',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_VIDEO_MSS: {
    name: 'vod-video-mss',
    configName: 'vod-video-mss',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_VIDEO_MTS: {
    name: 'vod-video-mts',
    configName: 'vod-video-mts',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_VIDEO_ZIP: {
    name: 'vod-video-zip',
    configName: 'vod-video-zip',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_VIDEO_SRC: {
    name: 'vod-video-src',
    configName: 'vod-video-src',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_IMG: {
    name: 'vod-img',
    configName: 'vod-img',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  SGU_VOD_VIDEO_SRC: {
    name: 'sgu-vod-video-src',
    configName: 'sgu-vod-video-src',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  SGU_VOD_VIDEO_MTS: {
    name: 'sgu-vod-video-mts',
    configName: 'sgu-vod-video-mts',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  SGU_VOD_VIDEO_MSS: {
    name: 'sgu-vod-video-mss',
    configName: 'sgu-vod-video-mss',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  SGU_VOD_VIDEO_MPV: {
    name: 'sgu-vod-video-mpv',
    configName: 'sgu-vod-video-mpv',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  SGU_VOD_IMG: {
    name: 'sgu-vod-img',
    configName: 'sgu-vod-img',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VIDEOS_233: {
    name: 'videos233',
    configName: 'videos233',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  EXT_YOULU_POLYV: {
    name: 'youlu-polyv',
    configName: 'youlu-polyv',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  EXT_YOULU_POLYV2: {
    name: 'youlu-polyv2',
    configName: 'youlu-polyv2',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_SINIU: {
    name: 'polyv-siniu',
    configName: 'polyv-siniu',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  AILAB_NLP: {
    name: 'ailab-nlp',
    configName: 'ailab-nlp',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_IMAGE_PRIVATE: {
    name: 'polyv-image-private',
    configName: 'polyv-image-private',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_VIOLATION: {
    name: 'polyv-violation',
    configName: 'polyv-violation',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_DOWNLOAD: {
    name: 'vod-download',
    configName: 'vod-download',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VOD_VIDEO_HLS: {
    name: 'vod-video-hls',
    configName: 'vod-video-hls',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VIDEOS_DAPENG2: {
    name: 'xibo-dapeng-video',
    configName: 'xibo-dapeng-video',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_UPLOAD_RO: {
    name: 'polyvupload',
    configName: 'polyvupload-ro',
    privilege: AliOssBucketPrivilege.READ,
  },
  POLYV_UPLOAD2_RO: {
    name: 'polyvupload2',
    configName: 'polyvupload2-ro',
    privilege: AliOssBucketPrivilege.READ,
  },
  POLYV_BACKUP_STATIC: {
    name: 'polyv-backup-static',
    configName: 'polyv-backup-static',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  POLYV_BACKUP_STATIC_TEST: {
    name: 'polyv-backup-static-test',
    configName: 'polyv-backup-static-test',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  VIDEOS_DAPENG: {
    name: 'dapeng-raw-video',
    configName: 'dapeng-raw-video',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
  },
  /** 素材桶，get-meterial-credential 上传的预览等文件 */
  CUPLAYER_MATERIAL: {
    name: 'cuplayer-material',
    configName: 'cuplayer-material',
    privilege: ALI_OSS_BUCKET_PRIVILEGE_ALL,
    region: 'oss-cn-shenzhen',
  },
} as const;

// Convert the object to an array for easier iteration
const bucketList = Object.values(BUCKETS);

/**
 * Finds and returns the bucket with full privileges that matches the given name.
 * @param bucketName The name of the bucket to find.
 * @returns The bucket properties object or `undefined` if not found.
 */
function getInstance(bucketName: string): BucketProperties | undefined {
  return bucketList.find(
    (bucket) => bucket.name === bucketName && hasAll(bucket.privilege),
  );
}

/**
 * Finds and returns the bucket that matches the given name and has only the specified privilege.
 * @param bucketName The name of the bucket to find.
 * @param privilege The single privilege the bucket must have.
 * @returns The bucket properties object or `undefined` if not found.
 */
function getInstanceOnly(
  bucketName: string,
  privilege: AliOssBucketPrivilege,
): BucketProperties | undefined {
  return bucketList.find(
    (bucket) =>
      bucket.name === bucketName && hasOnly(bucket.privilege, privilege),
  );
}

// Export the bucket definitions and the helper functions
export const AliOssBucket = {
  ...BUCKETS,
  getInstance,
  getInstanceOnly,
};
