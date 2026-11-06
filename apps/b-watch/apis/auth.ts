/**
 * 认证相关 API 接口
 */
import { apiFetch } from './index'
import type { ApiResponse } from './index'
import type { Viewer } from './types'

// Token过期检查响应类型
export interface TokenExpiredResponseData {
  expired: boolean
}

export type TokenExpiredResponse = ApiResponse<TokenExpiredResponseData>

/** column-token-expired：可返回续签 token（对齐流程图） */
export interface ColumnTokenExpiredResponseData {
  expired: boolean
  newToken?: string
}

export type ColumnTokenExpiredApiResponse = ApiResponse<ColumnTokenExpiredResponseData>

/** localStorage：Web 游客观众 ID（与 column-token-expired 可选参数一致） */
export const GUEST_VIEWER_ID_STORAGE_KEY = 'guest_viewer_id'

/**
 * 检查token是否过期
 * @param token 要检查的token
 * @returns token过期状态
 */
export const checkTokenExpired = async (token: string): Promise<boolean> => {
  const response = await apiFetch<TokenExpiredResponse>('/auth/web/token-expired', {
    method: 'GET',
    query: {
      token,
    },
  }, false)

  // 检查响应状态
  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '检查token过期状态失败')
  }

  return response.data.expired
}

export interface CheckColumnTokenExpiredParams {
  rid: string
  token: string
  guestViewerId?: string
}

/**
 * 带专栏 rid 的 token 过期检查（观看端主路径）
 */
export const checkColumnTokenExpired = async (
  params: CheckColumnTokenExpiredParams,
): Promise<boolean> => {
  const query: Record<string, string> = {
    rid: params.rid,
    token: params.token,
  }
  if (params.guestViewerId) {
    query.guestViewerId = params.guestViewerId
  }
  const response = await apiFetch<ColumnTokenExpiredApiResponse>(
    '/auth/web/column-token-expired',
    {
      method: 'GET',
      query,
    },
    false,
  )

  if (
    response.statusCode === 404
    && response.data
    && typeof response.data.expired === 'boolean'
  ) {
    return response.data.expired
  }

  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '检查token过期状态失败')
  }

  if (import.meta.client && response.data.newToken) {
    localStorage.setItem('user_token', response.data.newToken)
  }

  return response.data.expired
}

export interface WebGuestSessionData {
  viewer: Viewer
  token: string
}

/**
 * Web 专栏创建游客并写入 localStorage（token + guest_viewer_id）
 */
export const createWebGuestSession = async (rid: string): Promise<WebGuestSessionData> => {
  const response = await apiFetch<ApiResponse<WebGuestSessionData>>(
    '/auth/web/guest',
    {
      method: 'POST',
      body: { rid },
    },
    false,
  )

  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '创建游客失败')
  }

  if (import.meta.client) {
    localStorage.setItem('user_token', response.data.token)
    localStorage.setItem(GUEST_VIEWER_ID_STORAGE_KEY, response.data.viewer.id)
  }

  return response.data
}
