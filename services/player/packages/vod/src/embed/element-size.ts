/** 宿主页面可能还没完成布局，优先结合 clientRect 兜底读取尺寸 */
export function getEmbedElementSize(elem: Element) {
	const htmlElem = elem as HTMLElement
	const rect = htmlElem.getBoundingClientRect()

	return {
		width: htmlElem.clientWidth || rect.width,
		height: htmlElem.clientHeight || rect.height
	}
}

/** 只有宽高都大于 0，才认为当前容器尺寸已经稳定可用 */
export function hasValidEmbedSize(elem: Element) {
	const { width, height } = getEmbedElementSize(elem)
	return width > 0 && height > 0
}

/** data-width 是明确像素值时，可直接创建，不必等待真实布局宽度 */
export function getPixelWidth(width: string) {
	const match = width.trim().match(/^(\d+(?:\.\d+)?)px$/i)
	if (!match) {
		return null
	}

	const value = Number(match[1])
	return Number.isFinite(value) && value > 0 ? value : null
}

/** 百分比宽度依赖父级布局，优先走占位+监听流程 */
export function shouldWaitEmbedWidth(width: string) {
	return width.trim().endsWith('%')
}
