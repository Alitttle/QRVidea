/*
 * @Date: 2024-04-01 22:56:09
 * @Description: hls 扩展
 */
import Hls, { type ErrorData } from 'hls.js';
import { get } from 'svelte/store'
import Codec from './codec'
import {
	applyHlsForwardBuffer,
	resolveHlsForwardBuffer,
	type HlsBufferTarget,
	type HlsForwardBuffer
} from './hls-buffer'
import { EVENT_SEND_QOS, EVENT_TRACK_SWITCHED } from '../event-types'
import type PlayerCore from '../player-core'

const ABR_LOG_PREFIX = '[HLS ABR]'
/** 没有网络信息时的起播估计，1.5 Mbps */
const DEFAULT_STARTUP_BPS = 1500 * 1000

type NetworkInfo = {
	downlink?: number
	saveData?: boolean
}

/**
 * 用浏览器上报的下行带宽做起播估计。
 * downlink 是粗略 Mbps，打七折并封顶 8 Mbps，避免第一片选得过高把起播拖住。
 */
function resolveStartupBandwidth(): number {
	if (typeof navigator === 'undefined') {
		return DEFAULT_STARTUP_BPS
	}
	const connection = (navigator as Navigator & { connection?: NetworkInfo }).connection
	if (!connection || connection.saveData) {
		return DEFAULT_STARTUP_BPS
	}
	const downlinkMbps = connection.downlink
	if (!downlinkMbps || !Number.isFinite(downlinkMbps) || downlinkMbps <= 0) {
		return DEFAULT_STARTUP_BPS
	}
	const bps = Math.round(downlinkMbps * 0.7 * 1000 * 1000)
	return Math.min(Math.max(bps, 400 * 1000), 8 * 1000 * 1000)
}

function formatKbps(bps?: number): string {
	if (!bps || !Number.isFinite(bps)) {
		return '-'
	}
	return `${Math.round(bps / 1000)} kbps`
}

function formatLevelLabel(hls: Hls, levelIndex: number): string {
	if (levelIndex < 0) {
		return 'auto'
	}
	const level = hls.levels[levelIndex]
	if (!level) {
		return `#${levelIndex}`
	}
	return `#${levelIndex} ${level.width}x${level.height} tag=${formatKbps(level.bitrate)} real=${formatKbps(level.realBitrate)}`
}

class HlsCodec extends Codec {
	public type = 'hls'
	private hls: Hls
	private core: PlayerCore
	private listeners: Array<() => void> = []
	private hasStartedLoad = false
	private debugAbr = false
	private lastRecoverAt = 0
	private recoverCount = 0
	private loadedPath = ''
	private raiseOnPlay?: () => void

	constructor(core: PlayerCore) {
		super()
		this.core = core
		this.debugAbr = !!core.playerOptions.debug
		const defaultLanguage = core.playerOptions.defaultLanguage
		const startupBuffer = this.resolveBuffer(core.getHlsBufferTarget())
		const startupBandwidth = resolveStartupBandwidth()
		this.hls = new Hls({
			// Vod `debug` 只开我们自己的 ABR 日志，不要打开 hls.js 内部 verbose
			debug: false,
			autoStartLoad: false,
			audioPreference: defaultLanguage ? { name: defaultLanguage } : undefined,
			// progressive 在部分流上会 abort 半截片再重拉，表现为 Network 一直刷 ts
			progressive: false,
			// testBandwidth 会先丢弃式拉最低档做探测。关掉后用 startLevel:-1 按估计带宽选起始档。
			testBandwidth: false,
			abrEwmaDefaultEstimate: startupBandwidth,
			abrEwmaDefaultEstimateMax: startupBandwidth,
			startLevel: -1,
			maxBufferLength: startupBuffer.maxBufferLength,
			maxMaxBufferLength: startupBuffer.maxMaxBufferLength,
			maxBufferSize: startupBuffer.maxBufferSize
		})
		const video = core.getVideoElement()
		if (!video) {
			throw new Error('HLS attach requires a bound video element')
		}
		if (video.getAttribute('src') && !video.src.startsWith('blob:')) {
			video.removeAttribute('src')
			video.load()
		}
		this.hls.attachMedia(video)
		if (this.debugAbr) {
			;(window as any).__kingswayHls = this.hls
			console.log(`${ABR_LOG_PREFIX} debug enabled, hls instance -> window.__kingswayHls`, {
				startupBandwidth: formatKbps(startupBandwidth)
			})
		}
		this.bindEvents()
	}

	private playingOverride(): Partial<HlsForwardBuffer> {
		const { hlsMaxBufferLength, hlsMaxMaxBufferLength } = this.core.playerOptions
		return {
			...(hlsMaxBufferLength != null ? { maxBufferLength: hlsMaxBufferLength } : {}),
			...(hlsMaxMaxBufferLength != null ? { maxMaxBufferLength: hlsMaxMaxBufferLength } : {})
		}
	}

	private resolveBuffer(target?: HlsBufferTarget): HlsForwardBuffer {
		return resolveHlsForwardBuffer(target ?? this.core.getHlsBufferTarget(), this.playingOverride())
	}

	setForwardBuffer(target: HlsBufferTarget) {
		applyHlsForwardBuffer(this.hls, this.resolveBuffer(target))
	}

	setVideoSource(path: string) {
		if (this.loadedPath === path && this.hasStartedLoad) {
			return
		}
		this.loadedPath = path
		this.hasStartedLoad = false
		this.hls.loadSource(path)
	}

	bindEvents() {
		this.listeners.push(this.listenErrorEvent())
		this.listeners.push(this.listenPlayRaise())
		if (this.debugAbr) {
			this.listeners.push(this.listenAbrDebug())
		}
	}

	listenPlayRaise() {
		const video = this.core.getVideoElement()
		if (!video) {
			return () => undefined
		}
		this.raiseOnPlay = () => {
			this.core.setHlsForwardBuffer('playing')
		}
		video.addEventListener('play', this.raiseOnPlay)
		video.addEventListener('playing', this.raiseOnPlay)
		return () => {
			if (!this.raiseOnPlay) {
				return
			}
			video.removeEventListener('play', this.raiseOnPlay)
			video.removeEventListener('playing', this.raiseOnPlay)
			this.raiseOnPlay = undefined
		}
	}

	listenAbrDebug() {
		const logManifest = (_event: string, _data: unknown) => {
			const levels = this.hls.levels.map((level, index) => ({
				index,
				width: level.width,
				height: level.height,
				tagBitrate: level.bitrate,
				url: level.url?.[0]
			}))
			console.log(`${ABR_LOG_PREFIX} MANIFEST_PARSED`, {
				levels,
				audioTracks: this.hls.audioTracks,
				startLevel: this.hls.startLevel,
				autoLevelEnabled: this.hls.autoLevelEnabled
			})
		}

		const logLevelSwitching = (_event: string, data: { level: number }) => {
			console.log(`${ABR_LOG_PREFIX} LEVEL_SWITCHING`, {
				to: formatLevelLabel(this.hls, data.level),
				currentLevel: formatLevelLabel(this.hls, this.hls.currentLevel),
				nextAutoLevel: formatLevelLabel(this.hls, this.hls.nextAutoLevel)
			})
		}

		const logLevelSwitched = (_event: string, data: { level: number }) => {
			console.log(`${ABR_LOG_PREFIX} LEVEL_SWITCHED`, {
				level: formatLevelLabel(this.hls, data.level),
				currentLevel: this.hls.currentLevel,
				nextAutoLevel: formatLevelLabel(this.hls, this.hls.nextAutoLevel),
				autoLevelEnabled: this.hls.autoLevelEnabled
			})
		}

		const logFragLoaded = (_event: string, data: any) => {
			if (data.frag?.type !== 'main') {
				return
			}
			const stats = data.stats
			if (!stats) {
				return
			}
			const loadMs = stats.tload - stats.trequest
			const kbps = loadMs > 0 ? Math.round((8 * stats.loaded) / loadMs) : 0
			console.log(`${ABR_LOG_PREFIX} FRAG_LOADED`, {
				sn: data.frag.sn,
				level: data.frag.level,
				levelLabel: formatLevelLabel(this.hls, data.frag.level),
				bitrateTest: data.frag.bitrateTest,
				bytes: stats.loaded,
				loadMs: Math.round(loadMs),
				measuredKbps: kbps,
				bwEstimate: formatKbps(stats.bwEstimate),
				url: data.frag.url,
				nextAutoLevel: formatLevelLabel(this.hls, this.hls.nextAutoLevel)
			})
		}

		const logFragBuffered = (_event: string, data: any) => {
			if (data.frag?.type !== 'main') {
				return
			}
			const video = this.core.getVideoElement()
			const bufferEnd = video?.buffered.length ? video.buffered.end(video.buffered.length - 1) : 0
			console.log(`${ABR_LOG_PREFIX} FRAG_BUFFERED`, {
				sn: data.frag.sn,
				levelLabel: formatLevelLabel(this.hls, data.frag.level),
				bitrateTest: data.frag.bitrateTest,
				bwEstimate: formatKbps(data.stats?.bwEstimate),
				bufferEnd: bufferEnd.toFixed(2),
				currentTime: video?.currentTime.toFixed(2),
				nextAutoLevel: formatLevelLabel(this.hls, this.hls.nextAutoLevel)
			})
		}

		this.hls.on(Hls.Events.MANIFEST_PARSED, logManifest)
		this.hls.on(Hls.Events.LEVEL_SWITCHING, logLevelSwitching)
		this.hls.on(Hls.Events.LEVEL_SWITCHED, logLevelSwitched)
		this.hls.on(Hls.Events.FRAG_LOADED, logFragLoaded)
		this.hls.on(Hls.Events.FRAG_BUFFERED, logFragBuffered)

		return () => {
			this.hls.off(Hls.Events.MANIFEST_PARSED, logManifest)
			this.hls.off(Hls.Events.LEVEL_SWITCHING, logLevelSwitching)
			this.hls.off(Hls.Events.LEVEL_SWITCHED, logLevelSwitched)
			this.hls.off(Hls.Events.FRAG_LOADED, logFragLoaded)
			this.hls.off(Hls.Events.FRAG_BUFFERED, logFragBuffered)
		}
	}

	listenErrorEvent() {
		const handleError = (event: unknown, data: ErrorData) => {
			// console.error('hlsjs error', event, data);
			const errorType = data.type

			// remark 区分具体错误和验证错误，待完善
			if (data.fatal) {
				switch (errorType) {
					case Hls.ErrorTypes.MEDIA_ERROR: {
						const now = Date.now()
						if (this.recoverCount < 3 && now - this.lastRecoverAt > 2000) {
							this.recoverCount += 1
							this.lastRecoverAt = now
							this.hls.recoverMediaError()
						}
						this.core.message({
							content: 'Media error',
							duration: 6
						})
						this.core.emitter.emit(EVENT_SEND_QOS, {
							message: 'HLS_MEDIA_ERROR'
						})
						break
					}
					case Hls.ErrorTypes.NETWORK_ERROR:
						if (get(this.core.store.source)) {
							this.core.message({
								content: 'Network error',
								duration: 6
							})
							this.core.emitter.emit(EVENT_SEND_QOS, {
								message: 'HLS_NETWORK_ERROR'
							})
						}

						break
					default:
						this.core.message({
							content: 'An unknown error occurred',
							duration: 6
						})
						this.core.emitter.emit(EVENT_SEND_QOS, {
							message: 'HLS_UNKNOWN_ERROR'
						})
						break
				}
			}

			this.core.emitter.emit('error', data as any)
		}

		const handleAudioTrackSwitched = () => {
			const audioTracks = this.getAudioTracks()
			const item = audioTracks[this.hls.audioTrack]
			if (item) {
				this.core.emitter.emit(EVENT_TRACK_SWITCHED)
			}
		}

		const startLoad = () => {
			if (this.hasStartedLoad) {
				return
			}
			this.hasStartedLoad = true
			this.hls.startLoad()
		}

		const selectDefaultAudioTrack = () => {
			const defaultLanguage = this.core.playerOptions.defaultLanguage
			if (!defaultLanguage) {
				return
			}

			const audioTracks = this.getAudioTracks()
			const index = audioTracks.findIndex((item) => item.name === defaultLanguage)
			if (index !== -1 && this.hls.audioTrack !== index) {
				this.hls.audioTrack = index
			}
		}

		const handleAudioTracksUpdated = () => {
			selectDefaultAudioTrack()
			startLoad()
		}

		const handleManifestParsed = () => {
			selectDefaultAudioTrack()
			startLoad()
		}

		this.hls.on(Hls.Events.ERROR, handleError)
		this.hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, handleAudioTrackSwitched)
		this.hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, handleAudioTracksUpdated)
		this.hls.on(Hls.Events.MANIFEST_PARSED, handleManifestParsed)

		return () => {
			this.hls.off(Hls.Events.ERROR, handleError)
			this.hls.off(Hls.Events.AUDIO_TRACK_SWITCHED, handleAudioTrackSwitched)
			this.hls.off(Hls.Events.AUDIO_TRACKS_UPDATED, handleAudioTracksUpdated)
			this.hls.off(Hls.Events.MANIFEST_PARSED, handleManifestParsed)
		}
	}

	switchTrack(name: string) {
		const audioTracks = this.getAudioTracks()
		const index = audioTracks.findIndex((item) => item.name === name)
		if (index !== -1 && this.hls.audioTrack !== index) {
			this.hls.audioTrack = index
		} else {
			this.core.emitter.emit(EVENT_TRACK_SWITCHED)
		}
	}

	getAudioTracks() {
		return this.hls.audioTracks
	}

	destroy() {
		this.listeners.forEach((fn) => fn())
		this.listeners = []
		this.raiseOnPlay = undefined
		try {
			this.hls.detachMedia()
			this.hls.destroy()
		} catch {
			// hls.js 在未 attach 或已销毁时可能抛错，忽略以保证实例可重入
		}
	}
}

export default HlsCodec
