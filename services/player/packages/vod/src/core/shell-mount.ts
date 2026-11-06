import VideoControl from '@/control/video-control.svelte'
import type VodPlayerCore from './vod-player-core'

export function hasEmbedCover(embedBackground?: { backgroundImage?: string }) {
	const image = embedBackground?.backgroundImage
	return !!image && image !== 'none'
}

/** 控制栏、挂件槽、首屏隐藏。不碰 KPlayer / 插件安装顺序。 */
export class ShellMount {
	private originVisibility = ''
	private hiddenEl?: HTMLElement
	controlSvelte?: VideoControl

	prepareRoot(root: HTMLElement) {
		this.hide(root)
	}

	/** 嵌码宿主已有封面时不要藏宿主，改藏内部 .kplayer，避免整页露白。 */
	hideInner(root?: HTMLElement | null) {
		if (!root) {
			return
		}
		if (this.hiddenEl && this.hiddenEl !== root) {
			this.hiddenEl.style.visibility = this.originVisibility
		}
		this.hide(root)
	}

	restore(_root?: Element) {
		if (!this.hiddenEl) {
			return
		}
		this.hiddenEl.style.visibility = this.originVisibility
		this.hiddenEl = undefined
	}

	private hide(root: HTMLElement) {
		this.originVisibility = root.style.visibility
		this.hiddenEl = root
		root.style.visibility = 'hidden'
	}

	attachControl(core: VodPlayerCore) {
		this.controlSvelte = new VideoControl({
			target: core.getRootElement() as Element,
			props: {
				vodPlayer: core
			}
		})
	}

	detachControl() {
		try {
			this.controlSvelte?.$destroy()
		} catch {
			// 半初始化销毁必须可重入
		}
		this.controlSvelte = undefined
	}

	initSlots(root: HTMLElement) {
		const topRightElem = document.createElement('div')
		topRightElem.setAttribute('class', 'kwplayer-top-right-pendant')
		root.appendChild(topRightElem)

		const bottomLeftElem = document.createElement('div')
		bottomLeftElem.setAttribute('class', 'kwplayer-bottom-left-card')
		root.appendChild(bottomLeftElem)
	}

	getTopRightPendant(root?: HTMLElement | null) {
		return root?.querySelector('.kwplayer-top-right-pendant')
	}
}
