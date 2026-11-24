import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MATERIAL_CDN_PROD,
  MATERIAL_CDN_QRVEO,
  MATERIAL_CDN_TEST,
  resolveCustomPageProxyOrigin,
  resolveMaterialCdnBase,
} from './materialCdn.ts'

test('uses prod material on watch.52player.net even when runtime points to test', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: true,
      hostname: 'watch.52player.net',
      runtimeMaterialCdnBase: MATERIAL_CDN_TEST,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_PROD,
  )
})

test('uses runtime when not on prod watch host', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: true,
      hostname: 'test-watch.cuplayer.com',
      runtimeMaterialCdnBase: MATERIAL_CDN_TEST,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_TEST,
  )
})

test('uses static-prod env on server when hostname is irrelevant', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: false,
      hostname: '',
      runtimeMaterialCdnBase: undefined,
      nuxtBuildEnv: 'static-prod',
    }),
    MATERIAL_CDN_PROD,
  )
})

test('uses static-pre env on server', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: false,
      hostname: '',
      runtimeMaterialCdnBase: undefined,
      nuxtBuildEnv: 'static-pre',
    }),
    MATERIAL_CDN_PROD,
  )
})

test('does not force cuplayer material on v.qrveo.com', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: true,
      hostname: 'v.qrveo.com',
      runtimeMaterialCdnBase: MATERIAL_CDN_TEST,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_QRVEO,
  )
})

test('uses QRVidea default when pre-v.qrveo.com has no runtime base', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: true,
      hostname: 'pre-v.qrveo.com',
      runtimeMaterialCdnBase: undefined,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_QRVEO,
  )
})

test('uses runtime QRVidea CDN on pre-v.qrveo.com', () => {
  assert.equal(
    resolveMaterialCdnBase({
      isClient: true,
      hostname: 'pre-v.qrveo.com',
      runtimeMaterialCdnBase: `${MATERIAL_CDN_QRVEO}/`,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_QRVEO,
  )
})

test('prefers runtime material CDN so QRVidea does not hit cuplayer traffic pool', () => {
  assert.equal(
    resolveCustomPageProxyOrigin({
      runtimeMaterialCdnBase: `${MATERIAL_CDN_QRVEO}/`,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_QRVEO,
  )
})

test('falls back to cuplayer prod origin only for ksw-front-prod', () => {
  assert.equal(
    resolveCustomPageProxyOrigin({
      runtimeMaterialCdnBase: undefined,
      nuxtBuildEnv: 'ksw-front-prod',
    }),
    MATERIAL_CDN_PROD,
  )
})

test('does not proxy Mexico custom pages to the cuplayer test pool', () => {
  assert.equal(
    resolveCustomPageProxyOrigin({
      runtimeMaterialCdnBase: MATERIAL_CDN_TEST,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_QRVEO,
  )
})

test('falls back to QRVidea origin for Mexico local dev', () => {
  assert.equal(
    resolveCustomPageProxyOrigin({
      runtimeMaterialCdnBase: undefined,
      nuxtBuildEnv: 'ksw-front-test',
    }),
    MATERIAL_CDN_QRVEO,
  )
  assert.equal(
    resolveCustomPageProxyOrigin({
      runtimeMaterialCdnBase: undefined,
      nuxtBuildEnv: undefined,
    }),
    MATERIAL_CDN_QRVEO,
  )
})
