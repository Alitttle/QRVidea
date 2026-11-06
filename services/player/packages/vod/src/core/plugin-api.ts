import type { BrandingLogoConfig } from '@/plugins/branding-logo/types'
import type { EmailConfig } from '@/plugins/email/types'
import type { InquiryFormConfig } from '@/plugins/inquiry-form/types'
import type { ProcessPreviewConfig } from '@/plugins/process-preview/types'
import type { SocialShareConfig } from '@/plugins/social-share/types'
import type { SubtitleItem } from '@/plugins/subtitle/store'
import type { SubtitleConfig } from '@/plugins/subtitle/types'
import type { SuperActionConfig } from '@/plugins/super-action/types'
import type { TelephoneConfig } from '@/plugins/telephone/types'
import type { VideoInfoConfig } from '@/plugins/video-info/types'
import type { WhatsAppConfig } from '@/plugins/whats-app/types'
import type { WidgetConfig } from '@/plugins/widget/types'
import type { ShopifyProduct } from '@/types/video'

export type InquiryFormApi = {
	setupConfig: (config: Partial<InquiryFormConfig>) => void
	openInquiryForm: () => void
	closeInquiryForm: () => void
	setSubtitlePreview: (value: boolean) => void
}

export type SuperActionApi = {
	setupConfig: (config: Partial<SuperActionConfig>) => void
	openSuperAction: () => void
	closeSuperAction: () => void
	setSubtitlePreview: (value: boolean) => void
}

export type WhatsAppApi = {
	setupConfig: (config: Partial<WhatsAppConfig>) => void
	openWhatsApp: () => void
	closeWhatsApp: () => void
}

export type BrandingLogoApi = {
	setupConfig: (config: Partial<BrandingLogoConfig>) => void
}

export type SocialShareApi = {
	setupConfig: (config: Partial<SocialShareConfig>) => void
}

export type EmailApi = {
	setupConfig: (config: Partial<EmailConfig>) => void
}

export type TelephoneApi = {
	setupConfig: (config: Partial<TelephoneConfig>) => void
}

export type VideoInfoApi = {
	setupConfig: (config: Partial<VideoInfoConfig>) => void
}

export type WidgetApi = {
	setupConfig: (config: Partial<WidgetConfig>) => void
	openWidget: () => void
	closeWidget: () => void
}

export type SubtitleApi = {
	setupConfig: (config: Partial<SubtitleConfig>) => void
	reloadSubtitle: () => void
	clearSrtRecord: () => void
	setSubtitleList: (list: SubtitleItem[]) => void
	getSubtitleList: () => unknown
}

export type ProcessPreviewApi = {
	setupConfig: (config: ProcessPreviewConfig) => void
}

export type KeyboardApi = {
	setFocus: (isFocus: boolean) => void
}

export type ShopifyCarouselApi = {
	setProductList: (list: ShopifyProduct[], total?: number) => void
}
