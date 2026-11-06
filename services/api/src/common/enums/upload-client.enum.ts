import { UploadType } from '../type';

/**
 * 上传登记的「端来源」（D13 / T10）。
 *
 * `upload_video_queue.uploadType` 是排查「这个视频从哪个端传的」的**唯一字段**，
 * 而它由调用方自报 → 小程序必须在 `POST /video/upload` 登记时显式声明自己的端，
 * 否则会被记成 PC 的 201，从此失真。
 *
 * ⚠️ uploadType 的**权威枚举在 vod-core**（`src/main/java/net/polyv/enumeration/UploadType.java`），
 * 本仓 `src/common/type.ts` 只是镜像。D13 明确**不新增值、不改 vod-core**：
 * 小程序复用现成的 **218 = UPLOAD_API_VOD_MINIAPP_SDK（`vod_miniapp_sdk_v1`）**，
 * PC 网页保持 **201 = UPLOAD_WEB_ALIYUN_CHUNK**。
 * 已知取舍：粒度上区分不了「酷播云小程序 PostObject」与「点播小程序上传 SDK」，
 * 但酷播云不使用后者，实际不冲突。
 */
export enum UploadClient {
  /** PC 管理后台网页上传（ali-oss 分片直传）→ uploadType 201 */
  WEB = 'web',
  /** 微信小程序（手机版 PostObject 单请求直传）→ uploadType 218 */
  APPLET = 'applet',
}

/** 端来源 → upload_video_queue.uploadType（D13） */
export const UPLOAD_TYPE_BY_CLIENT: Record<UploadClient, UploadType> = {
  [UploadClient.WEB]: UploadType.UPLOAD_WEB_ALIYUN_CHUNK,
  [UploadClient.APPLET]: UploadType.UPLOAD_API_VOD_MINIAPP_SDK,
};

/**
 * 解析登记用的 uploadType。
 * **不传 / 传 web 都按 PC 网页算**（201）→ PC 现有行为一字不变（D13 硬要求）。
 */
export function resolveUploadTypeByClient(
  uploadClient?: UploadClient | string | null,
): UploadType {
  const uploadType = UPLOAD_TYPE_BY_CLIENT[uploadClient as UploadClient];
  return uploadType === undefined
    ? UploadType.UPLOAD_WEB_ALIYUN_CHUNK
    : uploadType;
}
