/**
 * COS/OSS 上传凭证等接口
 */
import { apiFetch } from './index'
import type { ApiResponse } from './index'

/** 获取上传凭证接口响应 data */
export interface MaterialCredentialData {
  dir: string
  bucket: string
  /** 腾讯云 COS region；旧字段 endpoint 与其同义 */
  region?: string
  endpoint: string
  domain: string
  host?: string
  accessKeyId: string
  accessKeySecret?: string
  postPolicy?: { url: string; fields: Record<string, string> }
  /** 腾讯云 STS 必填；私有化 RustFS 无此字段 */
  securityToken?: string
  expiration: string
  cdnDomain: string
  /** 私有化为 rustfs，观看端走 S3 PUT，勿用 cos-js-sdk */
  provider?: 'tencent-cos' | 'rustfs'
}

/**
 * 获取上传到 COS 的凭证（需要 viewer-token，与现有 x-auth-token 一致）
 * 凭证有时效性，需在上传前获取
 * @param rid 专栏 id
 */
export const getMaterialCredential = async (rid: string): Promise<MaterialCredentialData> => {
  const response = await apiFetch<ApiResponse<MaterialCredentialData>>('/cos/get-column-credential', {
    method: 'GET',
    query: { rid },
  })

  if (response.statusCode !== 200 || !response.data) {
    throw new Error(response.message || '获取上传凭证失败')
  }

  return response.data
}
