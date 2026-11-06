import { ControlElement, ControlTransition, ControlVisibilityType } from '@/control/types'
import type { LanguageTrackItem } from '@/types'
import type { VideoDetail } from '@/types/video'
import KPlayer from '@kingsway/player'
import { isMobile } from '@packages/utils/js'
import { getContext } from 'svelte'
import { writable, type Writable } from 'svelte/store'

export interface PlayerStore {
	token: Writable<string>
	playerCore: Writable<KPlayer>
	preview: Writable<boolean>
	width: Writable<string | number>
	height: Writable<string | number>
	isFirstPlay: Writable<boolean>
	formSubmiting: Writable<boolean>

	errorCode: Writable<number | undefined>
	errorData: Writable<any | undefined>
	vipInfo: Writable<VideoDetail['vipInfo'] | undefined>

	resultionWidth: Writable<number>
	resultionHeight: Writable<number>
	resultionProp: Writable<number>

	rootWidth: Writable<number>
	rootHeight: Writable<number>
	rootProp: Writable<number>

	/** 语言切换列表 */
	languageTracks: Writable<LanguageTrackItem[]>
	/** 当前语言 */
	currentLanguage: Writable<string>
	/** seo 页面语言 */
	seoPageLanguage: Writable<string>

	/** 进度条 hover 值 */
	progressHoverValue: Writable<number>

	/** 控制栏元素 */
	controlBarElem: Writable<ControlElement[]>
	/** 控制栏是否显示 */
	controlBarShow: Writable<boolean>
	/** 控制栏高度 */
	controlBarHeight: Writable<number>
	/** 控制栏是否锁定 */
	controlBarLocked: Writable<boolean>
	/** 控制栏交互方式 */
	controlBarVisibility: Writable<ControlVisibilityType>
	/** 控制栏过渡类型 */
	controlBarTransition: Writable<ControlTransition>

	/** 是否内嵌模式 */
	isEmbed: Writable<boolean>
	/** 当前是否按移动端布局渲染（可运行时切换） */
	layoutIsMobile: Writable<boolean>
}

export function createPlayerStore(): PlayerStore {
	/** token */
	const token = writable<string>('')
	/** 播放器核心，只有挂载后才存在 */
	const playerCore = writable<KPlayer>()
	/** 是否是预览 （预览情况不会调用内部任何接口） */
	const preview = writable<boolean>(false)
	const width = writable<string | number>(640)
	const height = writable<string | number>(360)
	/** 是否第一次播放 */
	const isFirstPlay = writable<boolean>(true)
	/** 表单是否正在提交 */
	const formSubmiting = writable(false)

	/** 异常状态码 */
	const errorCode = writable<number | undefined>()
	/** 异常数据 */
	const errorData = writable<any | undefined>()
	/** vip 信息 */
	const vipInfo = writable<VideoDetail['vipInfo'] | undefined>()

	/** 视频流宽度 */
	const resultionWidth = writable(0)
	/** 视频流高度 */
	const resultionHeight = writable(0)
	/** 视频流宽高比 */
	const resultionProp = writable(0)

	/** 根节点宽度 */
	const rootWidth = writable(0)
	/** 根节点高度 */
	const rootHeight = writable(0)
	/** 根节点宽高比 */
	const rootProp = writable(0)

	/** 语言切换列表 */
	const languageTracks = writable([])
	/** 当前语言 */
	const currentLanguage = writable('')
	const seoPageLanguage = writable('')

	/** 播放进度 hover 的时间 */
	const progressHoverValue = writable(0)

	/** 控制栏节点 */
	const controlBarElem = writable<ControlElement[]>([])
	/** 控制栏是否显示 */
	const controlBarShow = writable(true)
	/** 控制栏高度 */
	const controlBarHeight = writable(0)
	/** 控制栏是否锁定 */
	const controlBarLocked = writable(false)
	/** 控制栏交互类型 */
	const controlBarVisibility = writable(ControlVisibilityType.Hover)
	/** 控制栏过渡类型 */
	const controlBarTransition = writable(ControlTransition.Fade)

	/** 是否内嵌模式 */
	const isEmbed = writable(false)
	const layoutIsMobile = writable(isMobile)

	return {
		token,
		playerCore,
		preview,
		width,
		height,
		isFirstPlay,
		errorCode,
		errorData,
		vipInfo,
		formSubmiting,

		resultionWidth,
		resultionHeight,
		resultionProp,

		rootWidth,
		rootHeight,
		rootProp,

		progressHoverValue,

		controlBarElem,
		controlBarShow,
		controlBarHeight,
		controlBarLocked,
		controlBarVisibility,
		controlBarTransition,

		languageTracks,
		currentLanguage,
		seoPageLanguage,

		isEmbed,
		layoutIsMobile
	}
}

export const playerStoreContextKey = Symbol('playerStoreContextKey')
/** 获取 player store */
export function usePlayerStore() {
	return getContext<PlayerStore>(playerStoreContextKey)
}
