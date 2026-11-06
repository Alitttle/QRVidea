import {
	type FixMarqueeSlot,
	type MarqueeData,
	convertVidFixSlots,
	fontSizePx,
	isDoubleMarquee,
	matchFixSlot,
	opacityValue,
	parsePlayerFontColor,
	resolveAntiRecordMode,
	scrollDurationSeconds
} from './marquee-model'

const STYLE_ID = 'kwplayer-anti-record-style'

function ensureStyle() {
	if (document.getElementById(STYLE_ID)) {
		return
	}
	const style = document.createElement('style')
	style.id = STYLE_ID
	style.textContent = `
.kwplayer-anti-record{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:30;user-select:none}
.kwplayer-anti-record__text{position:absolute;left:100%;white-space:nowrap;line-height:1.2}
.kwplayer-anti-record__tile{display:flex;flex-wrap:wrap;align-content:space-evenly;justify-content:space-evenly;gap:56px 72px;transform:rotate(-24deg) scale(1.35);transform-origin:center}
.kwplayer-anti-record__tile span{white-space:nowrap;margin:8px 16px}
.kwplayer-anti-record__fix{position:absolute;opacity:.02;white-space:nowrap}
`
	document.head.appendChild(style)
}

function randomTop(height: number, fontSize: number): number {
	const room = Math.max(height - fontSize, 0)
	return Math.floor(Math.random() * (room + 1))
}

export class AntiRecordOverlay {
	private root?: HTMLDivElement
	private timer?: ReturnType<typeof setInterval>
	private hideTimer?: ReturnType<typeof setTimeout>
	private onTimeUpdate?: () => void
	private onPlay?: () => void
	private onEnded?: () => void
	private started = false
	private lastFixKey = ''

	constructor(
		private readonly wrap: HTMLElement,
		private readonly video: HTMLVideoElement | null,
		private readonly data: MarqueeData,
		private readonly vid: string
	) {}

	mount() {
		if (resolveAntiRecordMode(this.data) === 'off') {
			return
		}
		ensureStyle()
		this.root = document.createElement('div')
		this.root.className = 'kwplayer-anti-record'
		this.root.setAttribute('aria-hidden', 'true')
		this.wrap.appendChild(this.root)
		this.onPlay = () => this.start()
		this.onEnded = () => this.reset()
		this.video?.addEventListener('play', this.onPlay)
		this.video?.addEventListener('ended', this.onEnded)
		if (!this.video || !this.video.paused) {
			this.start()
		}
	}

	destroy() {
		this.stopMotion()
		this.video?.removeEventListener('play', this.onPlay!)
		this.video?.removeEventListener('ended', this.onEnded!)
		this.video?.removeEventListener('timeupdate', this.onTimeUpdate!)
		this.root?.remove()
		this.root = undefined
	}

	private start() {
		if (this.started || !this.root) {
			return
		}
		this.started = true
		const mode = resolveAntiRecordMode(this.data)
		if (mode === 'watermark') {
			this.renderTile()
			return
		}
		if (mode === 'flicker') {
			this.loopFlicker()
		} else if (mode === 'roll') {
			this.loopRoll()
		}
		if (isDoubleMarquee(this.data.setting) && this.video && this.vid) {
			this.bindFixLayer()
		}
	}

	private reset() {
		this.stopMotion()
		this.started = false
		if (this.root) {
			this.root.innerHTML = ''
		}
	}

	private stopMotion() {
		if (this.timer) {
			clearInterval(this.timer)
			this.timer = undefined
		}
		if (this.hideTimer) {
			clearTimeout(this.hideTimer)
			this.hideTimer = undefined
		}
		if (this.video && this.onTimeUpdate) {
			this.video.removeEventListener('timeupdate', this.onTimeUpdate)
		}
		this.lastFixKey = ''
	}

	private textStyle(): string {
		const color = parsePlayerFontColor(this.data.fontColor)
		const size = fontSizePx(this.data.fontSize)
		const opacity = opacityValue(this.data.alpha)
		return `color:${color};font-size:${size}px;opacity:${opacity};`
	}

	private renderRollOnce() {
		if (!this.root) {
			return
		}
		const text = document.createElement('span')
		text.className = 'kwplayer-anti-record__text'
		text.textContent = String(this.data.username || '')
		text.style.cssText = this.textStyle()
		const size = fontSizePx(this.data.fontSize)
		text.style.top = `${randomTop(this.root.clientHeight || this.wrap.clientHeight, size)}px`
		const seconds = scrollDurationSeconds(this.data.speed)
		const distance = (this.root.clientWidth || this.wrap.clientWidth) + 240
		text.style.transition = `transform ${seconds}s linear`
		this.root.querySelectorAll('.kwplayer-anti-record__text').forEach((node) => node.remove())
		this.root.appendChild(text)
		requestAnimationFrame(() => {
			text.style.transform = `translateX(-${distance + text.offsetWidth}px)`
		})
	}

	private loopRoll() {
		this.renderRollOnce()
		const seconds = scrollDurationSeconds(this.data.speed)
		this.timer = setInterval(() => this.renderRollOnce(), (seconds + 2) * 1000)
	}

	private renderFlickerOnce() {
		if (!this.root) {
			return
		}
		const text = document.createElement('span')
		text.className = 'kwplayer-anti-record__text'
		text.textContent = String(this.data.username || '')
		text.style.cssText = this.textStyle()
		text.style.transition = 'none'
		text.style.transform = 'none'
		const width = this.root.clientWidth || this.wrap.clientWidth
		const height = this.root.clientHeight || this.wrap.clientHeight
		const size = fontSizePx(this.data.fontSize)
		const maxLeft = Math.max(width - size * String(this.data.username || '').length, 0)
		text.style.left = `${Math.floor(Math.random() * (maxLeft + 1))}px`
		text.style.top = `${randomTop(height, size)}px`
		this.root.querySelectorAll('.kwplayer-anti-record__text').forEach((node) => node.remove())
		this.root.appendChild(text)
		const life = (Number(this.data.lifeTime) || 3) * 1000
		this.hideTimer = setTimeout(() => text.remove(), life)
	}

	private loopFlicker() {
		this.renderFlickerOnce()
		const life = (Number(this.data.lifeTime) || 3) * 1000
		const gap = (Number(this.data.interval) || 2) * 1000
		this.timer = setInterval(() => this.renderFlickerOnce(), life + gap)
	}

	private renderTile() {
		if (!this.root) {
			return
		}
		this.root.classList.add('kwplayer-anti-record__tile')
		const label = String(this.data.username || '')
		for (let index = 0; index < 24; index += 1) {
			const span = document.createElement('span')
			span.textContent = label
			span.style.cssText = this.textStyle()
			this.root.appendChild(span)
		}
	}

	private bindFixLayer() {
		const slots = convertVidFixSlots(this.vid)
		this.onTimeUpdate = () => this.syncFixLayer(slots)
		this.video?.addEventListener('timeupdate', this.onTimeUpdate)
		this.syncFixLayer(slots)
	}

	private syncFixLayer(slots: FixMarqueeSlot[]) {
		if (!this.root || !this.video) {
			return
		}
		const slot = matchFixSlot(slots, this.video.currentTime || 0)
		const key = slot ? `${slot.interval[0]}-${slot.position}` : ''
		if (key === this.lastFixKey) {
			return
		}
		this.lastFixKey = key
		this.root.querySelectorAll('.kwplayer-anti-record__fix').forEach((node) => node.remove())
		if (!slot) {
			return
		}
		const el = document.createElement('span')
		el.className = 'kwplayer-anti-record__fix'
		el.textContent = String(this.data.username || '')
		el.style.cssText = this.textStyle()
		el.style.opacity = '0.02'
		if (slot.position % 2 === 0) {
			el.style.left = '20px'
		} else {
			el.style.right = '20px'
		}
		if (slot.position > 1) {
			el.style.bottom = '20px'
		} else {
			el.style.top = '20px'
		}
		this.root.appendChild(el)
	}
}
