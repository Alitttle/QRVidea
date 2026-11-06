import type VodPlayerCore from '@/core/vod-player-core'
import { TriggerMethod } from '@/interface'
import { type PlayerEvent } from '@kingsway/player'
import { onDestroy } from 'svelte'
import { get, writable, type Writable } from 'svelte/store'

export interface PlayerTriggerOptions {
	/** 参数是否足够 */
	isEnoughParams?: boolean
	/** 事件 */
	event: keyof PlayerEvent
	/** 触发开关 */
	triggerEnabled?: Writable<boolean>
	/** 当为 timeupdate 时的触发时间 */
	triggerTime?: Writable<number>
	/** 暂停回调 */
	callback: () => unknown
}

/**
 * 播放器触发 hook
 * @param vodPlayer
 * @param options
 */
export const usePlayerTrigger = (vodPlayer: VodPlayerCore, options: PlayerTriggerOptions) => {
	const { event, triggerEnabled, triggerTime, isEnoughParams = true } = options

	if (!isEnoughParams) {
		return
	}

	let isListened = false

	/** 上一次 callback 的播放时间 */
	let prevCallbackCurrentTime: number | undefined

	function onPlayerEvent() {
		let canCallback = true

		if (event === 'timeupdate') {
			vodPlayer.player!.core.emitter.emit('autoTrigger')
			vodPlayer.player!.core.emitter.emit('loopTrigger')
		}
		if (event === 'timeupdate' && triggerTime) {
			/** 原本逻辑 */
			const currentTime = vodPlayer.currentTime
			const triggerTimeVal = get(triggerTime)
			const min = triggerTimeVal
			const max = triggerTimeVal + 1

			// 如果播放的时间小于触发时间，则去除历史记录
			if (currentTime <= triggerTimeVal) {
				prevCallbackCurrentTime = undefined
			}

			// 是否接近上一次回调时间
			const isNearPrev =
				typeof prevCallbackCurrentTime === 'number' && currentTime - prevCallbackCurrentTime < 1

			if (currentTime >= min && currentTime < max && !isNearPrev) {
				canCallback = true
				prevCallbackCurrentTime = currentTime
			} else {
				canCallback = false
			}
		}

		if (canCallback) {
			options.callback && options.callback()
		}
	}

	/** 监听事件 */
	function listenEvent() {
		if (isListened) {
			return
		}
		isListened = true
		vodPlayer.player?.on(event, onPlayerEvent)
	}

	/** 移除事件监听 */
	function unlistenEvent() {
		if (!isListened) {
			return
		}
		isListened = false
		vodPlayer.player?.off(event, onPlayerEvent)
	}

	if (triggerEnabled) {
		if (event === 'ended') {
			// 如果需要监听播放结束事件, 通过 loop setter 方法设置循环属性为 false, 因为loop模式和ended事件冲突
			vodPlayer.player!.loop = false
		}
		const unsubscribe = triggerEnabled.subscribe((value) => {
			if (value) {
				listenEvent()
			} else {
				unlistenEvent()
			}
		})
		onDestroy(() => {
			unsubscribe()
		})
	} else {
		listenEvent()
	}

	onDestroy(() => {
		unlistenEvent()
	})
}

const isEnoughParams = (options: {
	[key: string]: boolean | number | Writable<boolean> | Writable<number> | undefined
}) => {
	return Object.values(options).every((value) => value !== undefined)
}

/**
 * 交互触发 hook
 */
export const useInteractiveTrigger = (options: {
	vodPlayer: VodPlayerCore
	isPauseShow?: Writable<boolean>
	isCompleteShow?: Writable<boolean>
	isPopShow?: Writable<boolean>
	popTime?: Writable<number>
	isAutoShow?: Writable<boolean>
	autoShowTime?: Writable<number>
	isLoopShow?: Writable<boolean>
	loopShowTime?: Writable<number>
	/** 弹层是否独立, 即播放时是否要关闭弹层 */
	layerIsIndependent?: boolean
	triggerIntercept?: (triggerMethod: TriggerMethod) => boolean
}) => {
	const {
		vodPlayer,
		isPauseShow,
		isCompleteShow,
		isPopShow,
		popTime,
		isAutoShow,
		autoShowTime,
		isLoopShow,
		loopShowTime,
		layerIsIndependent = false
	} = options

	/** 是否显示弹层 */
	const showLayer = writable(false)

	const currentTriggerMethod = writable(TriggerMethod.Unknown)

	/**
	 * 打开弹层
	 * @param triggerMethod 触发方式
	 */
	function openLayer(triggerMethod: TriggerMethod) {
		// 处理调用 hook 参数的触发拦截
		if (options.triggerIntercept) {
			const intercept = options.triggerIntercept(triggerMethod)
			if (!intercept) {
				return
			}
		}

		// 处理播放器实例化参数的触发拦截
		if (vodPlayer.playerOptions?.triggerIntercept) {
			const intercept = vodPlayer.playerOptions.triggerIntercept(triggerMethod)
			if (!intercept) {
				return
			}
		}

		currentTriggerMethod.set(triggerMethod)
		showLayer.set(true)
	}

	function closeLayer() {
		showLayer.set(false)
	}

	// 当视频播放时关闭弹层
	usePlayerTrigger(vodPlayer, {
		isEnoughParams: true,
		event: 'play',
		callback: () => {
			if (!layerIsIndependent) {
				closeLayer()
			}
		}
	})

	// 主动暂停触发
	usePlayerTrigger(vodPlayer, {
		isEnoughParams: isEnoughParams({ isPauseShow }),
		triggerEnabled: isPauseShow,
		event: 'forwardlyPause',
		callback: () => {
			openLayer(TriggerMethod.Pause)
		}
	})

	// 结束时触发
	usePlayerTrigger(vodPlayer, {
		isEnoughParams: isEnoughParams({
			isCompleteShow
		}),
		triggerEnabled: isCompleteShow,
		event: 'ended',
		callback: () => {
			openLayer(TriggerMethod.Ended)
		}
	})

	// 指定时间触发
	usePlayerTrigger(vodPlayer, {
		isEnoughParams: isEnoughParams({ isPopShow, popTime }),
		triggerEnabled: isPopShow,
		event: 'timeupdate',
		triggerTime: popTime,
		callback: () => {
			// 移动端切换语言时会重新出发播放，此时如果配置了 0 秒弹出就会触发显示
			if (vodPlayer.isSwitchLanguageing) {
				return
			}

			openLayer(TriggerMethod.Time)
		}
	})

	// 自动弹出
	if (isAutoShow && autoShowTime) {
		// 是否已经触发过
		let autoShowed = false
		const lastAutoTime = Date.now()
		usePlayerTrigger(vodPlayer, {
			isEnoughParams: isEnoughParams({ isAutoShow, autoShowTime }),
			triggerEnabled: isAutoShow,
			triggerTime: autoShowTime,
			event: 'autoTrigger',
			callback: () => {
				if (
					!autoShowed &&
					!get(showLayer) &&
					Date.now() - lastAutoTime >= get(autoShowTime) * 1000
				) {
					openLayer(TriggerMethod.Auto)
					autoShowed = true
				}
			}
		})
	}

	// 循环弹出
	if (isLoopShow && loopShowTime) {
		// 上次触发的事件
		let lastLoopTime = Date.now()
		usePlayerTrigger(vodPlayer, {
			isEnoughParams: isEnoughParams({ isLoopShow, loopShowTime }),
			triggerEnabled: isLoopShow,
			triggerTime: loopShowTime,
			event: 'loopTrigger',
			callback: () => {
				if (Date.now() - lastLoopTime >= get(loopShowTime) * 1000) {
					// 弹层目前没有展示
					if (!get(showLayer)) {
						openLayer(TriggerMethod.Loop)
					}
					lastLoopTime = Date.now()
				}
			}
		})
	}

	return {
		showLayer,
		openLayer,
		closeLayer,
		currentTriggerMethod
	}
}
