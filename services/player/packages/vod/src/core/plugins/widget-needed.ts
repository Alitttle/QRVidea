import { BrandingLogoType } from '@/plugins/branding-logo/types'
import type { VodPlayerOptions } from '@/core/options'
import type { VideoDetail } from '@/types/video'
import { EXTRAS_WIDGET_NAMES, SHOP_WIDGET_NAMES } from '@/core/plugins/plugin-split'

export function isWidgetRequested(name: string, options?: VodPlayerOptions, videoDetail?: VideoDetail) {
	const player = videoDetail?.player
	switch (name) {
		case 'inquiry-form':
			return !!(options?.inquiryForm || player?.forms?.length)
		case 'social-share':
			return !!(options?.socialShare?.shareEnabled || player?.isOpenShareButton)
		case 'new-subtitle':
			return !!(
				player?.isOpenSubtitle ||
				player?.srtUrls?.length ||
				options?.subtitle?.subtitleEnabled ||
				options?.subtitle?.subtitleOpened
			)
		case 'shopify-product-carousel':
			return !!(options?.shopifyProductList?.list?.length || videoDetail?.shopifyProductList?.list?.length)
		case 'whats-app':
			return !!(options?.whatsapp?.isOpen || player?.whatsapp?.isOpen)
		case 'email':
			return !!(options?.email?.isOpenEmail || player?.videoEmail?.[0]?.isOpen)
		case 'telephone':
			return !!(options?.telephone?.isOpenPhone || player?.videoPhone?.[0]?.isOpen)
		case 'widget':
			return !!(options?.widget?.isOpen || player?.widget?.[0]?.isOpen)
		case 'super-action':
			return !!(options?.superAction?.isOpen || player?.superAction?.[0]?.isOpen)
		case 'branding-logo': {
			const logoType = options?.brandingLogo?.logoType ?? player?.videoLogo?.[0]?.logoType
			return !!logoType && logoType !== BrandingLogoType.None
		}
		case 'video-info': {
			const info = options?.videoInfo
			if (
				info?.showTitle ||
				info?.showDescription ||
				info?.showBrandLogo ||
				info?.showMore ||
				info?.showCta
			) {
				return true
			}
			if (info) {
				return false
			}
			return !!player?.seoPageList?.some((item) => item.title || item.description)
		}
		case 'process-preview':
			return !!(options?.processPreview?.url || player?.spriteDetail?.url)
		default:
			return false
	}
}

export function needsExtras(options?: VodPlayerOptions, videoDetail?: VideoDetail) {
	return EXTRAS_WIDGET_NAMES.some((name) => isWidgetRequested(name, options, videoDetail))
}

export function needsShop(options?: VodPlayerOptions, videoDetail?: VideoDetail) {
	return SHOP_WIDGET_NAMES.some((name) => isWidgetRequested(name, options, videoDetail))
}
