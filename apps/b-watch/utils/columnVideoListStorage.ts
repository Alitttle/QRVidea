import type { Video } from '~/utils/mockData'

/** 专栏列表页传给播放页的 videoList 初始数据 */
export interface ColumnVideoListPayload {
  list: Video[]
  total: number
  page: number
  pageSize: number
}

const STORAGE_KEY_PREFIX = 'column_'
const STORAGE_KEY_SUFFIX = '_video_list'

/**
 * 获取专栏视频列表在 sessionStorage 中的 key（列表页写入，播放页读取）
 */
export function getColumnVideoListStorageKey(columnId: string): string {
  return `${STORAGE_KEY_PREFIX}${columnId}${STORAGE_KEY_SUFFIX}`
}
