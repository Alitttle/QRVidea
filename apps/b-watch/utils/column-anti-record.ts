/**
 * 专栏防录屏播放器参数。对齐 cuplayer-watch/utils/columnAntiRecord.ts：
 * 专栏开启时带 rid，让 /video/marquee/validate 选专栏配置；否则回落单视频 ext。
 */

export interface ColumnAntiRecordView {
  enabled: boolean
  contentType: 'fixed' | 'nickname' | 'nicknamePhone' | null
}

export function buildColumnAntiRecordParams(payload: {
  rid: string
  id: string
  p?: string
}): { verificationcode: string; code: string } {
  const body: { v: number; rid: string; id: string; p?: string } = {
    v: 1,
    rid: payload.rid || '',
    id: payload.id || '',
  }
  const last4 = String(payload.p || '')
  if (last4) {
    body.p = last4
  }
  const encoded = encodeURIComponent(JSON.stringify(body))
  return { verificationcode: encoded, code: encoded }
}

export interface AntiRecordPlayerOptions {
  verificationcode?: string
  code?: string
  webPageFullScreen?: true
  fullScreenOrientation?: 'portrait'
}

export function resolveAntiRecordPlayerOptions(input: {
  column?: { antiRecord?: ColumnAntiRecordView | null } | null
  videoEnabled?: boolean
  rid: string
  loggedIn: boolean
  displayName?: string
  phoneLast4?: string
  nickname?: string
}): AntiRecordPlayerOptions {
  const columnEnabled = input.column?.antiRecord?.enabled === true
  const effective = columnEnabled || input.videoEnabled === true
  const fullscreen: AntiRecordPlayerOptions = effective
    ? { webPageFullScreen: true, fullScreenOrientation: 'portrait' }
    : {}
  const loggedIn = input.loggedIn === true
  const nickname = loggedIn ? String(input.nickname || '') : ''
  const displayName = loggedIn
    ? String(input.displayName || '') || nickname
    : ''
  const phoneLast4 = loggedIn ? String(input.phoneLast4 || '') : ''
  const contentType = input.column?.antiRecord?.contentType

  if (!columnEnabled) {
    if (!displayName) {
      return fullscreen
    }
    return {
      ...fullscreen,
      ...buildColumnAntiRecordParams({ rid: '', id: displayName, p: phoneLast4 }),
    }
  }

  const id =
    contentType === 'nickname' || contentType === 'nicknamePhone'
      ? displayName
      : ''
  if (!loggedIn && !id && contentType !== 'fixed') {
    return fullscreen
  }
  return {
    ...fullscreen,
    ...buildColumnAntiRecordParams({ rid: input.rid, id, p: phoneLast4 }),
  }
}

export function nicknameFromUserInfo(raw: string | null | undefined): string {
  if (!raw) {
    return ''
  }
  try {
    const info = JSON.parse(raw) as { nickname?: string }
    return info.nickname || ''
  } catch {
    return ''
  }
}
