/** 判断父容器是否已存在播放器 */
export function isInitPlayer(elem: Element) {
	const children = elem.querySelector('.kplayer, .kplayer-popover-placeholder')

	// 部分建站工具会在服务端渲染阶段创建播放器，并返回到客户端
	// 此时容器已有播放器元素，但这些元素都是不可信任的，需要移除掉
	if (children && !(children as HTMLElement & { __kingswayTrusted?: boolean }).__kingswayTrusted) {
		children.remove()
		return false
	}

	return !!children
}
