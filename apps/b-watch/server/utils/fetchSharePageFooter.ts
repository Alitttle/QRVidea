import type { SharePageFooterView } from '../../utils/sharePageFooter'
import { DEFAULT_SHARE_PAGE_FOOTER } from '../../utils/sharePageFooter'

interface SharePageFooterApiResponse {
  statusCode?: number
  data?: SharePageFooterView
}

export async function fetchSharePageFooterForUser(
  apiBaseUrl: string,
  userId: string
): Promise<SharePageFooterView> {
  const normalizedUserId = (userId || '').trim()
  if (!apiBaseUrl || !normalizedUserId) {
    return { ...DEFAULT_SHARE_PAGE_FOOTER }
  }

  const endpoint = `${apiBaseUrl.replace(/\/$/, '')}/video/share-page-footer/${encodeURIComponent(normalizedUserId)}`
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })
    const body = (await response.json().catch(() => null)) as SharePageFooterApiResponse | null
    if (!response.ok || !body || body.statusCode !== 200 || !body.data) {
      return { ...DEFAULT_SHARE_PAGE_FOOTER }
    }
    return {
      visible: body.data.visible,
      content: body.data.content,
      url: body.data.url,
    }
  } catch {
    return { ...DEFAULT_SHARE_PAGE_FOOTER }
  }
}
