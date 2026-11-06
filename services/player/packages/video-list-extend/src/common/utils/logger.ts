/**
 * 统一日志工具
 * 根据环境控制日志输出，生产环境不输出 debug 日志
 */

const meta = import.meta as any
const isDev = meta?.env?.DEV || meta?.env?.MODE === 'development'

export interface Logger {
	log: (...args: any[]) => void
	warn: (...args: any[]) => void
	error: (...args: any[]) => void
	info: (...args: any[]) => void
	debug: (...args: any[]) => void
}

/**
 * 创建带前缀的日志函数
 */
function createLogger(prefix: string): Logger {
	return {
		log: (...args: any[]) => {
			if (isDev) {
				console.log(`[${prefix}]`, ...args)
			}
		},
		warn: (...args: any[]) => {
			if (isDev) {
				console.warn(`[${prefix}]`, ...args)
			}
		},
		error: (...args: any[]) => {
			// error 始终输出，但生产环境不输出堆栈
			if (isDev) {
				console.error(`[${prefix}]`, ...args)
			} else {
				console.error(
					`[${prefix}]`,
					args.map((arg) => (arg instanceof Error ? arg.message : String(arg)))
				)
			}
		},
		info: (...args: any[]) => {
			if (isDev) {
				console.info(`[${prefix}]`, ...args)
			}
		},
		debug: (...args: any[]) => {
			if (isDev && meta?.env?.VITE_DEBUG === 'true') {
				console.debug(`[${prefix}]`, ...args)
			}
		}
	}
}

// 默认日志实例
export const logger = createLogger('VideoListExtend')

// 导出创建函数，方便各模块创建自己的日志实例
export { createLogger }
