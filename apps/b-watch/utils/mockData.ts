// 假数据
import {
  checkColumnTokenExpired,
  GUEST_VIEWER_ID_STORAGE_KEY,
} from '../apis/auth'

export interface Column {
  id: string
  name: string
  cover: string
  description: string
  intro: string;
  updateInfo: string
  viewCount: number
  videoCount: number
  isSubscribed?: boolean
}

export interface Video {
  id: string
  rid: string
  title: string
  description: string
  thumbnail: string
  duration: string
  viewCount: number
  updateTime: string
  vid: string; // 保利威视频ID
  intro: string;
  totalLikeCount?: number;
  pdfMaterialId?: string;
  pdfUrl?: string;
  pdfTitle?: string;
  antiRecordEnabled?: boolean;
}

// 专栏假数据
export const mockColumns: Record<string, Column> = {}

// 视频列表假数据
export const mockVideos: Record<string, Video[]> = {
  '1': [],
  '2': [],
}

// 获取视频详情
export function getVideo(columnId: string, videoId: string): Video | null {
  const videos = mockVideos[columnId] || []
  return videos.find(v => v.id === videoId) || null
}

/**
 * 检查登录态（需传专栏 rid，走 column-token-expired）
 */
export async function checkLoginStatus(columnRid?: string): Promise<boolean> {
  if (import.meta.client) {
    const token = localStorage.getItem('user_token');
    if (!token || !columnRid) {
      return false
    }

    try {
      const guestViewerId = localStorage.getItem(GUEST_VIEWER_ID_STORAGE_KEY) || undefined;
      const isExpired = await checkColumnTokenExpired({
        rid: columnRid,
        token,
        guestViewerId,
      });
      return !isExpired
    } catch (error) {
      console.error('检查token过期状态失败:', error);
      return false
    }
  }
  return false
}

// 模拟登录
export function mockLogin() {
  if (import.meta.client) {
    localStorage.setItem('user_token', 'mock_token_' + Date.now())
  }
}

// 模拟登出
export function mockLogout() {
  if (import.meta.client) {
    localStorage.removeItem('user_token')
  }
}

