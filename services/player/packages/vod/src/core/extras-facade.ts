import { PLUGIN_NAMES } from '@/core/plugins/names'
import type {
	BrandingLogoApi,
	EmailApi,
	InquiryFormApi,
	KeyboardApi,
	ProcessPreviewApi,
	ShopifyCarouselApi,
	SocialShareApi,
	SubtitleApi,
	SuperActionApi,
	TelephoneApi,
	VideoInfoApi,
	WhatsAppApi,
	WidgetApi
} from '@/core/plugin-api'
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
import type { ShopifyProduct, ShopifyProductList } from '@/types/video'
import type VodPlayerCore from './vod-player-core'

const NAMES = {
	superAction: 'super-action',
	whatsapp: 'whats-app',
	brandingLogo: 'branding-logo',
	email: 'email',
	telephone: 'telephone',
	videoInfo: 'video-info',
	widget: 'widget',
	processPreview: 'process-preview',
	keyboard: 'keyboard'
} as const

function pluginOf<T>(core: VodPlayerCore, name: string): T | undefined {
	return core.plugins[name] as T | undefined
}

function callInstalled<T>(core: VodPlayerCore, name: string, fn: (plugin: T) => void) {
	const plugin = pluginOf<T>(core, name)
	if (plugin) {
		fn(plugin)
	}
}

function callWidget<T>(core: VodPlayerCore, name: string, fn: (plugin: T) => void) {
	const plugin = pluginOf<T>(core, name)
	if (plugin && core.isPluginInstalled(name)) {
		fn(plugin)
		return
	}
	void core.ensureExtraPlugin(name).then((loaded) => {
		if (loaded && !core.isDestroyed()) {
			fn(loaded as T)
		}
	})
}

export function setInquiryFormConfig(core: VodPlayerCore, config: Partial<InquiryFormConfig>) {
	callWidget<InquiryFormApi>(core, PLUGIN_NAMES.inquiryForm, (plugin) => plugin.setupConfig(config))
}

export function openInquiryForm(core: VodPlayerCore) {
	callWidget<InquiryFormApi>(core, PLUGIN_NAMES.inquiryForm, (plugin) => plugin.openInquiryForm())
}

export function closeInquiryForm(core: VodPlayerCore) {
	callWidget<InquiryFormApi>(core, PLUGIN_NAMES.inquiryForm, (plugin) => plugin.closeInquiryForm())
}

export function setSuperActionConfig(core: VodPlayerCore, config: Partial<SuperActionConfig>) {
	callWidget<SuperActionApi>(core, NAMES.superAction, (plugin) => plugin.setupConfig(config))
}

export function openSuperAction(core: VodPlayerCore) {
	callWidget<SuperActionApi>(core, NAMES.superAction, (plugin) => plugin.openSuperAction())
}

export function closeSuperAction(core: VodPlayerCore) {
	callWidget<SuperActionApi>(core, NAMES.superAction, (plugin) => plugin.closeSuperAction())
}

export function setWhatsAppConfig(core: VodPlayerCore, config: Partial<WhatsAppConfig>) {
	callWidget<WhatsAppApi>(core, NAMES.whatsapp, (plugin) => plugin.setupConfig(config))
}

export function openWhatsApp(core: VodPlayerCore) {
	callWidget<WhatsAppApi>(core, NAMES.whatsapp, (plugin) => plugin.openWhatsApp())
}

export function closeWhatsApp(core: VodPlayerCore) {
	callWidget<WhatsAppApi>(core, NAMES.whatsapp, (plugin) => plugin.closeWhatsApp())
}

export function setBrandingLogoConfig(core: VodPlayerCore, config: Partial<BrandingLogoConfig>) {
	callWidget<BrandingLogoApi>(core, NAMES.brandingLogo, (plugin) => plugin.setupConfig(config))
}

export function setSocialShareConfig(core: VodPlayerCore, config: Partial<SocialShareConfig>) {
	callWidget<SocialShareApi>(core, PLUGIN_NAMES.socialShare, (plugin) => plugin.setupConfig(config))
}

export function setEmailConfig(core: VodPlayerCore, config: Partial<EmailConfig>) {
	callWidget<EmailApi>(core, NAMES.email, (plugin) => plugin.setupConfig(config))
}

export function setTelephoneConfig(core: VodPlayerCore, config: Partial<TelephoneConfig>) {
	callWidget<TelephoneApi>(core, NAMES.telephone, (plugin) => plugin.setupConfig(config))
}

export function setVideoInfoConfig(core: VodPlayerCore, config: Partial<VideoInfoConfig>) {
	callWidget<VideoInfoApi>(core, NAMES.videoInfo, (plugin) => plugin.setupConfig(config))
}

export function setWidgetConfig(core: VodPlayerCore, config: Partial<WidgetConfig>) {
	callWidget<WidgetApi>(core, NAMES.widget, (plugin) => plugin.setupConfig(config))
}

export function openWidget(core: VodPlayerCore) {
	callWidget<WidgetApi>(core, NAMES.widget, (plugin) => plugin.openWidget())
}

export function closeWidget(core: VodPlayerCore) {
	callWidget<WidgetApi>(core, NAMES.widget, (plugin) => plugin.closeWidget())
}

export function setSubtitleConfig(core: VodPlayerCore, config: Partial<SubtitleConfig>) {
	callWidget<SubtitleApi>(core, PLUGIN_NAMES.subtitle, (plugin) => plugin.setupConfig(config))
}

export function reloadSubtitle(core: VodPlayerCore) {
	callWidget<SubtitleApi>(core, PLUGIN_NAMES.subtitle, (plugin) => plugin.reloadSubtitle())
}

export function clearSrtRecord(core: VodPlayerCore) {
	callWidget<SubtitleApi>(core, PLUGIN_NAMES.subtitle, (plugin) => plugin.clearSrtRecord())
}

export function setSubtitleList(core: VodPlayerCore, list: SubtitleItem[]) {
	callWidget<SubtitleApi>(core, PLUGIN_NAMES.subtitle, (plugin) => plugin.setSubtitleList(list))
}

export function getSubtitleList(core: VodPlayerCore) {
	if (!core.isPluginInstalled(PLUGIN_NAMES.subtitle)) {
		return
	}
	return pluginOf<SubtitleApi>(core, PLUGIN_NAMES.subtitle)?.getSubtitleList?.()
}

export function setProcessPreviewConfig(core: VodPlayerCore, config: ProcessPreviewConfig) {
	callWidget<ProcessPreviewApi>(core, NAMES.processPreview, (plugin) => plugin.setupConfig(config))
}

export function setVideoFocus(core: VodPlayerCore, isFocus: boolean) {
	callInstalled<KeyboardApi>(core, NAMES.keyboard, (plugin) => plugin.setFocus(isFocus))
}

export function applySubtitlePreview(core: VodPlayerCore, value: boolean) {
	callWidget<InquiryFormApi>(core, PLUGIN_NAMES.inquiryForm, (plugin) => plugin.setSubtitlePreview(value))
	callInstalled<SuperActionApi>(core, NAMES.superAction, (plugin) => plugin.setSubtitlePreview(value))
}

export function setShopifyProductList(
	core: VodPlayerCore,
	list: ShopifyProduct[] | ShopifyProductList,
	total?: number
) {
	const apply = (plugin: ShopifyCarouselApi) => {
		if (Array.isArray(list)) {
			plugin.setProductList(list, total)
			return
		}
		plugin.setProductList(list.list ?? [], typeof list.total === 'number' ? list.total : total)
	}
	callWidget<ShopifyCarouselApi>(core, PLUGIN_NAMES.shopify, apply)
}
