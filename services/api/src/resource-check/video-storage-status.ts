import { VideoPoolStatus } from '../common/type';

/** 回收站 / 管理员删除的视频不再占用套餐空间 */
export const STORAGE_EXCLUDED_VIDEO_STATUSES: VideoPoolStatus[] = [
  VideoPoolStatus.USER_DELETED,
  VideoPoolStatus.ADMIN_DELETED,
];

export function isVideoCountedTowardStorage(status?: number | null): boolean {
  if (status == null) {
    return true;
  }
  return !STORAGE_EXCLUDED_VIDEO_STATUSES.includes(status as VideoPoolStatus);
}
