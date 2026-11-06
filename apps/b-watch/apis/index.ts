/**
 * API 基础配置
 * 统一管理 API 请求的基础配置
 */
import { resolveColumnApiBaseUrl } from '~/utils/resolveColumnApiBaseUrl'

/**
 * 获取 API 基础地址
 * SSR 使用 serviceApiDomain；客户端使用 public.apiBaseUrl（NUXT_PUBLIC_API_BASE_URL，指向 API 服务端）
 */
function getApiBaseUrl(): string {
  return resolveColumnApiBaseUrl()
}

// 获取认证 token
function getAuthToken(): string | null {
  if (import.meta.client) {
    return localStorage.getItem('user_token')
  }
  return null
}

// 清除认证 token
function clearAuthToken(): void {
  if (import.meta.client) {
    localStorage.removeItem('user_token')
    localStorage.removeItem('user_info')
  }
}

// 处理 401 错误，清除无效 token
function handle401Error(): void {
  if (!import.meta.client) {
    return
  }
  clearAuthToken()
}

// 创建统一的 fetch 实例
export const apiFetch = <T>(url: string, options: Parameters<typeof $fetch>[1] = {}, useToken: boolean = true) => {
  const baseUrl = getApiBaseUrl()
  const fullUrl = url.startsWith('http') ? url : `${baseUrl}${url}`

  // 获取 token
  const token = getAuthToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  }

  // 如果有 token，添加到请求头
  if (useToken && token) {
    headers['x-auth-token'] = token
  }

  return ($fetch(fullUrl, {
    ...options,
    headers,
  }) as Promise<T>).catch((error: any) => {
    // 捕获错误，检查是否为 403 状态码
    if (error?.statusCode === 401 || error?.status === 401) {
      if (token) {
        handle401Error()
      }
    }
    // 重新抛出错误，让调用方可以处理
    throw error
  })
}

// 通用 API 响应类型
export interface ApiResponse<T = any> {
  status: string
  message: string
  statusCode: number
  data: T
}

// 导出所有 API 模块
export * from './auth'
export * from './column'
export * from './cos'
export * from './types'
