import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkLoginStatus, mockLogin, mockLogout } from './mockData'

vi.mock('../apis/auth', () => ({
  checkColumnTokenExpired: vi.fn(),
}))

import { checkColumnTokenExpired } from '../apis/auth'

const RID = 'abcd1234'

describe('mockData', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined') {
      localStorage.clear()
    }
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('checkLoginStatus', () => {
    it('当没有token时应该返回false', async () => {
      vi.stubGlobal('import.meta', { client: true })

      const result = await checkLoginStatus(RID)
      expect(result).toBe(false)
    })

    it('当没有传专栏 rid 时应该返回false', async () => {
      vi.stubGlobal('import.meta', { client: true })
      localStorage.setItem('user_token', 'test_token')

      const result = await checkLoginStatus()
      expect(result).toBe(false)
    })

    it('当有token且token未过期时应该返回true', async () => {
      vi.stubGlobal('import.meta', { client: true })

      localStorage.setItem('user_token', 'test_token')

      vi.mocked(checkColumnTokenExpired).mockResolvedValue(false)

      const result = await checkLoginStatus(RID)
      expect(result).toBe(true)
      expect(checkColumnTokenExpired).toHaveBeenCalledWith({
        rid: RID,
        token: 'test_token',
        guestViewerId: undefined,
      })
    })

    it('当有token但token已过期时应该返回false', async () => {
      vi.stubGlobal('import.meta', { client: true })

      localStorage.setItem('user_token', 'expired_token')

      vi.mocked(checkColumnTokenExpired).mockResolvedValue(true)

      const result = await checkLoginStatus(RID)
      expect(result).toBe(false)
      expect(checkColumnTokenExpired).toHaveBeenCalledWith({
        rid: RID,
        token: 'expired_token',
        guestViewerId: undefined,
      })
    })

    it('当检查token过期失败时应该返回false', async () => {
      vi.stubGlobal('import.meta', { client: true })

      localStorage.setItem('user_token', 'test_token')

      vi.mocked(checkColumnTokenExpired).mockRejectedValue(new Error('API error'))

      const result = await checkLoginStatus(RID)
      expect(result).toBe(false)
    })

    it('在非客户端环境应该返回false', async () => {
      vi.stubGlobal('import.meta', { client: false })

      const result = await checkLoginStatus(RID)
      expect(result).toBe(false)
    })
  })

  describe('mockLogin', () => {
    it('应该在客户端设置token', () => {
      vi.stubGlobal('import.meta', { client: true })

      mockLogin()

      const token = localStorage.getItem('user_token')
      expect(token).toMatch(/^mock_token_\d+$/)
    })

    it('在非客户端环境不应该设置token', () => {
      vi.stubGlobal('import.meta', { client: false })

      mockLogin()

      const token = localStorage.getItem('user_token')
      expect(token).toBeNull()
    })
  })

  describe('mockLogout', () => {
    it('应该在客户端移除token', () => {
      vi.stubGlobal('import.meta', { client: true })

      localStorage.setItem('user_token', 'test_token')

      mockLogout()

      const token = localStorage.getItem('user_token')
      expect(token).toBeNull()
    })

    it('在非客户端环境不应该移除token', () => {
      vi.stubGlobal('import.meta', { client: false })

      localStorage.setItem('user_token', 'test_token')

      mockLogout()

      const token = localStorage.getItem('user_token')
      expect(token).toBe('test_token')
    })
  })
})
