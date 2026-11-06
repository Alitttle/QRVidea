import type { ApiResponse } from './index'
import type { SharePageFooterView } from './types'

/** 访客端：按用户 ID 获取分享页页脚配置 */
export async function getSharePageFooter(
  userId: string,
  apiBaseUrl?: string
): Promise<SharePageFooterView> {
  const normalizedUserId = userId.trim()
  if (!normalizedUserId) {
    throw new Error('userId 不能为空')
  }

  const baseUrl = (apiBaseUrl || '').replace(/\/$/, '')
  if (!baseUrl) {
    throw new Error('apiBaseUrl 不能为空')
  }

  const response = (await $fetch(
    `${baseUrl}/video/share-page-footer/${encodeURIComponent(normalizedUserId)}`,
    {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    },
  )) as ApiResponse<SharePageFooterView>

  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '获取页脚配置失败')
  }

  return response.data
}
