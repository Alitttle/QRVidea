/** 播放控制委托：不改公开方法签名，Core 只转发到这里。 */

export function playThroughPlayer(params: {
	player?: {
		play: () => unknown
		pause: () => void
	}
	blocked: boolean
	showControl: () => void
}) {
	if (params.blocked) {
		return
	}

	try {
		const playResult = params.player?.play()
		if (playResult && typeof (playResult as Promise<void>).catch === 'function') {
			;(playResult as Promise<void>).catch(() => {
				params.player?.pause()
				params.showControl()
			})
		}
	} catch {
		params.player?.pause()
		params.showControl()
	}
}

export function pauseThroughPlayer(player?: { pause: () => void }) {
	player?.pause()
}
