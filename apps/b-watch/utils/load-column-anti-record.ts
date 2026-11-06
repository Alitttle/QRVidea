import { getAntiRecordIdentity, getColumnDetail } from '~/apis/column'
import {
  nicknameFromUserInfo,
  resolveAntiRecordPlayerOptions,
  type AntiRecordPlayerOptions,
  type ColumnAntiRecordView,
} from '~/utils/column-anti-record'

const columnCache = new Map<string, ColumnAntiRecordView | null>()

export async function loadColumnAntiRecordPlayerOptions(input: {
  rid: string
  vid?: string
  videoEnabled?: boolean
}): Promise<AntiRecordPlayerOptions> {
  let antiRecord = columnCache.get(input.rid)
  if (antiRecord === undefined) {
    try {
      const detail = await getColumnDetail(input.rid)
      antiRecord = detail.antiRecord ?? null
    } catch {
      antiRecord = null
    }
    columnCache.set(input.rid, antiRecord)
  }

  const loggedIn = typeof localStorage !== 'undefined' && !!localStorage.getItem('user_token')
  const nickname = nicknameFromUserInfo(
    typeof localStorage !== 'undefined' ? localStorage.getItem('user_info') : ''
  )
  const contentType = antiRecord?.contentType
  const needPrefetch =
    loggedIn &&
    ((antiRecord?.enabled === true &&
      (contentType === 'nickname' || contentType === 'nicknamePhone')) ||
      (antiRecord?.enabled !== true && input.videoEnabled === true && !!input.vid))

  let displayName = ''
  let phoneLast4 = ''
  if (needPrefetch) {
    try {
      const parts = await getAntiRecordIdentity(input.rid, input.vid)
      displayName = parts.displayName || ''
      phoneLast4 = parts.phoneLast4 || ''
    } catch {
      displayName = ''
    }
  }

  return resolveAntiRecordPlayerOptions({
    column: { antiRecord },
    videoEnabled: input.videoEnabled,
    rid: input.rid,
    loggedIn,
    displayName,
    phoneLast4,
    nickname,
  })
}
