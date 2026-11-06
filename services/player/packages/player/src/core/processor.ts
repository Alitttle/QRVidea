/*
 * @Date: 2024-02-28 17:04:53
 * @Description: 处理器
 */
import { formatSize } from '@packages/utils/js'
import type { PreloadType } from '@player/types/player'
import type { RequiredWidthOrHeight } from '@player/types/processor'
import isBoolean from 'lodash-es/isBoolean'
import isNil from 'lodash-es/isNil'
import isNumber from 'lodash-es/isNumber'
import isString from 'lodash-es/isString'
import { get } from 'svelte/store'
import { microCommands } from './commands'
import type PlayerCore from './player-core'

class Processor {
	private readonly core: PlayerCore
	constructor(core: PlayerCore) {
		this.core = core
	}

	/**
	 * @description: 设置当前播放时间
	 * @param {number} value 当前秒数
	 * @return {void}
	 */
	setCurrentTimeCommand(value: number) {
		if (!isNumber(value)) {
			throw new Error('currentTime must be number')
		}
		const target = this.core.getVideoElement()
		if (!target) return
		// remark 因为 currentTime 初始化时可能会执行一次，因此放在这里记录
		if (get(this.core.store.isFirstPlay)) {
			this.core.store.isFirstPlay.set(false)
		}
		this.core.store.currentTime.set(value)
		target.currentTime = value
	}

	/**
	 * @description: 播放视频
	 * @return {void}
	 */
	playCommand() {
		const target = this.core.getVideoElement()
		if (target && (target.paused || get(this.core.store.isPaused))) {
			return microCommands.play(target)
		}
	}

	/**
	 * @description: 暂停视频
	 * @return {void}
	 */
	pauseCommand() {
		const target = this.core.getVideoElement()
		if (target && (!target.paused || !get(this.core.store.isPaused))) {
			microCommands.pause(target)
		}
	}

	/**
	 * @description: 切换播放
	 * @return {void}
	 */
	//
	togglePlayCommand() {
		const target = this.core.getVideoElement()
		const paused = target ? target.paused : get(this.core.store.isPaused)
		if (paused) {
			this.playCommand()
		} else {
			this.pauseCommand()
		}
	}

	/**
	 * @description: 设置音量
	 * @param {number} value 音量 0-1
	 * @return {void}
	 */
	setVolumeCommand(value: number) {
		if (!isNumber(value)) {
			throw new Error('volume must be number')
		}
		const target = this.core.getVideoElement()
		if (!target) return
		microCommands.setVolume(target, value)
		microCommands.setMuted(target, value === 0)
	}

	/**
	 * @description: 设置循环播放
	 * @param {boolean} value
	 * @return {void}
	 */
	setLoopCommand(value: boolean) {
		if (!isBoolean(value)) {
			throw new Error('loop must be boolean')
		}
		const target = this.core.getVideoElement()
		if (!target) return
		microCommands.setLoop(target, value)
		this.core.store.loop.set(value)
	}

	/**
	 * @description: 设置静音
	 * @param {boolean} value
	 * @return {void}
	 */
	setMutedCommand(value: boolean) {
		if (!isBoolean(value)) {
			throw new Error('muted must be boolean')
		}
		const target = this.core.getVideoElement()
		if (!target) return
		microCommands.setMuted(target, value)
	}

	/**
	 * @description: 切换静音
	 * @return {void}
	 */
	toggleMutedCommand() {
		const isMuted = get(this.core.store.muted)
		this.setMutedCommand(!isMuted)
	}

	/**
	 * @description: 设置海报
	 * @param {string} value 图片地址
	 * @return {void}
	 */
	setPosterCommand(value: string) {
		if (!isString(value)) {
			throw new Error('poster must be string')
		}
		this.core.store.poster.set(value)
		// 同步到 <video> 原生 poster 属性：让浏览器把封面当作 video 元素的首帧尽早绘制，
		// 使 LCP 锚定到封面（早），而非等待解码后的视频首帧（慢）。
		const target = this.core.getVideoElement()
		if (target) {
			microCommands.setPoster(target, value)
		}
	}

	/**
	 * @description: 设置视频链接
	 * @param {string} value 视频地址
	 * @return {void}
	 */
	setVideoSourceCommand(value: string) {
		if (!isString(value)) {
			throw new Error('video source must be string')
		}
		const target = this.core.getVideoElement()
		if (!target) return
		microCommands.setVideoSource(target, value)
		this.core.store.source.set(value)
	}

	/**
	 * @description: 设置自动播放
	 * @param {boolean} value
	 * @return {void}
	 */
	setAutoplayCommand(value: boolean) {
		if (!isBoolean(value)) {
			throw new Error('autoplay must be boolean')
		}
		const target = this.core.getVideoElement()
		if (!target) return
		microCommands.setAutoplay(target, value)
		this.core.store.autoplay.set(value)
	}

	/**
	 * @description: 进入画中画模式
	 * @return {void}
	 */
	requestPictureInPictureCommand() {
		const target = this.core.getVideoElement()
		if (!target) return
		microCommands.enterPictureInPicture(target)
	}

	/**
	 * @description: 离开画中画模式
	 * @return {void}
	 */
	exitPictureInPictureCommand() {
		microCommands.exitPictureInPicture()
	}

	/**
	 * @description: 画中画切换
	 * @return {void}
	 */
	togglePictureInPictureCommand() {
		const pip = get(this.core.store.isPictureInPicture)
		if (pip) {
			this.exitPictureInPictureCommand()
		} else {
			this.requestPictureInPictureCommand()
		}
	}

	/**
	 * @description: 进入全屏模式
	 * @return {void}
	 */
	requestFullscreenCommand() {
		// remark: 后续可能提示给用户，"请初始化完毕再调用" 以获得更好的体验
		const fullscreenTarget = this.core.getFullscreenElement()
		const videoTarget = this.core.getVideoElement()
		if (!fullscreenTarget || !videoTarget) return
		return microCommands.enterFullscreen(fullscreenTarget, videoTarget)
	}

	/**
	 * @description: 退出全屏模式
	 * @return {void}
	 */
	exitFullscreenCommand() {
		return microCommands.exitFullscreen()
	}

	/**
	 * @description: 切换全屏命令
	 * @return {void}
	 */
	toggleFullScreenCommand() {
		const fullscreen = get(this.core.store.isFullscreen)
		if (fullscreen) {
			return this.exitFullscreenCommand()
		} else {
			return this.requestFullscreenCommand()
		}
	}

	/**
	 * @description: 设置播放器尺寸
	 * @param {RequiredWidthOrHeight} value { width, height }
	 * @return {void}
	 */
	setPlayerSizeCommand(value: RequiredWidthOrHeight) {
		const { width: w, height: h } = value

		if (!isNil(w)) {
			this.core.store.width.set(formatSize(w!))
		}

		if (!isNil(h)) {
			this.core.store.height.set(formatSize(h!))
		}
	}

	/**
	 * @description: 设置播放倍速
	 * @param {number} value 倍速
	 * @return {void}
	 */
	setPlaybackRateCommand(value: number) {
		if (!isNumber(value)) {
			throw new Error('playbackRate must be number')
		}
		microCommands.setPlaybackRate(this.core.getVideoElement()!, value)
	}

	/**
	 * @description: 设置预加载
	 * @param {PreloadType} value
	 * @return {void}
	 */
	setPreloadCommand(value: PreloadType) {
		const videoElement = this.core.getVideoElement()
		if (videoElement) {
			videoElement.preload = value
		}
		this.core.store.preload.set(value)
	}
}

export default Processor
