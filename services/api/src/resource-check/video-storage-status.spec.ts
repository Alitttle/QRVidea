import {
  isVideoCountedTowardStorage,
  STORAGE_EXCLUDED_VIDEO_STATUSES,
} from './video-storage-status';
import { VideoPoolStatus } from '../common/type';

describe('video-storage-status', () => {
  it('excludes recycle and admin-deleted videos from storage', () => {
    expect(STORAGE_EXCLUDED_VIDEO_STATUSES).toEqual([
      VideoPoolStatus.USER_DELETED,
      VideoPoolStatus.ADMIN_DELETED,
    ]);
    expect(isVideoCountedTowardStorage(VideoPoolStatus.USER_DELETED)).toBe(
      false,
    );
    expect(isVideoCountedTowardStorage(VideoPoolStatus.ADMIN_DELETED)).toBe(
      false,
    );
  });

  it('counts processing and success videos toward storage', () => {
    expect(isVideoCountedTowardStorage(VideoPoolStatus.SUCCESS)).toBe(true);
    expect(isVideoCountedTowardStorage(VideoPoolStatus.PROCESSING)).toBe(true);
    expect(isVideoCountedTowardStorage(VideoPoolStatus.WAITING)).toBe(true);
    expect(isVideoCountedTowardStorage(null)).toBe(true);
  });
});
