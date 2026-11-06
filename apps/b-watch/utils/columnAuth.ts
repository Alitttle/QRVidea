import { checkLoginStatus } from '~/utils/mockData'
import { createWebGuestSession } from '~/apis/auth'

/**
 * Web 专栏自动建游客；失败时由调用方提示用户。
 */
export async function ensureViewerSessionForColumn(rid: string): Promise<boolean> {
  if (await checkLoginStatus(rid)) {
    return true
  }
  try {
    await createWebGuestSession(rid)
    return await checkLoginStatus(rid)
  } catch (e) {
    console.error('ensureViewerSessionForColumn', e)
    return false
  }
}
