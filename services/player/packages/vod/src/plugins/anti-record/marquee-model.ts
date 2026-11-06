/**
 * 防录屏 marqueeData 与 player.js / player-module 跑马灯约定对齐：
 * setting 1 滚动、2 闪现、6 双跑马灯滚动、7 双跑马灯闪现、8 平铺水印。
 * speed 为档位，播放器内部再 /10 作为滚动秒数。
 */

export interface MarqueeData {
	show?: 'on' | 'off' | string
	status?: number
	setting?: number
	username?: string
	fontSize?: number | string
	alpha?: number | string
	fontColor?: string
	speed?: number
	lifeTime?: number
	interval?: number
}

export type AntiRecordMode = 'off' | 'roll' | 'flicker' | 'watermark'

export function parsePlayerFontColor(color?: string): string {
	const raw = String(color || '0x000000').trim()
	if (raw.startsWith('#')) {
		return raw
	}
	const hex = raw.replace(/^0x/i, '')
	const numeric = Number(raw)
	const source = Number.isFinite(numeric) && !raw.startsWith('#')
		? numeric.toString(16)
		: hex
	const padded = source.padStart(6, '0').slice(-6)
	return `#${padded}`
}

export function scrollDurationSeconds(speed?: number): number {
	const value = Number(speed)
	if (!Number.isFinite(value) || value <= 0) {
		return 20
	}
	return value / 10
}

export function resolveAntiRecordMode(data?: MarqueeData | null): AntiRecordMode {
	if (!data || data.show !== 'on' || data.status !== 1) {
		return 'off'
	}
	const text = String(data.username || '').trim()
	if (!text) {
		return 'off'
	}
	const setting = Number(data.setting) || 1
	if (setting === 8) {
		return 'watermark'
	}
	if (setting === 2 || setting === 5 || setting === 7) {
		return 'flicker'
	}
	if (setting === 1 || setting === 4 || setting === 6) {
		return 'roll'
	}
	return 'off'
}

export function isDoubleMarquee(setting?: number): boolean {
	const value = Number(setting)
	return value === 6 || value === 7
}

export function fontSizePx(fontSize?: number | string): number {
	const value = Number(fontSize)
	if (!Number.isFinite(value)) {
		return 22
	}
	return Math.max(value, 12)
}

export function opacityValue(alpha?: number | string): number {
	if (typeof alpha === 'string' && alpha.trim().endsWith('%')) {
		return Math.min(Math.max(parseInt(alpha, 10) / 100, 0.01), 1)
	}
	const value = Number(alpha)
	if (!Number.isFinite(value)) {
		return 1
	}
	return Math.min(Math.max(value, 0.01), 1)
}

export interface FixMarqueeSlot {
	content: string
	seconds: number
	position: number
	interval: [number, number]
}

/** 双跑马灯：用 vid 前 32 位算出 8 组角落出现区间。hideInterval 默认 20 秒。 */
export function convertVidFixSlots(vid: string, hideInterval = 20): FixMarqueeSlot[] {
	const str = String(vid || '').slice(0, 32).padEnd(32, '0')
	let lastTime = 0
	const slots: FixMarqueeSlot[] = []
	for (let index = 0; index < 8; index += 1) {
		const content = str.slice(index * 4, (index + 1) * 4)
		const seconds = parseInt(content[2], 16) + parseInt(content[3], 16) + 30
		const end = lastTime + seconds
		slots.push({
			content,
			seconds,
			position: parseInt(content.slice(0, 2), 16) % 4,
			interval: [lastTime, end]
		})
		lastTime = end + hideInterval
	}
	return slots
}

export function fixMarqueeCycle(slots: FixMarqueeSlot[], hideInterval = 20): number {
	return slots.reduce((total, slot) => total + slot.seconds + hideInterval, 0)
}

export function matchFixSlot(slots: FixMarqueeSlot[], currentTime: number, hideInterval = 20): FixMarqueeSlot | null {
	if (!slots.length) {
		return null
	}
	const cycle = fixMarqueeCycle(slots, hideInterval)
	if (cycle <= 0) {
		return null
	}
	const time = currentTime % cycle
	return slots.find((slot) => time >= slot.interval[0] && time < slot.interval[1]) || null
}

export function buildMarqueeValidateUrl(input: {
	apiDomain: string
	vid: string
	verificationcode?: string
	code?: string
	now?: number
}): string {
	const domain = input.apiDomain.replace(/\/$/, '')
	const url = new URL(`${domain}/video/marquee/validate`)
	url.searchParams.set('vid', input.vid)
	url.searchParams.set('t', String(input.now ?? Date.now()))
	if (input.verificationcode) {
		url.searchParams.set('verificationcode', input.verificationcode)
	}
	if (input.code) {
		url.searchParams.set('code', input.code)
	}
	return url.toString()
}
