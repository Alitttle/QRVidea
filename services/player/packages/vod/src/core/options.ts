import {
	ControlElement,
	ControlTransition,
	ControlVisibilityType
} from '@/control/types'
import type { TriggerMethod } from '@/interface'
import type { BrandingLogoConfig } from '@/plugins/branding-logo/types'
import type { EmailConfig } from '@/plugins/email/types'
import type { InquiryFormConfig } from '@/plugins/inquiry-form/types'
import type { ProcessPreviewConfig } from '@/plugins/process-preview/types'
import type { SocialShareConfig } from '@/plugins/social-share/types'
import type { SubtitleConfig } from '@/plugins/subtitle/types'
import type { SuperActionConfig } from '@/plugins/super-action/types'
import type { TelephoneConfig } from '@/plugins/telephone/types'
import type { VideoInfoConfig } from '@/plugins/video-info/types'
import type { WhatsAppConfig } from '@/plugins/whats-app/types'
import type { WidgetConfig } from '@/plugins/widget/types'
import type { VideoDetail } from '@/types/video'
import type { ShopifyProductList } from '@/types/video'
import { selectPlaybackSource } from '@/core/utils/playback-source'
import { type PlayerOptions } from '@kingsway/player'

/** 视频尺寸模式 */
export enum VideoSizeMode {
	Auto = 1,
	Custom = 0
}

/** options 类型 */
export interface VodPlayerOptions extends PlayerOptions {
	preview?: boolean
	vid?: string
	duration?: number

	forceMobile?: boolean
	/** @deprecated */
	forms?: Array<any>

	/** 后端接口域名 */
	apiDomain?: string

	/** 视频详情 */
	videoDetail?: VideoDetail
	/** 获取视频详情 */
	getVideoDetail?: (vid: string) => Promise<VideoDetail>

	/**
	 * Shopify 商品列表（用于“编辑时实时预览”等场景）
	 * - 优先级高于 videoDetail.shopifyProductList
	 */
	shopifyProductList?: ShopifyProductList

	/** 控制栏元素 */
	controlBarElem?: ControlElement[]
	/** 控制栏交互方式 */
	controlBarVisibility?: ControlVisibilityType
	/** 控制栏过渡方式 */
	controlBarTransition?: ControlTransition

	/** 默认聚焦播放器，默认：true */
	defaultFocus?: boolean

	/** 默认语言，格式：全拼 */
	defaultLanguage?: string
	/** 是否 SEO 页面 */
	isSeoPage?: boolean
	/** seo 页面语言 */
	seoPageLanguage?: string
	/** 切换语言拦截 */
	switchLanguageIntercept?: (language: string) => boolean | Promise<boolean>

	/** 触发拦截 */
	triggerIntercept?: (triggerMethod: TriggerMethod) => boolean
	/** whatsapp 配置 */
	whatsapp?: WhatsAppConfig
	/** superAction 配置 */
	superAction?: Partial<SuperActionConfig>
	/** brandingLogo 配置 */
	brandingLogo?: Partial<BrandingLogoConfig>
	/** socalShare 配置 */
	socialShare?: Partial<SocialShareConfig>
	/** email 配置 */
	email?: Partial<EmailConfig>
	/** telephone 配置 */
	telephone?: Partial<TelephoneConfig>
	/** 视频信息配置 */
	videoInfo?: Partial<VideoInfoConfig>
	/** 点击“More”按钮时拦截（优先级更高） */
	clickMoreCallback?: () => boolean
	/** 点击描述更多时拦截（已过时，使用 clickMoreCallback 代替） */
	descriptionClickCallback?: () => boolean
	/** 进度预览配置 */
	processPreview?: ProcessPreviewConfig
	/** 询盘表单配置 */
	inquiryForm?: Partial<InquiryFormConfig>
	/** widget 配置 */
	widget?: Partial<WidgetConfig>
	/** 字幕配置 */
	subtitle?: Partial<SubtitleConfig>
	/** 是否字幕预览模式 */
	isSubtitlePreview?: boolean

	/** 是否禁用播放统计上报 */
	disableDataReport?: boolean

	/** 是否内嵌模式 */
	isEmbed?: boolean
	/** 嵌入元素的背景样式 */
	embedBackground?: {
		backgroundImage?: string
		backgroundColor?: string
		backgroundSize?: string
		backgroundPosition?: string
		backgroundRepeat?: string
	}
	/** 是否展示播放图标 */
	showPlayIcon?: boolean

	/**
	 * 是否展示移动端控制栏底部 Powered by 品牌条。
	 * 默认 true（云端）；私有化观看页应传 false。
	 */
	showPoweredBy?: boolean

	/** 是否需要全屏按钮 */
	needFullscreenButton?: boolean

	/**
	 * 防录屏身份通道，原样转给 `/video/marquee/validate`。
	 * 与 cuplayer-watch 传给 polyvPlayer 的 verificationcode / code 相同。
	 */
	verificationcode?: string
	code?: string
	/** 防录屏开启时只做页内全屏，不走系统全屏 */
	webPageFullScreen?: boolean
	fullScreenOrientation?: 'portrait' | 'landscape' | 'none'

	/** 是否展示切换语言按钮 */
	needSwitchLanguageButton?: boolean

	/**
	 * 是否启用「自动判断是否需要 popover 播放」的逻辑
	 * - 仅在嵌入场景默认开启
	 * - 通过 new VodPlayer 直接创建实例时，如不希望自动切换为 popover，可不传该字段
	 */
	autoPopoverPlayCheck?: boolean

	/**
	 * 进入视口（或 rootMargin 扩展区域）后再挂载播放器并请求视频详情，减轻多实例页的带宽压力。
	 * - `true` 使用默认 rootMargin（约一屏预加载）与较小 threshold
	 * - 传入对象则作为 IntersectionObserverInit；环境无 IntersectionObserver 时立即初始化
	 */
	lazyInitUntilVisible?: boolean | IntersectionObserverInit
}

/**
 * 校验后保证有值的字段。只包含 validateOptions 实际写入的默认值，不把未填的可选配置变成必填。
 */
export type ValidatedVodPlayerOptions = PlayerOptions &
	VodPlayerOptions & {
		preview: boolean
		isSubtitlePreview: boolean
		isSeoPage: boolean
		isEmbed: boolean
		defaultFocus: boolean
		needFullscreenButton: boolean
		needSwitchLanguageButton: boolean
		autoPopoverPlayCheck: boolean
		controlBarElem: ControlElement[]
		controlBarVisibility: ControlVisibilityType
		controlBarTransition: ControlTransition
	}

const defaultOptions = {
	preview: false,
	isSubtitlePreview: false,
	/** 默认关闭：避免播放统计上报 */
	disableDataReport: true,
	isSeoPage: false,
	isEmbed: false,
	defaultFocus: true,
	needFullscreenButton: true,
	needSwitchLanguageButton: true,
	autoPopoverPlayCheck: false,
	controlBarElem: [] as ControlElement[],
	controlBarVisibility: ControlVisibilityType.Hover,
	controlBarTransition: ControlTransition.Fade
}

/**
 * 补齐默认值，不抛错、不拦脏参数。
 */
export function validateOptions(opts?: PlayerOptions): ValidatedVodPlayerOptions {
	const input = (opts ?? {}) as VodPlayerOptions
	return {
		...defaultOptions,
		...input,
		controlBarElem: input.controlBarElem ?? []
	}
}

/**
 * @description: 将远程配置转换为 标准的 kplayer 参数
 * @param {VideoDetail} remote 远程配置
 */
/**
 * @description: 将封面图URL转换为webp格式
 * @param {string} thumbnailUrl 原始封面图URL
 * @return {string} 转换后的URL
 */
function convertPosterToWebp(thumbnailUrl: string): string {
	if (!thumbnailUrl) return thumbnailUrl

	// 检查是否已经包含webp格式参数
	if (thumbnailUrl.includes('imageMogr2/format/webp')) {
		return thumbnailUrl
	}

	// 检查是否已经包含其他imageMogr2参数
	if (thumbnailUrl.includes('imageMogr2')) {
		// 如果已有imageMogr2参数，添加format/webp
		return thumbnailUrl + '/format/webp'
	}

	// 如果没有imageMogr2参数，添加完整的webp转换参数
	const separator = thumbnailUrl.includes('?') ? '&' : '?'
	return thumbnailUrl + separator + 'imageMogr2/format/webp'
}

export function transformRemoteConfigToOptions(remote: VideoDetail, preferLightStartup = false): VodPlayerOptions {
	const { player } = remote
	const forms = player.forms

	return {
		autoplay: !!player.isAutoPlay,
		muted: !!player.isMute,
		poster: convertPosterToWebp(player.thumbnailUrl),
		source: selectPlaybackSource(remote, preferLightStartup),
		forms
	}
}
