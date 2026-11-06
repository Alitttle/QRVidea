import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveApiBaseURL } from './resolveApiBaseURL.ts'

describe('resolveApiBaseURL', () => {
  it('SSR prefers service domain over client', () => {
    assert.equal(
      resolveApiBaseURL({
        isServer: true,
        clientApiDomain: 'http://127.0.0.1:30015',
        serviceApiDomain: 'http://api:3000',
      }),
      'http://api:3000',
    )
  })

  it('SSR falls back to client when service empty', () => {
    assert.equal(
      resolveApiBaseURL({
        isServer: true,
        clientApiDomain: 'http://127.0.0.1:30015',
        serviceApiDomain: '',
      }),
      'http://127.0.0.1:30015',
    )
  })

  it('browser uses client domain (may be empty for same-origin)', () => {
    assert.equal(
      resolveApiBaseURL({
        isServer: false,
        clientApiDomain: '',
        serviceApiDomain: 'http://api:3000',
      }),
      '',
    )
  })
})
