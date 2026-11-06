import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveAntiRecordPlayerOptions } from './column-anti-record.ts'

test('column marquee on forces in-page fullscreen and a rid payload', () => {
  const options = resolveAntiRecordPlayerOptions({
    column: { antiRecord: { enabled: true, contentType: 'fixed' } },
    rid: 'col-1',
    loggedIn: false,
  })
  assert.equal(options.webPageFullScreen, true)
  assert.equal(options.fullScreenOrientation, 'portrait')
  const payload = JSON.parse(decodeURIComponent(options.verificationcode || ''))
  assert.equal(payload.rid, 'col-1')
  assert.equal(payload.id, '')
})

test('nickname column without login does not send an identity payload', () => {
  const options = resolveAntiRecordPlayerOptions({
    column: { antiRecord: { enabled: true, contentType: 'nickname' } },
    rid: 'col-1',
    loggedIn: false,
    nickname: 'left-over',
  })
  assert.equal(options.verificationcode, undefined)
  assert.equal(options.webPageFullScreen, true)
})

test('video-only anti-record still sends the viewer name without a column rid', () => {
  const options = resolveAntiRecordPlayerOptions({
    column: { antiRecord: { enabled: false, contentType: null } },
    videoEnabled: true,
    rid: 'col-1',
    loggedIn: true,
    nickname: 'Ada',
  })
  const payload = JSON.parse(decodeURIComponent(options.code || ''))
  assert.equal(payload.rid, '')
  assert.equal(payload.id, 'Ada')
  assert.equal(options.verificationcode, options.code)
})
