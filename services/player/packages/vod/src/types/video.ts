import type { BrandingLogoType } from '@/plugins/branding-logo/types'
import type { InquiryFormConfig } from '@/plugins/inquiry-form/types'
import type { ProcessPreviewConfig } from '@/plugins/process-preview/types'
import type { SuperActionConfig } from '@/plugins/super-action/types'
import type { WhatsAppConfig } from '@/plugins/whats-app/types'
import type { WidgetConfig } from '@/plugins/widget/types'

// 视频分辨率
export interface VideoResolution {
	height: number
	m3u8Url?: string
	width: number
}

export interface SrtUrlItem {
	/** 语言 */
	language: string
	/** 字幕文件 */
	url?: string
	/** 是否存在音频轨道 */
	isHaveAudio: boolean
	/** 是否隐藏音频轨道 */
	isHideAudio: boolean
	/** m3u8 语言播放地址 */
	m3u8Url?: string
}

export interface VideoSeoPageList {
	language: string
	title: string
	description: string
}

export interface VideoDetailPlayer {
	width: number
	height: number
	forms: InquiryFormConfig[]
	isAutoPlay: number
	isMute: number
	thumbnailUrl: string

	/** 进度雪碧图详情 */
	spriteDetail: ProcessPreviewConfig

	/** 链接名称 */
	linkName?: string

	/** whatsApp 配置 */
	whatsapp?: WhatsAppConfig
	/** superAction 配置 */
	superAction?: SuperActionConfig[]
	/** widget 配置 */
	widget?: WidgetConfig[]
	/** 是否开启分享按 */
	isOpenShareButton?: boolean
	/** 分享平台 */
	sharePlatform?: string[]

	/** 邮箱设置 */
	videoEmail?: Array<{
		id: number
		isOpen: boolean
		email: string
		buttonColor: string
	}>

	/** 手机设置 */
	videoPhone?: Array<{
		id: number
		isOpen: boolean
		phone: string
		areaCode: string
		buttonColor: string
	}>

	/** logo 设置 */
	videoLogo?: Array<{
		id: number
		/** logo 类型 */
		logoType?: BrandingLogoType
		/** logo 图片 */
		logoImageUrl?: string
		/** logo 跳转地址 */
		logoJumpUrl?: string
	}>

	/** 视频源语言 */
	originalLanguage?: string
	/** 是否开启字幕 */
	isOpenSubtitle?: boolean
	/** 字幕样式 */
	subtitleStyle?: string
	/** 字幕列表 */
	srtUrls?: SrtUrlItem[]
	passwordRequired?: boolean

	seoPage?: VideoSeoPageInfo

	seoPageList?: VideoSeoPageList[]

	videoSeoPage?: VideoSeoPageInfo[]

	user?: {
		/** 账号 id */
		userId: string
	}

	/** PC 右键：自定义品牌文案和跳转，空则用默认 */
	contextMenu?: {
		text?: string
		url?: string
	}
}

/** cname 状态 */
export type CustomDomainStatus =
	| 'blocked'
	| 'pending'
	| 'pending_validation'
	| 'normal'
	| 'active'
	| 'fail'

export interface CnameItem {
	cname: string
	status: CustomDomainStatus
}

export interface BrandInfo {
	/** 品牌 logo */
	logo: string
}

export interface ShopifyProduct {
	relationId: number
	order: number
	id: number
	shopifyProductId: string
	title: string
	description: string
	imageUrl: string
	price: string
	productUrl: string
	createdAt: string
	updatedAt: string
	classify?: {
		classifyId: number
		classifyType: string
		classifyName: string
		updateTime: string
		createTime: string
		order: number
	}
	/** Shopify variant ID，用于添加到购物车 */
	variantId?: string
}

export interface ShopifyProductList {
	list: ShopifyProduct[]
	total: number
}

// 视频详情
export interface VideoDetail {
	/** 是否 VIP */
	isVip?: boolean
	/** vip 类型 */
	vipType?: string
	accessToken?: string
	/** 视频时长 */
	duration: number
	m3u8Url?: string
	/** ABR 多码率 master playlist（灰度用户多分辨率时由服务端生成） */
	masterM3u8Url?: string
	player: VideoDetailPlayer
	resolutions?: Array<VideoResolution>
	passwordRequired?: boolean
	sourceVideoId: string
	sourceVideoName: string
	sourceVideoUrl?: string
	description?: string
	cname?: CnameData
	cnameList?: string[]
	googleSEOVideoObject?: object
	brand?: BrandInfo
	/** Shopify 商品列表 */
	shopifyProductList?: ShopifyProductList
	vipInfo: {
		isHaveUser: boolean
		isVip: boolean
		isTrial: boolean
		type: string
		plan: string
	}
}

export interface CnameData {
	origin: string
	list?: CnameItem[]
}

export interface VideoSeoPageInfo extends CtaInfo {
	id: number
	/** 语言 */
	language: string
	/** 是否默认 */
	isDefault: boolean
	/** 是否开启字幕预览 */
	isOpenTranscription: boolean
	/** 是否开启视频总结 */
	isOpenSummary: boolean
	/** 视频总结 */
	summary: string
	/** 缩略图 */
	thumbnailUrl: string
	/** 带有播放按钮的缩略图 */
	thumbnailUrlWithPlayIcon?: string
	/** 是否开启 cta */
	isOpenCTA: boolean
}

export interface CtaInfo {
	/** cta 按钮颜色 */
	ctaButtonColor: string
	/** cta 按钮链接 */
	ctaButtonLink: string
	/** cta 按钮文本 */
	ctaButtonText: string
	/** cta 按钮文本颜色 */
	ctaButtonTextColor: string
}
