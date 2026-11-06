import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkTokenExpired, checkColumnTokenExpired } from './auth'

// 模拟 apiFetch
vi.mock('./index', () => ({
  apiFetch: vi.fn(),
}))

import { apiFetch } from './index'

describe('auth API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('checkTokenExpired', () => {
    it('当token未过期时应该返回false', async () => {
      const mockToken = 'test_token'
      const mockResponse = {
        statusCode: 200,
        data: { expired: false },
        message: 'success',
        status: 'success'
      }

      vi.mocked(apiFetch).mockResolvedValue(mockResponse)

      const result = await checkTokenExpired(mockToken)

      expect(result).toBe(false)
      expect(apiFetch).toHaveBeenCalledWith(
        '/auth/web/token-expired',
        {
          method: 'GET',
          query: { token: mockToken },
        },
        false
      )
    })

    it('当token已过期时应该返回true', async () => {
      const mockToken = 'expired_token'
      const mockResponse = {
        statusCode: 200,
        data: { expired: true },
        message: 'success',
        status: 'success'
      }

      vi.mocked(apiFetch).mockResolvedValue(mockResponse)

      const result = await checkTokenExpired(mockToken)

      expect(result).toBe(true)
      expect(apiFetch).toHaveBeenCalledWith(
        '/auth/web/token-expired',
        {
          method: 'GET',
          query: { token: mockToken },
        },
        false
      )
    })

    it('当API返回非200状态码时应该抛出错误', async () => {
      const mockToken = 'test_token'
      const mockResponse = {
        statusCode: 500,
        data: null,
        message: 'Internal server error',
        status: 'error'
      }

      vi.mocked(apiFetch).mockResolvedValue(mockResponse)

      await expect(checkTokenExpired(mockToken)).rejects.toThrow('检查token过期状态失败')
    })

    it('当API返回data为null时应该抛出错误', async () => {
      const mockToken = 'test_token'
      const mockResponse = {
        statusCode: 200,
        data: null,
        message: 'success',
        status: 'success'
      }

      vi.mocked(apiFetch).mockResolvedValue(mockResponse)

      await expect(checkTokenExpired(mockToken)).rejects.toThrow('检查token过期状态失败')
    })
  })

  describe('checkColumnTokenExpired', () => {
    it('应请求 column-token-expired 并传递 rid、token、guestViewerId', async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        statusCode: 200,
        data: { expired: false },
        message: 'ok',
        status: 'success',
      })

      const expired = await checkColumnTokenExpired({
        rid: 'abcd1234',
        token: 't',
        guestViewerId: '11111111-1111-4111-8111-111111111111',
      })

      expect(expired).toBe(false)
      expect(apiFetch).toHaveBeenCalledWith(
        '/auth/web/column-token-expired',
        {
          method: 'GET',
          query: {
            rid: 'abcd1234',
            token: 't',
            guestViewerId: '11111111-1111-4111-8111-111111111111',
          },
        },
        false,
      )
    })

    it('404 且带 expired 时仍应解析', async () => {
      vi.mocked(apiFetch).mockResolvedValue({
        statusCode: 404,
        data: { expired: true },
        message: '专栏不存在',
        status: '404',
      })

      const expired = await checkColumnTokenExpired({
        rid: 'badbad12',
        token: 't',
      })

      expect(expired).toBe(true)
    })
  })
})