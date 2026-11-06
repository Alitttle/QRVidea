type PlayerInstance = {
	on?: (event: string, handler: () => void) => void
	off?: (event: string, handler: () => void) => void
	play?: () => void
}

/**
 * 管理单个播放器的加载状态与 canplay 监听
 * - 负责注册/注销 canplay 事件
 * - 负责设置静音、触发播放等副作用，由调用方通过回调注入
 */
export function createVideoLoadState(
	setReady: (ready: boolean) => void,
	options: {
		onReadyPlay: (player: PlayerInstance) => void
		shouldAutoplay: () => boolean
		getVideoElement: () => HTMLVideoElement | null
	}
) {
	let currentPlayer: PlayerInstance | null = null
	let canplayHandler: (() => void) | null = null

	const cleanup = () => {
		if (currentPlayer && canplayHandler) {
			currentPlayer.off?.('canplay', canplayHandler)
		}
		currentPlayer = null
		canplayHandler = null
	}

	const setupPlayerListeners = (player: PlayerInstance) => {
		// 清理旧的监听器
		cleanup()

		currentPlayer = player
		setReady(false)

		canplayHandler = () => {
			if (!options.shouldAutoplay()) {
				return
			}
			setReady(true)
			options.onReadyPlay(player)
		}

		const videoElement = options.getVideoElement()
		if (videoElement && videoElement.readyState >= 3) {
			// readyState >= HAVE_FUTURE_DATA，可直接播放
			canplayHandler()
		} else {
			player.on?.('canplay', canplayHandler)
		}
	}

	const reset = () => {
		setReady(false)
		cleanup()
	}

	return {
		setupPlayerListeners,
		reset,
		cleanup
	}
}
