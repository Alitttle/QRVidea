import { VideoListExtend } from '../video-list-extend'
import type { VideoListExtendOptions, LimitInContainerConfig } from '../types'
import { createLogger } from '../common/utils/logger'
import { ensureVodPlayerLoaded } from '../common/utils/vod-player-loader'
import { WINDOW_SYMBOLS } from '../common/utils/window-symbol'
import { TIMING } from '../common/constants/timing'

const logger = createLogger('Embed')

// 使用全局对象存储状态，确保跨模块、跨脚本加载时也能保持
// 同一页面只允许创建一个 float 类型实例
function getHasFloatInstance(): boolean {
	if (typeof window === 'undefined') {
		return false
	}
	return !!window[WINDOW_SYMBOLS.hasFloatInstance]
}

function setHasFloatInstance(value: boolean): void {
	if (typeof window !== 'undefined') {
		window[WINDOW_SYMBOLS.hasFloatInstance] = value
	}
}

// 已初始化的容器集合，避免重复初始化
const initializedContainers = new WeakSet<HTMLElement>()

/**
 * 判断父容器是否已存在组件
 */
function isInitComponent(elem: Element): boolean {
	// 首先检查容器本身是否已经被标记为可信任（已初始化）
	const containerTrusted = (elem as HTMLElement & { __kingswayTrusted?: boolean })
		?.__kingswayTrusted
	const alreadyProcessedAttr =
		(elem as HTMLElement).getAttribute('data-kingsway-processed') === 'true'
	if (containerTrusted || initializedContainers.has(elem as HTMLElement) || alreadyProcessedAttr) {
		return true
	}

	const children = elem.querySelector('.video-list-extend')

	// 部分建站工具会在服务端渲染阶段创建组件，并返回到客户端
	// 此时容器已有组件元素，但这些元素都是不可信任的，需要移除掉
	const trusted = (children as HTMLElement & { __kingswayTrusted?: boolean })?.__kingswayTrusted
	if (children && !trusted) {
		children.remove()
		return false
	}

	return !!children
}

/**
 * 处理代码嵌入
 * @param currentEnv 当前环境变量，默认为 'prod'
 */
export async function initEmbed(currentEnv: string = 'prod') {
	// 延迟加载 VodPlayer（非阻塞模式）
	// 先初始化 UI，VodPlayer 稍后加载，提升首次渲染性能
	ensureVodPlayerLoaded(currentEnv, { lazy: true, delay: TIMING.LAZY_LOAD_DELAY }).catch(
		(error) => {
			logger.warn('Failed to ensure VodPlayer loaded, will continue anyway:', error)
			// 即使加载失败，也继续初始化（可能会失败，但至少不会阻塞）
		}
	)
	const result = document.querySelectorAll('[data-kingsway-video-list-extend]')

	result.forEach((elem) => {
		if (isInitComponent(elem)) {
			return
		}

		// 检查元素的环境标识，如果没有则默认为 'prod'
		const elementEnv = elem.getAttribute('data-video-list-extend-env') || 'prod'

		// 只处理与当前环境匹配的元素
		if (elementEnv !== currentEnv) {
			logger.debug(`跳过不匹配环境的元素: ${elementEnv} !== ${currentEnv}`, elem)
			return
		}

		const extendedId = elem.getAttribute('data-kingsway-video-list-extend')
		if (!extendedId) {
			logger.warn('data-kingsway-video-list-extend 属性不能为空')
			return
		}

		const widgetType = elem.getAttribute('data-video-list-extend-type') || undefined

		// 对于 float 类型，如果已经有一个实例，则忽略后续的 float 嵌入
		// 这个检查要在创建实例之前进行，避免重复创建
		if (widgetType === 'float') {
			if (getHasFloatInstance()) {
				logger.info('已存在 float 类型实例，忽略后续嵌入', elem)
				return
			}
		}

		const width = elem.getAttribute('data-width') || '100%'
		const height = elem.getAttribute('data-height') || 'auto'
		const autoplayNext = elem.getAttribute('data-autoplay-next') === 'true'
		const apiDomain = elem.getAttribute('data-api-domain') || undefined
		const limitInContainerAttr = elem.getAttribute('data-limit-in-container')
		const limitPopoverAttr = elem.getAttribute('data-limit-popover-in-container')
		const limitFloatAttr = elem.getAttribute('data-limit-float-in-container')
		let limitInContainer: LimitInContainerConfig

		if (limitPopoverAttr !== null || limitFloatAttr !== null) {
			limitInContainer = {
				limitPopover: limitPopoverAttr === 'true',
				limitFloat: limitFloatAttr === 'true'
			}
		} else if (limitInContainerAttr !== null) {
			limitInContainer = limitInContainerAttr === 'true'
		}

		// 创建配置选项（宽高等放到 baseConfig 中）
		const options: VideoListExtendOptions = {
			extendedId: parseInt(extendedId, 10),
			baseConfig: {
				width,
				height,
				autoplayNext,
				apiDomain,
				limitInContainer
			}
		}

		// 创建组件实例
		const component = new VideoListExtend(elem as HTMLElement, options)

		// 标记为可信任
		;(elem as HTMLElement & { __kingswayTrusted?: boolean }).__kingswayTrusted = true
		;(component as VideoListExtend & { __kingswayTrusted?: boolean }).__kingswayTrusted = true
		// 外显标记，避免后续重新加载 JS 时重复处理
		elem.setAttribute('data-kingsway-processed', 'true')

		// 添加到已初始化容器集合，避免重复初始化
		initializedContainers.add(elem as HTMLElement)

		// 如果是 float 类型，标记已创建实例
		if (widgetType === 'float') {
			setHasFloatInstance(true)
		}
	})
}
