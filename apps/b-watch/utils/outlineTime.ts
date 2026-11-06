/**
 * 展示用：去掉毫秒/小数秒。
 * 接口可能返回 SRT 样式 `00:00:04,090`（逗号）或 `00:01:02.345`（点号）。
 */
export function formatOutlineTimeDisplay(time: string): string {
  const t = (time ?? '').trim()
  if (!t) return ''
  return t.replace(/[.,]\d+$/, '')
}

/**
 * 将大纲接口中的时间字符串转为秒数（支持 HH:MM:SS、MM:SS、纯秒数；小数秒会截断）。
 */
export function parseOutlineTimeToSeconds(time: string): number {
  const t = formatOutlineTimeDisplay(time)
  if (!t) return 0
  const parts = t.split(':').map((p) => Number.parseInt(p, 10))
  if (parts.some((n) => Number.isNaN(n))) return 0
  if (parts.length >= 3) {
    const h = parts[0] ?? 0
    const m = parts[1] ?? 0
    const s = parts[2] ?? 0
    return h * 3600 + m * 60 + s
  }
  if (parts.length === 2) {
    const m = parts[0] ?? 0
    const s = parts[1] ?? 0
    return m * 60 + s
  }
  return parts[0] ?? 0
}
