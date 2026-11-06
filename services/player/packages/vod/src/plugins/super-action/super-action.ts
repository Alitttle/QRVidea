import type { VodPlayerOptions } from '@/core/options'
import { applyPreviewDisabled, createPreviewSnapshot } from '../../common/utils/subtitle-preview'
import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'
import type { VideoDetail } from '@/types/video'
import { createSuperActionStore } from './store'
import SuperActionSvelte from './svelte/super-action.svelte'
import type { SuperActionConfig } from './types'
import { TriggerMethod } from '@/interface'

const PREVIEW_KEYS = ['isOpen', 'isClickShow', 'isCompleteShow', 'isPauseShow', 'isPopShow'] as const

type SuperActionPreviewSnapshot = Pick<SuperActionConfig, (typeof PREVIEW_KEYS)[number]>

export class SuperActionPlugin extends Plugin {
	static name = 'super-action'

	private __svelte?: SuperActionSvelte
	private host?: VodPlayerCore
	private isSubtitlePreview = false
	private previewSnapshot?: Partial<SuperActionPreviewSnapshot>

	public store = createSuperActionStore()

	public install(
		vodPlayer: VodPlayerCore,
		options: VodPlayerOptions,
		videoDetail?: VideoDetail
	): void {
		this.host = vodPlayer
		this.isSubtitlePreview = options.isSubtitlePreview ?? false

		let config = options.superAction

		if (videoDetail?.player.superAction?.length) {
			config = {
				...videoDetail.player.superAction[0],
				isOpen: options.superAction?.isOpen ?? videoDetail.player.superAction[0].isOpen
			}
		}

		if (config) {
			this.setupConfig(config)
		}
	}

	public setupConfig(superActionConfig: Partial<SuperActionConfig>) {
		this.previewSnapshot = createPreviewSnapshot(superActionConfig, PREVIEW_KEYS)
		this.applyConfig(this.normalizeConfig(superActionConfig))
	}

	public setSubtitlePreview(isSubtitlePreview: boolean): void {
		this.isSubtitlePreview = isSubtitlePreview

		if (isSubtitlePreview) {
			this.closeSuperAction()
		}

		if (this.previewSnapshot) {
			this.applyConfig(this.normalizeConfig(this.previewSnapshot))
		}
	}

	private applyConfig(superActionConfig: Partial<SuperActionConfig>): void {
		if (superActionConfig.isOpen) {
			this.ensureSvelte()
		}
		this.store.isOpen.set(superActionConfig.isOpen ?? false)
		this.store.superActionType.set(superActionConfig.superActionType ?? 'Customize')
		this.store.buttonText.set(superActionConfig.buttonText ?? 'Click')
		this.store.buttonColor.set(superActionConfig.buttonColor ?? '#5C00CB')
		this.store.buttonTextColor.set(superActionConfig.buttonTextColor ?? '#ffffff')
		this.store.isClickShow.set(superActionConfig.isClickShow ?? false)
		this.store.isCompleteShow.set(superActionConfig.isCompleteShow ?? false)
		this.store.isPauseShow.set(superActionConfig.isPauseShow ?? false)
		this.store.isPopShow.set(superActionConfig.isPopShow ?? false)
		this.store.popTime.set(superActionConfig.popTime ?? 0)
		this.store.type.set(superActionConfig.type ?? 'text')
		this.store.popupTitle.set(superActionConfig.content?.popupTitle ?? '')
		this.store.description.set(superActionConfig.content?.description ?? '')
		this.store.actionText.set(superActionConfig.content?.actionText ?? 'Go now')
		this.store.actionUrl.set(superActionConfig.content?.actionUrl ?? '')
		this.store.actionHtml.set(superActionConfig.content?.actionHtml ?? '')
		this.store.setShoppable(superActionConfig.shoppable ?? null)
	}

	private normalizeConfig(superActionConfig: Partial<SuperActionConfig>): Partial<SuperActionConfig> {
		if (!this.isSubtitlePreview) {
			return superActionConfig
		}

		return applyPreviewDisabled(superActionConfig, PREVIEW_KEYS)
	}

	public openSuperAction(): void {
		if (this.isSubtitlePreview) {
			return
		}

		this.ensureSvelte()
		if (this.__svelte && this.__svelte.openLayer) {
			this.__svelte.openLayer(TriggerMethod.Unknown)
		}
	}

	public closeSuperAction(): void {
		if (this.__svelte && this.__svelte.closeLayer) {
			this.__svelte.closeLayer()
		}
	}

	public remove(): void {
		this.__svelte?.$destroy()
		this.__svelte = undefined
		this.host = undefined
	}

	private ensureSvelte() {
		if (this.__svelte || !this.host) {
			return
		}
		this.__svelte = new SuperActionSvelte({
			target: this.host.getRootElement(),
			props: {
				vodPlayer: this.host,
				plugin: this
			}
		})
	}
}
