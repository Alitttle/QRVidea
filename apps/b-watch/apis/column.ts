/**
 * 专栏相关 API 接口
 */
import { apiFetch } from './index'
import type { ApiResponse } from './index'
import type { ColumnDetailData, ColumnLearningMaterialsData, ColumnSubscriptionStatusData, VideoListData, ViewerFormStatusData, SubmitFormResponseData } from './types'
import { isViewerBlockedHttpError } from '~/utils/viewer-blocked-error'

/**
 * 获取专栏详情
 * @param id 专栏ID
 * @returns 专栏详情数据
 */
export const getColumnDetail = async (
  rid: string,
  apiBaseUrl?: string
): Promise<ColumnDetailData> => {
  if (apiBaseUrl) {
    const baseUrl = apiBaseUrl.replace(/\/$/, '')
    const response = (await $fetch(`${baseUrl}/video-column/${rid}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })) as ApiResponse<ColumnDetailData>
    if (response.statusCode !== 200 || !response.data) {
      throw new Error(response.message || '获取专栏详情失败')
    }
    return response.data
  }

  const response = await apiFetch<ApiResponse<ColumnDetailData>>(`/video-column/${rid}`, {
    method: 'GET',
  })

  // 检查响应状态
  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '获取专栏详情失败')
  }

  return response.data
}

/**
 * 获取专栏订阅状态
 * @param id 专栏ID
 * @returns 订阅状态数据
 */
export const getColumnSubscriptionStatus = async (rid: string): Promise<ColumnSubscriptionStatusData> => {
  try {
    const response = await apiFetch<ApiResponse<ColumnSubscriptionStatusData>>(`/video-column/${rid}/is-subscribed`, {
      method: 'GET',
    });

    // 检查响应状态
    if (response.statusCode !== 200 || !response.data) {
      throw new Error(response.message || '获取订阅状态失败')
    }

    return response.data
  } catch (error: any) {
    // 检查是否为403错误
    if (error?.statusCode === 403 || error?.status === 403) {
      // 跳转到被禁止访问页面
      if (import.meta.client) {
        await navigateTo('/forbidden')
      }
      throw new Error('访问被禁止')
    }
    // 重新抛出其他错误
    throw error
  }
}

/**
 * 订阅专栏
 * @param id 专栏ID
 * @param password 密码（当 accessType 为 password 时必传）
 * @returns 订阅结果
 */
export const subscribeColumn = async (options: { rid: string, password?: string, phone?: string }) => {
  const { rid, password, phone } = options
  const requestOptions: Parameters<typeof apiFetch>[1] = {
    method: 'POST',
  }

  // 构建请求 body，支持同时传递 password 和 phone
  const body: { password?: string; phone?: string } = {}
  if (password) {
    body.password = password
  }
  if (phone) {
    body.phone = phone
  }

  if (Object.keys(body).length > 0) {
    requestOptions.body = body
  }

  try {
    return await apiFetch<ApiResponse<Record<string, any>>>(`/video-column/${rid}/subscribe`, requestOptions)
  } catch (error: any) {
    if (isViewerBlockedHttpError(error)) {
      if (import.meta.client) {
        await navigateTo('/forbidden')
      }
    }
    throw error
  }
}

/**
 * 获取专栏视频列表
 * @param id 专栏ID
 * @param page 页码，默认为 1
 * @param pageSize 每页数量，默认为 10
 * @returns 视频列表数据
 */
export const getColumnVideos = async (
  rid: string,
  page: number = 1,
  pageSize: number = 10
): Promise<VideoListData> => {
  const response = await apiFetch<ApiResponse<VideoListData>>(`/video-column/${rid}/videos`, {
    method: 'GET',
    query: {
      page,
      pageSize,
    },
  })

  // 检查响应状态
  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '获取视频列表失败')
  }

  return response.data
}

/**
 * 记录视频观看
 * @param id 专栏ID
 * @param videoId 视频ID
 * @returns 记录结果
 */
export const recordVideoView = async (rid: string, videoId: string): Promise<void> => {
  try {
    // 获取 token（根据 API 文档，token 需要作为 query 参数传递）
    let token: string | null = null
    if (import.meta.client) {
      token = localStorage.getItem('user_token')
    }

    const queryParams: Record<string, string> = {}
    if (token) {
      queryParams.token = token
    }

    const response = await apiFetch<ApiResponse<Record<string, any>>>(`/video-column/${rid}/video/${videoId}/record-view`, {
      method: 'GET',
      query: queryParams,
    }, false)

    // 检查响应状态
    if (response.statusCode !== 200) {
      throw new Error(response.message || '记录视频观看失败')
    }
  } catch (error) {
    console.error('记录视频观看失败:', error)
  }
}

/**
 * 获取观众信息登记状态
 * @param rid 专栏RID
 * @returns 信息登记状态数据
 */
export const getViewerFormStatus = async (rid: string): Promise<ViewerFormStatusData> => {
  try {
    const response = await apiFetch<ApiResponse<ViewerFormStatusData>>(`/video-column/${rid}/form-status`, {
      method: 'GET',
    })

    if (response.statusCode !== 200 || !response.data) {
      throw new Error(response.message || '获取信息登记状态失败')
    }

    return response.data
  } catch (error: any) {
    if (isViewerBlockedHttpError(error)) {
      if (import.meta.client) {
        await navigateTo('/forbidden')
      }
    }
    throw error
  }
}

/**
 * 观众提交信息登记
 * @param rid 专栏RID
 * @param formData 表单数据，key 与模板 fieldKey 对应
 * @returns 提交结果
 */
export const submitViewerForm = async (rid: string, formData: Record<string, any>): Promise<SubmitFormResponseData> => {
  const response = await apiFetch<ApiResponse<SubmitFormResponseData>>(`/video-column/${rid}/submit-form`, {
    method: 'POST',
    body: { formData },
  })

  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '提交信息登记失败')
  }

  return response.data
}

/**
 * 预取防录屏身份。失败由播放页降级为登录昵称，不阻断播放。
 */
export const getAntiRecordIdentity = async (
  rid: string,
  vid?: string,
): Promise<{ displayName: string; phoneLast4: string }> => {
  const q = vid ? `?vid=${encodeURIComponent(vid)}` : ''
  const response = await apiFetch<
    ApiResponse<{ displayName: string; phoneLast4: string }>
  >(`/video-column/${rid}/anti-record-identity${q}`, {
    method: 'GET',
  })
  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '获取防录屏身份失败')
  }
  return response.data
}

/**
 * 专栏学习资料。带 vid 时服务端把视频级 PDF 放在专栏资料前面；不带 vid 只返回专栏级资料。
 */
export const getColumnLearningMaterials = async (
  rid: string,
  vid?: string,
): Promise<ColumnLearningMaterialsData> => {
  const query = vid ? `?vid=${encodeURIComponent(vid)}` : ''
  const response = await apiFetch<ApiResponse<ColumnLearningMaterialsData>>(
    `/video-column/${rid}/learning-materials${query}`,
    { method: 'GET' },
  )
  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '获取学习资料失败')
  }
  return response.data
}

