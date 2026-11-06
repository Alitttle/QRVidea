import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MOBILE_LAYOUT_MAX_WIDTH,
  isMobileViewport,
  isPortableUserAgent,
  resolveIsMobileLayout
} from './is-mobile-layout.ts'

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'
const DESKTOP_MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
const IPAD_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

test('portable UA covers iPhone and Android phones', () => {
  assert.equal(isPortableUserAgent(IPHONE_UA), true)
  assert.equal(isPortableUserAgent(ANDROID_UA), true)
  assert.equal(isPortableUserAgent(DESKTOP_MAC_UA), false)
  assert.equal(isPortableUserAgent(''), false)
})

test('viewport <= 749 is treated as mobile layout', () => {
  assert.equal(MOBILE_LAYOUT_MAX_WIDTH, 749)
  assert.equal(isMobileViewport(390), true)
  assert.equal(isMobileViewport(749), true)
  assert.equal(isMobileViewport(750), false)
})

test('desktop UA on a phone-sized viewport still uses mobile layout', () => {
  assert.equal(
    resolveIsMobileLayout({ userAgent: DESKTOP_MAC_UA, viewportWidth: 390 }),
    true
  )
  assert.equal(
    resolveIsMobileLayout({ userAgent: IPAD_DESKTOP_UA, viewportWidth: 390 }),
    true
  )
})

test('desktop UA on a wide viewport stays desktop', () => {
  assert.equal(
    resolveIsMobileLayout({ userAgent: DESKTOP_MAC_UA, viewportWidth: 1440 }),
    false
  )
})

test('phone UA on a landscape width still uses mobile layout', () => {
  assert.equal(
    resolveIsMobileLayout({ userAgent: IPHONE_UA, viewportWidth: 844 }),
    true
  )
})
