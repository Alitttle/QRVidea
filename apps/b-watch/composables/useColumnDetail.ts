import { getColumnDetail } from '~/apis/column'
import type { ColumnDetailData } from '~/apis/types'
import { resolveColumnApiBaseUrl } from '~/utils/resolveColumnApiBaseUrl'

/** 专栏详情 useAsyncData，供专栏页与 app 页脚同步共用同一 key/handler */
export function useColumnDetailAsync(rid: MaybeRef<string | null | undefined>) {
  const normalizedRid = computed(() => {
    const value = unref(rid)
    return typeof value === 'string' && value.trim() ? value.trim() : ''
  })

  return useAsyncData<ColumnDetailData | null>(
    `column-detail-${unref(normalizedRid) || 'none'}`,
    () => {
      if (!normalizedRid.value) {
        return Promise.resolve(null)
      }
      const apiBaseUrl = resolveColumnApiBaseUrl()
      return getColumnDetail(normalizedRid.value, apiBaseUrl)
    },
    { watch: [normalizedRid] }
  )
}
