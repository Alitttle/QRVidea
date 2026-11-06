import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveWatchCdnURL } from './resolveWatchCdnURL.ts'

describe('resolveWatchCdnURL', () => {
  it('uses relative / for private envName even if buildEnv is cloud prod', () => {
    assert.equal(
      resolveWatchCdnURL({
        buildEnv: 'ksw-front-prod',
        envName: 'private',
        assetsOrigin: 'https://v-assets.kingswayvideo.com',
      }),
      '/',
    )
  })

  it('uses relative / when DEPLOY_MODE=private', () => {
    assert.equal(
      resolveWatchCdnURL({
        buildEnv: 'ksw-front-prod',
        deployMode: 'private',
        assetsOrigin: 'https://v-assets.kingswayvideo.com',
      }),
      '/',
    )
  })

  it('uses relative / when buildEnv unset', () => {
    assert.equal(resolveWatchCdnURL({}), '/')
  })

  it('uses cloud CDN when building for prod', () => {
    assert.equal(
      resolveWatchCdnURL({
        buildEnv: 'ksw-front-prod',
        assetsOrigin: 'https://v-assets.kingswayvideo.com',
      }),
      'https://v-assets.kingswayvideo.com/cuplayer-mexico-watch/',
    )
  })
})
