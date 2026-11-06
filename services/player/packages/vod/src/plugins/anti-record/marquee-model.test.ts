import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
	buildMarqueeValidateUrl,
	convertVidFixSlots,
	matchFixSlot,
	opacityValue,
	parsePlayerFontColor,
	resolveAntiRecordMode,
	scrollDurationSeconds
} from './marquee-model.ts'

test('font color accepts 0xrrggbb the way player.js parseColor does', () => {
	assert.equal(parsePlayerFontColor('0xff0000'), '#ff0000')
	assert.equal(parsePlayerFontColor('#00ff00'), '#00ff00')
})

test('speed is divided by 10 into scroll seconds', () => {
	assert.equal(scrollDurationSeconds(270), 27)
	assert.equal(scrollDurationSeconds(undefined), 20)
})

test('setting maps to roll, flicker, or tiled watermark', () => {
	assert.equal(resolveAntiRecordMode({ show: 'off', status: 1, username: 'a', setting: 1 }), 'off')
	assert.equal(resolveAntiRecordMode({ show: 'on', status: 1, username: '课程', setting: 1 }), 'roll')
	assert.equal(resolveAntiRecordMode({ show: 'on', status: 1, username: '课程', setting: 6 }), 'roll')
	assert.equal(resolveAntiRecordMode({ show: 'on', status: 1, username: '课程', setting: 2 }), 'flicker')
	assert.equal(resolveAntiRecordMode({ show: 'on', status: 1, username: '水印', setting: 8 }), 'watermark')
	assert.equal(resolveAntiRecordMode({ show: 'on', status: 1, username: '', setting: 1 }), 'off')
})

test('tiled watermark leaves space between copies', () => {
	const source = readFileSync(new URL('./overlay.ts', import.meta.url), 'utf8')
	assert.match(source, /gap:56px 72px/)
	assert.match(source, /kwplayer-anti-record__tile span\{white-space:nowrap;margin:8px 16px\}/)
})

test('watermark alpha is clamped opacity', () => {
	assert.equal(opacityValue('0.35'), 0.35)
	assert.equal(opacityValue('80%'), 0.8)
})

test('double marquee slots come from the vid and match a time window', () => {
	const vid = 'a68c7bdf5e88906ec2e68ca500b4d42a'
	const slots = convertVidFixSlots(vid)
	assert.equal(slots.length, 8)
	assert.equal(slots[0].interval[0], 0)
	assert.ok(matchFixSlot(slots, 1))
	assert.equal(matchFixSlot(slots, slots[0].seconds + 1), null)
})

test('validate url keeps vid and identity query', () => {
	const url = new URL(buildMarqueeValidateUrl({
		apiDomain: 'http://127.0.0.1:3015/',
		vid: 'vid_1',
		verificationcode: 'abc',
		code: 'abc',
		now: 10
	}))
	assert.equal(url.pathname, '/video/marquee/validate')
	assert.equal(url.searchParams.get('vid'), 'vid_1')
	assert.equal(url.searchParams.get('verificationcode'), 'abc')
	assert.equal(url.searchParams.get('code'), 'abc')
	assert.equal(url.searchParams.get('t'), '10')
})
