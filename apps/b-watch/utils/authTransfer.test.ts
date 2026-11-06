import { describe, it, expect } from 'vitest'
import {
  appendAuthTransferToUrl,
  AUTH_TOKEN_PARAM,
  AUTH_USER_INFO_PARAM,
  parseAuthTransferFromSearch,
} from './authTransfer'

describe('authTransfer', () => {
  it('appendAuthTransferToUrl 应追加 token 与 user_info 参数', () => {
    const url = appendAuthTransferToUrl(
      'https://custom.example.com/column/abc',
      'token-123',
      { id: 'u1', name: 'test' },
    )
    const parsed = new URL(url)
    expect(parsed.searchParams.get(AUTH_TOKEN_PARAM)).toBe('token-123')
    expect(parsed.searchParams.get(AUTH_USER_INFO_PARAM)).toBe(
      JSON.stringify({ id: 'u1', name: 'test' }),
    )
  })

  it('parseAuthTransferFromSearch 应解析并移除临时参数', () => {
    const search = `?foo=1&${AUTH_TOKEN_PARAM}=t1&${AUTH_USER_INFO_PARAM}=${encodeURIComponent('{"id":"u1"}')}`
    const result = parseAuthTransferFromSearch(search)
    expect(result).toEqual({
      token: 't1',
      userInfo: '{"id":"u1"}',
      cleanedSearch: 'foo=1',
    })
  })

  it('无临时参数时 parseAuthTransferFromSearch 返回 null', () => {
    expect(parseAuthTransferFromSearch('?foo=1')).toBeNull()
  })
})
