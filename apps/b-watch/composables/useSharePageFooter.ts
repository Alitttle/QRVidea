import type { ColumnDetailData } from '~/apis/types'
import type { SharePageFooterView } from '~/utils/sharePageFooter'
import { DEFAULT_SHARE_PAGE_FOOTER, resolveColumnRidFromRoute } from '~/utils/sharePageFooter'

export function useSharePageFooter() {
  const footer = useState<SharePageFooterView>(
    'share-page-footer',
    () => ({ ...DEFAULT_SHARE_PAGE_FOOTER })
  )
  const footerReady = useState('share-page-footer-ready', () => false)

  const applySharePageFooter = (next?: SharePageFooterView | null) => {
    if (!next) {
      footer.value = { ...DEFAULT_SHARE_PAGE_FOOTER }
      footerReady.value = true
      return
    }
    footer.value = {
      visible: next.visible,
      content: next.content,
      url: next.url,
    }
    footerReady.value = true
  }

  const footerVisible = computed(() => footerReady.value && footer.value.visible)

  return {
    footer,
    footerVisible,
    footerReady,
    applySharePageFooter,
  }
}

function resolveColumnOwnerUserId(columnDetail: ColumnDetailData | null | undefined): string {
  return columnDetail?.classify?.user?.userId?.trim() || ''
}

/**
 * 在 app.vue 中 await 调用：SSR 渲染前拉齐页脚。
 * 专栏路由先取专栏详情中的 owner userId，再单独请求 GET /video/share-page-footer/:userId。
 */
export async function syncSharePageFooterFromRoute() {
  const route = useRoute()
  const { applySharePageFooter, footerReady } = useSharePageFooter()

  const columnRid = computed(() =>
    resolveColumnRidFromRoute(route.path, route.params as Record<string, unknown>)
  )

  // 两个 useAsyncData 必须在同一 setup 阶段同步注册，不能 await 后再调用 composable。
  const columnDetailAsync = useColumnDetailAsync(columnRid)

  const ownerUserId = computed(() => {
    if (!columnRid.value) {
      return ''
    }
    return resolveColumnOwnerUserId(columnDetailAsync.data.value as ColumnDetailData | null)
  })

  const sharePageFooterAsync = useSharePageFooterAsync(ownerUserId)

  watch(
    columnRid,
    (rid) => {
      if (!rid) {
        applySharePageFooter(null)
        return
      }
      footerReady.value = false
    },
    { immediate: true }
  )

  watch(sharePageFooterAsync.data, (footer) => {
    if (!columnRid.value || !footer) {
      return
    }
    applySharePageFooter(footer as SharePageFooterView)
  })

  if (!columnRid.value) {
    return
  }

  footerReady.value = false
  await columnDetailAsync

  const userId = resolveColumnOwnerUserId(columnDetailAsync.data.value)
  if (!userId) {
    applySharePageFooter(null)
    return
  }

  await sharePageFooterAsync.refresh()
  if (sharePageFooterAsync.data.value) {
    applySharePageFooter(sharePageFooterAsync.data.value as SharePageFooterView)
  }
}
