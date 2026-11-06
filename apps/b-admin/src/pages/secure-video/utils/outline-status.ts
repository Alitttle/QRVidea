import type { VideoOutlineDetail } from '@/types/secure-video';
import { i18n } from '@/intl/i18n';

export type OutlineStatus = VideoOutlineDetail['status'];

export type OutlineStatusBanner = {
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
};

export function normalizeOutlineStatus(
  status: unknown
): OutlineStatus | undefined {
  if (typeof status !== 'string') {
    return undefined;
  }
  const value = status.trim().toLowerCase();
  if (
    value === 'disabled' ||
    value === 'pending' ||
    value === 'processing' ||
    value === 'waiting_srt' ||
    value === 'success' ||
    value === 'failed'
  ) {
    return value;
  }
  return undefined;
}

export function getOutlineStatusText(status: unknown): string {
  const value = normalizeOutlineStatus(status);
  if (value === undefined) {
    return i18n.t('video_outline.status_label.unknown');
  }
  switch (value) {
    case 'disabled':
      return i18n.t('video_outline.status_label.disabled');
    case 'pending':
      return i18n.t('video_outline.status_label.pending');
    case 'processing':
      return i18n.t('video_outline.status_label.processing');
    case 'waiting_srt':
      return i18n.t('video_outline.status_label.waiting_srt');
    case 'success':
      return i18n.t('video_outline.status_label.success');
    case 'failed':
      return i18n.t('video_outline.status_label.failed');
    default:
      return i18n.t('video_outline.status_label.unknown');
  }
}

/** 与 docs/start-video-outline-task.md 中 status 说明一致 */
export function getOutlineStatusBanner(
  status: unknown,
  lastError?: string | null
): OutlineStatusBanner | null {
  const normalizedStatus = normalizeOutlineStatus(status);
  if (normalizedStatus == null) {
    return null;
  }
  const err = lastError?.trim();
  switch (normalizedStatus) {
    case 'disabled':
      return {
        type: 'warning',
        title: i18n.t('video_outline.banner.disabled')
      };
    case 'pending':
      return {
        type: 'info',
        title: i18n.t('video_outline.banner.pending')
      };
    case 'processing':
      return {
        type: 'info',
        title: i18n.t('video_outline.banner.processing')
      };
    case 'waiting_srt':
      return {
        type: 'info',
        title: i18n.t('video_outline.banner.waiting_srt')
      };
    case 'success':
      return {
        type: 'success',
        title: i18n.t('video_outline.banner.success')
      };
    case 'failed':
      return {
        type: 'error',
        title: i18n.t('video_outline.banner.failed_title'),
        description: err || i18n.t('video_outline.banner.failed_desc')
      };
    default:
      return {
        type: 'info',
        title: i18n.t('video_outline.banner.fallback_title', {
          status: String(normalizedStatus)
        })
      };
  }
}

export function shouldPollOutlineStatus(status: unknown): boolean {
  const normalizedStatus = normalizeOutlineStatus(status);
  return (
    normalizedStatus === 'processing' || normalizedStatus === 'waiting_srt'
  );
}

/**
 * 视频状态 60/61 表示已审核并发布，仅此状态允许进入大纲编辑。
 */
export function isOutlineEditableVideoStatus(status: unknown): boolean {
  if (typeof status === 'number') {
    return status === 60 || status === 61;
  }
  if (typeof status === 'string') {
    const value = Number(status.trim());
    return value === 60 || value === 61;
  }
  return false;
}
