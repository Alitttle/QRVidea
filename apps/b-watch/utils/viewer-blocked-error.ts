/** 与后端 VIEWER_BLOCKED_MESSAGE 一致 */
export const VIEWER_BLOCKED_API_MESSAGE = '您已被拉黑，无法访问'

export function isViewerBlockedHttpError(error: unknown): boolean {
  const err = error as {
    statusCode?: number
    status?: number
    data?: { message?: string }
    message?: string
  }
  const status = err?.statusCode ?? err?.status
  if (status !== 403) {
    return false
  }
  const message = err?.data?.message || err?.message || ''
  return message.includes('拉黑') || message.includes(VIEWER_BLOCKED_API_MESSAGE)
}
