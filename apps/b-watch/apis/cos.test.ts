import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getMaterialCredential } from './cos'

vi.mock('./index', () => ({
  apiFetch: vi.fn(),
}))

import { apiFetch } from './index'

describe('cos API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('getMaterialCredential', () => {
    const mockCredential = {
      dir: 'userId/uploadmaterial/20250317/',
      bucket: 'kingsway-static-1304028096',
      region: 'na-siliconvalley',
      endpoint: 'na-siliconvalley',
      domain: 'static.kingswayvideo.com',
      cdnDomain: 'static.kingswayvideo.com',
      accessKeyId: 'STS.xxx',
      accessKeySecret: 'secret',
      securityToken: 'token',
      expiration: '2025-03-17T12:00:00Z',
    }

    it('成功时返回凭证数据', async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        statusCode: 200,
        data: mockCredential,
        message: '',
        status: 'success',
      })

      const result = await getMaterialCredential('col-123')

      expect(result).toEqual(mockCredential)
      expect(apiFetch).toHaveBeenCalledWith('/cos/get-column-credential', { method: 'GET', query: { rid: 'col-123' } })
    })

    it('当 API 返回非 200 时抛出错误', async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        statusCode: 401,
        data: null,
        message: '未授权',
        status: 'error',
      })

      await expect(getMaterialCredential('col-123')).rejects.toThrow('未授权')
    })

    it('当 data 为空时抛出错误', async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        statusCode: 200,
        data: null,
        message: 'success',
        status: 'success',
      })

      await expect(getMaterialCredential('col-123')).rejects.toThrow('success')
    })
  })
})
