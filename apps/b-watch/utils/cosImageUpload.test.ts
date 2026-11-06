/**
 * Run: node --experimental-strip-types --test --test-timeout=10000 utils/cosImageUpload.test.ts
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCosPublicUrl,
  getCosRegion,
  makeCosObjectKey,
  uploadFileToCos,
  type CosUploadCredential,
} from './cosImageUpload.ts'

const mexicoCredential: CosUploadCredential = {
  dir: 'e2ad8e13ed/uploadmaterial/20260811/',
  bucket: 'kingsway-static-1304028096',
  endpoint: 'na-siliconvalley',
  region: 'na-siliconvalley',
  domain: 'static.kingswayvideo.com',
  cdnDomain: 'static.kingswayvideo.com',
  accessKeyId: 'AKIDtmp',
  accessKeySecret: 'secret',
  securityToken: 'token',
}

test('getCosRegion uses region when present', () => {
  assert.equal(getCosRegion(mexicoCredential), 'na-siliconvalley')
})

test('getCosRegion falls back to endpoint', () => {
  const { region: _region, ...withoutRegion } = mexicoCredential
  assert.equal(getCosRegion(withoutRegion), 'na-siliconvalley')
})

test('buildCosPublicUrl uses CDN host not bucket.endpoint', () => {
  const url = buildCosPublicUrl(
    mexicoCredential,
    'e2ad8e13ed/uploadmaterial/20260811/pic.jpg',
  )
  assert.equal(
    url,
    'https://static.kingswayvideo.com/e2ad8e13ed/uploadmaterial/20260811/pic.jpg',
  )
  assert.equal(url.includes('kingsway-static-1304028096.na-siliconvalley'), false)
})

test('buildCosPublicUrl for rustfs uses path-style endpoint', () => {
  assert.equal(
    buildCosPublicUrl(
      {
        provider: 'rustfs',
        dir: 'u/uploadmaterial/',
        bucket: 'vod-material',
        endpoint: 'http://rustfs.local:9000',
        accessKeyId: 'a',
        accessKeySecret: 'b',
      },
      'u/uploadmaterial/x.jpg',
    ),
    'http://rustfs.local:9000/vod-material/u/uploadmaterial/x.jpg',
  )
})

test('buildCosPublicUrl strips protocol from cdnDomain', () => {
  assert.equal(
    buildCosPublicUrl(
      { ...mexicoCredential, cdnDomain: 'https://static.kingswayvideo.com/' },
      'a/b.jpg',
    ),
    'https://static.kingswayvideo.com/a/b.jpg',
  )
})

test('makeCosObjectKey prefixes dir and keeps extension', () => {
  const key = makeCosObjectKey(
    mexicoCredential,
    'photo.PNG',
    1786440235501,
    0.123456789,
  )
  assert.match(key, /^e2ad8e13ed\/uploadmaterial\/20260811\/1786440235501_.+\.PNG$/)
})

test('uploadFileToCos putObject uses COS region', async () => {
  let captured: Record<string, unknown> | undefined
  const createClient = (opts: {
    SecretId: string
    SecretKey: string
    SecurityToken: string
  }) => {
    assert.deepEqual(opts, {
      SecretId: 'AKIDtmp',
      SecretKey: 'secret',
      SecurityToken: 'token',
    })
    return {
      putObject(
        params: Record<string, unknown>,
        cb: (err: Error | null) => void,
      ) {
        captured = params
        cb(null)
      },
    }
  }
  const file = { name: 'shot.jpg' } as File
  const url = await uploadFileToCos(file, mexicoCredential, createClient)
  assert.ok(captured)
  assert.equal(captured.Bucket, 'kingsway-static-1304028096')
  assert.equal(captured.Region, 'na-siliconvalley')
  assert.match(String(captured.Key), /^e2ad8e13ed\/uploadmaterial\/20260811\/.+\.jpg$/)
  assert.equal(captured.Body, file)
  assert.equal(url.startsWith('https://static.kingswayvideo.com/'), true)
  assert.equal(url.includes('kingsway-static-1304028096.na-siliconvalley'), false)
})

test('uploadFileToCos rejects when region and endpoint are missing', async () => {
  const file = { name: 'shot.jpg' } as File
  await assert.rejects(
    () =>
      uploadFileToCos(
        file,
        { ...mexicoCredential, region: undefined, endpoint: undefined },
        () => ({
          putObject() {
            throw new Error('should not upload')
          },
        }),
      ),
    /region/,
  )
})
