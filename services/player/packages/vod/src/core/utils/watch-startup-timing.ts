/** Local DevTools diagnostics. Keep signed media URLs out of the emitted data. */
export function recordWatchStartup(video: HTMLVideoElement, source: string): void {
	let sourceUrl: URL
	try {
		sourceUrl = new URL(source, window.location.href)
	} catch {
		return
	}
	if (!['http:', 'https:'].includes(sourceUrl.protocol)) return
	const sourceReady = performance.now()
	const mediaDirectory = new URL('./', sourceUrl).href
	const abort = new AbortController()
	let frameCallback: number | undefined
	const timeout = window.setTimeout(cleanup, 60_000)

	function cleanup() {
		abort.abort()
		window.clearTimeout(timeout)
		if (frameCallback !== undefined) video.cancelVideoFrameCallback?.(frameCallback)
	}

	function finish(firstFrame: boolean) {
		const end = performance.now()
		const lastMark = (name: string) => {
			const entries = performance.getEntriesByName(name, 'mark')
			return entries[entries.length - 1]?.startTime
		}
		const click = lastMark('qrveo:watch-play-click')
		const playerLoaded = lastMark('qrveo:watch-player-loaded')
		const start = click !== undefined && click <= end ? click : sourceReady
		const relative = (time?: number) => time === undefined ? null : Math.round(time - start)
		const resources = (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
			.filter(entry => entry.startTime >= sourceReady && entry.name.startsWith(mediaDirectory))
		const playlist = resources.find(entry => entry.name === sourceUrl.href && /\.m3u8$/i.test(sourceUrl.pathname))
		const segment = resources.find(entry => /\.(?:ts|m4s|mp4|aac)(?:[?#]|$)/i.test(entry.name))
		performance.measure('qrveo:watch-startup', {
			start,
			end,
			detail: {
				fromClick: click !== undefined,
				playerLoadedMs: relative(playerLoaded),
				sourceReadyMs: relative(sourceReady),
				playlistRequestMs: relative(playlist?.startTime),
				playlistReadyMs: relative(playlist?.responseEnd),
				firstSegmentRequestMs: relative(segment?.startTime),
				firstSegmentReadyMs: relative(segment?.responseEnd),
				firstSegmentBytes: segment?.encodedBodySize || null,
				firstFrameMs: firstFrame ? relative(end) : null,
				playingMs: firstFrame ? null : relative(end),
			},
		})
		cleanup()
	}

	video.addEventListener('playing', () => {
		if (typeof video.requestVideoFrameCallback === 'function') {
			frameCallback = video.requestVideoFrameCallback(() => finish(true))
		} else {
			finish(false)
		}
	}, { once: true, signal: abort.signal })
	video.addEventListener('error', cleanup, { once: true, signal: abort.signal })
}
