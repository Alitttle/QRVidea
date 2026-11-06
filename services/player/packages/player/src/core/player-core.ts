/* eslint-disable @typescript-eslint/ban-types */
/*
 * @Date: 2024-02-26 17:54:54
 * @Description: 播放器核心
 */
import mitt from 'mitt'
import {
	validateOptions,
	type PlayerOptions,
	type ValidatedPlayerOptions
} from '@player/core/options'
import { createMessage, createToast } from '@player/components'
import { getNode, isMobile } from '@packages/utils/js'
import type { Codec } from '@player/core/codec/codec'
import OriginalCodec from '@player/core/codec/original'
import { type Plugin } from '@player/core/plugins'
import type { PreloadType } from '@player/types/player'
import EventListener from './event-listener'
import { createPlayerstore, type PlayerStore, type ShellAppearance } from './store'
import { EVENT_SEND_QOS, type InnerEvent, type PlayerEvent } from './event-types'
import Processor from './processor'
import App from '@player/template/App.svelte'
import { version } from '../../package.json'
import { getVideoStore } from './video-elem-store'
import { loadHlsCodec } from '@player/core/codec/hls-loader'
import { resolveVideoPathKind } from '@player/core/codec/registry'
import type { HlsBufferTarget } from '@player/core/codec/hls-buffer'
import { get } from 'svelte/store'

class PlayerCore {
	/** 播放器组件 */
	private app?: App
	/** 视频元素 */
	private videoRef: HTMLVideoElement | null = null
	private destroyed = false
	private videoBoundWaiters: Array<() => void> = []
	private readonly readyCallback?: Function
	/** 播放器版本 */
	readonly version: string
	codec?: Codec
	/** 是否已经启用增强播放器 */
	enableExpandVideo = false
	/** 是否初始化完成，如果后续UI层需要响应则移动到store(暂时无用) */
	initialized = false
	/** 用户播放器配置（尽量不要修改到里面的值） */
	playerOptions: ValidatedPlayerOptions
	/** 用户绑定事件 */
	emitter = mitt<PlayerEvent>()
	/** 用于内部通讯 */
	innerEmitter = mitt<InnerEvent>()
	/** 命令处理器 */
	processor: Processor
	/** 事件监听器 */
	eventListener: EventListener
	/** 插件 */
	plugins: Array<Plugin> = []
	store: PlayerStore
	/** message toast */
	message: ReturnType<typeof createMessage>
	/** toast */
	toast: ReturnType<typeof createToast>
	private hlsBufferTarget: HlsBufferTarget = 'startup'

	constructor(domNode: string | Element, options: PlayerOptions = {}, callback?: Function) {
		this.version = version
		this.readyCallback = callback

		this.playerOptions = validateOptions(options)
		const shell = options as PlayerOptions & ShellAppearance
		this.store = createPlayerstore({
			...this.playerOptions,
			showPlayIcon: shell.showPlayIcon,
			embedBackground: shell.embedBackground
		})

		this.processor = new Processor(this)
		this.eventListener = new EventListener(this)
		this.mount(domNode)

		this.message = createMessage(this.getRootElement()!)
		this.toast = createToast(this.getRootElement()!)
		this.init()
	}

	/**
	 * @description: 初始化播放器
	 * @return {void}
	 */
	private async init() {
		const opts = this.playerOptions
		// this.playerOptions = opts

		try {
			await this.whenVideoBound()
			if (this.destroyed) {
				return
			}
			this.processor.setPlayerSizeCommand({ width: opts.width!, height: opts.height! })
			this.codec = new OriginalCodec(this)
			await this.resolveVideoPath(opts.source!)
			if (this.destroyed) {
				return
			}
			this.processor.setPosterCommand(opts.poster!)
			this.processor.setAutoplayCommand(opts.autoplay!)

			this.processor.setVolumeCommand(opts.volume!)
			this.processor.setMutedCommand(opts.muted!)
			this.processor.setLoopCommand(opts.loop!)
			this.processor.setPreloadCommand(opts.preload! as PreloadType)

			// 安装插件
			this.plugins.forEach((plugin) => plugin.install(this))

			this.initialized = true
			this.readyCallback?.()
		} catch (e) {
			const error = e as Error

			console.error('Initialization error.', error)
			this.emitter.emit(EVENT_SEND_QOS, {
				message: `Initialization error: ${error.message}`
			})
		}
	}

	get renderIsMobile() {
		return get(this.store.layoutIsMobile)
	}

	setForceMobile(value?: boolean) {
		if (value === undefined) {
			delete this.playerOptions.forceMobile
		} else {
			this.playerOptions.forceMobile = value
		}
		this.store.layoutIsMobile.set(value ?? isMobile)
	}

	/**
	 * @description: 挂载 video 应用
	 * @param {string | Element} domNode
	 * @return {App}
	 */
	mount(domNode: string | Element) {
		const target = getNode(domNode)
		if (!target) {
			throw new Error(`Core Container only supports string type or element. ${domNode}-${target}`)
		}
		this.app = new App({
			target,
			props: {
				core: this
			}
			// accessors: true,
		})

		return this.app
	}

	/**
	 * @description: 删除 video 应用
	 * @return {void}
	 */
	destroy() {
		if (this.destroyed) {
			return
		}
		this.destroyed = true
		this.flushVideoBoundWaiters()
		const videoToRelease = this.videoRef
		this.eventListener.destroy()
		this.codec?.destroy()
		this.codec = undefined
		this.expandVideoPromise = undefined
		this.innerEmitter.all.clear()
		this.app?.$destroy()
		this.app = undefined

		this.unbindVideoElement()

		if (videoToRelease) {
			getVideoStore().releaseVideoElem(videoToRelease)
		}
	}

	/**
	 * @description: 返回根元素
	 * @return {Element|null}
	 */
	getRootElement(): Element | null {
		if (!this.app) return null
		return this.app.$$.root.querySelector(':scope > .kplayer') || this.app.playerRef
	}

	getFullscreenElement(): Element | null {
		if (this.playerOptions.getFullscreenElement) {
			const target = this.playerOptions.getFullscreenElement()
			if (target) {
				return target
			}
		}
		return this.getRootElement()
	}

	/**
	 * @description: 返回绑定的视频元素
	 * @return {HTMLElement|null}
	 */
	getVideoElement() {
		return this.videoRef
	}

	/**
	 * @description: 绑定视频元素
	 * @param {HTMLVideoElement} target
	 * @return {void}
	 */
	bindVideoElement(target: HTMLVideoElement) {
		this.videoRef = target
		this.eventListener.bindlisteners()
		this.flushVideoBoundWaiters()
	}

	private whenVideoBound(): Promise<void> {
		if (this.videoRef || this.destroyed) {
			return Promise.resolve()
		}
		return new Promise((resolve) => {
			this.videoBoundWaiters.push(resolve)
		})
	}

	private flushVideoBoundWaiters() {
		if (!this.videoBoundWaiters.length) {
			return
		}
		const waiters = this.videoBoundWaiters
		this.videoBoundWaiters = []
		waiters.forEach((fn) => fn())
	}

	/**
	 * @description: 解绑视频元素
	 * @return {void}
	 */
	unbindVideoElement() {
		this.videoRef = null
	}

	/**
	 * remark 后续需要优化，最好的方式是根据支持程度来动态加强video标签
	 * @description: 解析视频路径，如果是m3u8则使用hls.js解析，否则直接设置src属性。
	 * @param {string} path 视频路径
	 * @return {void}
	 */
	private expandVideoPromise?: Promise<void>

	async resolveVideoPath(path: string) {
		if (!path || this.destroyed) {
			return
		}
		await this.whenVideoBound()
		if (this.destroyed) {
			return
		}

		const kind = resolveVideoPathKind(path, this.getVideoElement())
		if (kind === 'mse-hls') {
			if (!this.enableExpandVideo) {
				await this.expandVideo()
			}
			if (this.destroyed || !this.enableExpandVideo) {
				return
			}
			this.codec?.setVideoSource(path)
			return
		}

		if (this.enableExpandVideo) {
			this.codec?.destroy()
			this.enableExpandVideo = false
			this.expandVideoPromise = undefined
			this.store.isPaused.set(true)
			this.codec = new OriginalCodec(this)
		}
		this.codec?.setVideoSource(path)
	}

	switchTrack(name: string, url: string) {
		this.codec?.switchTrack(name, url)
	}

	getHlsBufferTarget() {
		return this.hlsBufferTarget
	}

	setHlsForwardBuffer(target: HlsBufferTarget) {
		this.hlsBufferTarget = target
		this.codec?.setForwardBuffer(target)
	}

	async expandVideo() {
		if (this.enableExpandVideo) {
			return
		}
		if (this.expandVideoPromise) {
			return this.expandVideoPromise
		}

		this.expandVideoPromise = (async () => {
			const HlsCodec = await loadHlsCodec()
			await this.whenVideoBound()
			if (this.destroyed || this.enableExpandVideo) {
				return
			}
			this.codec = new HlsCodec(this)
			this.enableExpandVideo = true
		})()

		try {
			await this.expandVideoPromise
		} catch (error) {
			this.expandVideoPromise = undefined
			throw error
		}
	}
}

export default PlayerCore
