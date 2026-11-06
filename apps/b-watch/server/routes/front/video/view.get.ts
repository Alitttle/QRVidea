import { createError, defineEventHandler, getQuery, sendRedirect } from 'h3'
import { withWatchBase } from '../../../../utils/watch-base'
import { assertAccess } from '../../../utils/customDomainGuard'

/** Preserve the existing QR URL contract and reuse the full Watch video page. */
export default defineEventHandler(async event => {
  const query = getQuery(event)
  const vid = typeof query.vid === 'string' ? query.vid.trim() : ''
  if (!/^[a-zA-Z0-9_-]{1,200}$/.test(vid)) {
    throw createError({ statusCode: 400, statusMessage: 'A valid video ID is required' })
  }
  await assertAccess({event,pageType:'video',resourceId:vid})
  const forwarded = new URLSearchParams()
  for (const [name, value] of Object.entries(query)) {
    if (name !== 'vid' && typeof value === 'string') forwarded.set(name, value)
  }
  const path = withWatchBase('/videos/' + encodeURIComponent(vid), useRuntimeConfig(event).app.baseURL)
  return sendRedirect(event, path + (forwarded.size ? '?' + forwarded.toString() : ''), 302)
})
