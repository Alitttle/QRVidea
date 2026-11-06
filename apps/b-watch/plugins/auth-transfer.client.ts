import { parseAuthTransferFromSearch } from '~/utils/authTransfer'

/** 跨域回跳时 callback 通过 URL 临时传递登录态，落地后写入当前域 localStorage */
export default defineNuxtPlugin(() => {
  if (!import.meta.client) {
    return
  }

  const parsed = parseAuthTransferFromSearch(window.location.search)
  if (!parsed) {
    return
  }

  if (parsed.token) {
    localStorage.setItem('user_token', parsed.token)
  }
  if (parsed.userInfo) {
    localStorage.setItem('user_info', parsed.userInfo)
  }

  const search = parsed.cleanedSearch
  window.history.replaceState(
    {},
    '',
    `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`,
  )
})
