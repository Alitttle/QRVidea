/**
 * 时间相关常量
 * 解决代码中的魔法数字问题
 */
export const TIMING = {
	/** 播放器调整大小延迟（毫秒） */
	PLAYER_RESIZE_DELAY: 50,
	/** DOM 更新延迟（毫秒） */
	DOM_UPDATE_DELAY: 0,
	/** 播放器迁移延迟（毫秒） */
	PLAYER_MIGRATION_DELAY: 100,
	/** VodPlayer 加载超时时间（毫秒） */
	VOD_PLAYER_LOAD_TIMEOUT: 10000,
	/** VodPlayer 检查间隔（毫秒） */
	VOD_PLAYER_CHECK_INTERVAL: 50,
	/** 防抖延迟（毫秒） */
	DEBOUNCE_DELAY: 100,
	/** 延迟加载延迟（毫秒） */
	LAZY_LOAD_DELAY: 100,
	/** Intersection Observer rootMargin（像素） */
	INTERSECTION_ROOT_MARGIN: 50
} as const

