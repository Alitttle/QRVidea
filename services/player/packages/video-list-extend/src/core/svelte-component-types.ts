/**
 * Svelte 组件实例类型定义
 * 用于类型安全地访问组件导出的方法
 */
export interface SvelteComponentWithMethods {
	$set: (props: Record<string, any>) => void
	$destroy: () => void
	playVideo?: (index: number) => void
	pauseVideo?: () => void
}

/**
 * 类型守卫：检查组件是否有 playVideo 方法
 */
export function hasPlayVideoMethod(
	component: any
): component is SvelteComponentWithMethods & { playVideo: (index: number) => void } {
	return (
		component &&
		typeof component.playVideo === 'function'
	)
}

/**
 * 类型守卫：检查组件是否有 pauseVideo 方法
 */
export function hasPauseVideoMethod(
	component: any
): component is SvelteComponentWithMethods & { pauseVideo: () => void } {
	return (
		component &&
		typeof component.pauseVideo === 'function'
	)
}

