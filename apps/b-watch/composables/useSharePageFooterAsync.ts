import { getSharePageFooter } from '~/apis/sharePageFooter'
import type { SharePageFooterView } from '~/apis/types'
import { resolveColumnApiBaseUrl } from '~/utils/resolveColumnApiBaseUrl'

/** 分享页页脚 useAsyncData，按专栏 owner userId 请求 GET /video/share-page-footer/:userId */
export function useSharePageFooterAsync(userId: MaybeRef<string | null | undefined>) {
  const apiBaseUrl = resolveColumnApiBaseUrl()

  const normalizedUserId = computed(() => {
    const value = unref(userId)
    return typeof value === 'string' && value.trim() ? value.trim() : ''
  })

  return useAsyncData<SharePageFooterView | null>(
    `share-page-footer-${unref(normalizedUserId) || 'none'}`,
    () => {
      if (!normalizedUserId.value) {
        return Promise.resolve(null)
      }
      return getSharePageFooter(normalizedUserId.value, apiBaseUrl)
    },
    { watch: [normalizedUserId] }
  )
}
