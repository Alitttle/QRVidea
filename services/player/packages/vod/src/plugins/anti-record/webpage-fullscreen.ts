export const WEB_PAGE_FULLSCREEN_CLASS = 'kwplayer-webpage-fullscreen'

export function toggleWebPageFullscreen(
	root: HTMLElement,
	setFullscreen: (value: boolean) => void
): boolean {
	const next = !root.classList.contains(WEB_PAGE_FULLSCREEN_CLASS)
	root.classList.toggle(WEB_PAGE_FULLSCREEN_CLASS, next)
	setFullscreen(next)
	return next
}

export function exitWebPageFullscreen(
	root: HTMLElement,
	setFullscreen: (value: boolean) => void
) {
	if (!root.classList.contains(WEB_PAGE_FULLSCREEN_CLASS)) {
		return
	}
	root.classList.remove(WEB_PAGE_FULLSCREEN_CLASS)
	setFullscreen(false)
}
