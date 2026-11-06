export const AUTH_TOKEN_PARAM = '__wt'
export const AUTH_USER_INFO_PARAM = '__ui'

export function appendAuthTransferToUrl(
  targetUrl: string,
  token: string,
  userInfo: unknown,
): string {
  const url = new URL(targetUrl)
  url.searchParams.set(AUTH_TOKEN_PARAM, token)
  url.searchParams.set(AUTH_USER_INFO_PARAM, JSON.stringify(userInfo))
  return url.toString()
}

export function parseAuthTransferFromSearch(search: string): {
  token: string | null
  userInfo: string | null
  cleanedSearch: string
} | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const token = params.get(AUTH_TOKEN_PARAM)
  const userInfo = params.get(AUTH_USER_INFO_PARAM)
  if (!token && !userInfo) {
    return null
  }
  params.delete(AUTH_TOKEN_PARAM)
  params.delete(AUTH_USER_INFO_PARAM)
  return {
    token,
    userInfo,
    cleanedSearch: params.toString(),
  }
}
