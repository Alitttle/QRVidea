/**
 * 专栏相关的组合式函数
 */
import { computed, ref } from 'vue'
import { getColumnVideos as fetchColumnVideos } from '~/apis/column'
import type { Column, Video } from '~/utils/mockData'
import type { ColumnDetailData, ColumnLearningMaterialsData, LearningMaterialItem } from '~/apis/types'

/**
 * 获取专栏信息
 * @param id 专栏ID
 * @returns 专栏数据
 */
export async function getColumn(data: ColumnDetailData): Promise<Column | null> {
  try {
    // 将 API 返回的数据转换为 Column 类型
    return {
      id: String(data.columnId),
      name: data.columnName,
      cover: data.coverUrl,
      description: data.columnDesc,
      intro: data.columnIntro,
      updateInfo: '', // API 未返回此字段，可根据需要调整
      viewCount: 0, // API 未返回此字段，可根据需要调整
      videoCount: 0, // API 未返回此字段，可根据需要调整
    }
  } catch (error) {
    console.error('获取专栏详情失败:', error)
    return null
  }
}

/**
 * 获取专栏下的视频列表
 * @param columnId 专栏ID
 * @param page 页码，默认为 1
 * @param pageSize 每页数量，默认为 10
 * @returns 视频列表数据
 */
export async function getColumnVideos(
  rid: string,
  page: number = 1,
  pageSize: number = 10
): Promise<Video[]> {
  try {
    const data = await fetchColumnVideos(rid, page, pageSize)

    // 将 API 返回的数据转换为 Video 类型
    return data.list.map((item) => ({
      id: item.videoPoolId,
      rid,
      title: item.title || '',
      description: item.describ || '', // API 未返回描述字段
      thumbnail: item.coverImage || '',
      duration: item.durationFormatted,
      viewCount: item.viewCount || 0,
      updateTime: item.updateTime, // API 未返回发布日期字段
      vid: item.videoPoolId, // 使用 videoPoolId 作为 vid
      intro: item.intro || '',
      totalLikeCount: Number(item.totalLikeCount ?? 0) || 0,
      pdfMaterialId: item.pdfMaterialId,
      pdfUrl: item.pdfUrl,
      pdfTitle: item.pdfTitle,
      antiRecordEnabled: item.antiRecordEnabled === true,
    }))
  } catch (error) {
    console.error('获取视频列表失败:', error)
    // 失败时返回空数组，避免页面崩溃
    return []
  }
}

/**
 * 获取专栏下的视频列表（带分页信息）
 * @param columnId 专栏ID
 * @param page 页码，默认为 1
 * @param pageSize 每页数量，默认为 10
 * @returns 视频列表数据和分页信息
 */
export async function getColumnVideosWithPagination(
  rid: string,
  page: number = 1,
  pageSize: number = 10
): Promise<{ list: Video[], total: number, page: number, pageSize: number }> {
  try {
    const data = await fetchColumnVideos(rid, page, pageSize)

    // 将 API 返回的数据转换为 Video 类型
    const list = data.list.map((item) => ({
      id: item.videoPoolId,
      rid,
      title: item.title || '',
      description: item.describ || '',
      thumbnail: item.coverImage || '',
      duration: item.durationFormatted,
      viewCount: item.viewCount || 0,
      updateTime: item.updateTime,
      vid: item.videoPoolId,
      intro: item.intro || '',
      totalLikeCount: Number(item.totalLikeCount ?? 0) || 0,
      pdfMaterialId: item.pdfMaterialId,
      pdfUrl: item.pdfUrl,
      pdfTitle: item.pdfTitle,
      antiRecordEnabled: item.antiRecordEnabled === true,
    }))

    return {
      list,
      total: data.total,
      page: data.page,
      pageSize: data.pageSize,
    }
  } catch (error) {
    console.error('获取视频列表失败:', error)
    // 失败时返回空数据，避免页面崩溃
    return {
      list: [],
      total: 0,
      page: 1,
      pageSize: 10,
    }
  }
}

/**
 * 专栏学习资料。请求失败时回落空列表，不阻断专栏页和播放。
 */
export function useColumnLearningMaterials(
  loader: () => Promise<ColumnLearningMaterialsData | null | undefined>,
) {
  const learningMaterials = ref<LearningMaterialItem[]>([])
  const learningMaterialsEnabled = ref(true)
  const learningMaterialsLoading = ref(false)
  const hasLearningMaterials = computed(
    () => learningMaterials.value.length > 0,
  )

  const refreshLearningMaterials = async () => {
    learningMaterialsLoading.value = true
    try {
      const data = await loader()
      learningMaterials.value = data?.list ?? []
      learningMaterialsEnabled.value = data?.enabled !== false
    } catch (error) {
      console.error('获取学习资料失败:', error)
      learningMaterials.value = []
      learningMaterialsEnabled.value = true
    } finally {
      learningMaterialsLoading.value = false
    }
  }

  return {
    learningMaterials,
    learningMaterialsEnabled,
    enabled: learningMaterialsEnabled,
    hasLearningMaterials,
    learningMaterialsLoading,
    refreshLearningMaterials,
  }
}

