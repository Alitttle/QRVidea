import { defineEventHandler, getRequestURL } from 'h3'
import { assertAccess, extractColumnRidFromPath } from '../utils/customDomainGuard'
import { resolveRequestHost } from '../utils/resolveRequestHost'
import { isPlatformDefaultHost } from '../utils/platformWatchConfig'
import { withoutWatchBase } from '../../utils/watch-base'

export default defineEventHandler(async (event) => {
  const pathname = withoutWatchBase(getRequestURL(event).pathname, useRuntimeConfig(event).app.baseURL)
  if (!pathname.startsWith('/column/')) {
    return
  }

  const host = resolveRequestHost(event)
  if (isPlatformDefaultHost(host)) {
    return
  }

  const rid = extractColumnRidFromPath(pathname)
  if (!rid) {
    return
  }

  await assertAccess({
    event,
    host,
    pageType: 'column',
    resourceId: rid,
  })
})
