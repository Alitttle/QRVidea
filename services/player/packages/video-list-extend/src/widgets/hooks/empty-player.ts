import { isMobile } from '@/common/utils/utils'
import type { VodPlayerOptions } from '@/types'

/**
 * 获取空播放器配置
 * @returns Partial<VodPlayerOptions>
 */
export const getEmptyPlayerOptions = (ratio: '16:9' | '9:16'): Partial<VodPlayerOptions> => {
	const isVertical = isMobile() || ratio === '9:16'
	return {
		muted: true, // 静音播放
		loop: true,
		autoplay: true,
		controlBarTransition: isVertical ? 'fade' : 'move',
		forceMobile: isVertical,
		subtitle: {
			subtitleEnabled: false
		},
		socialShare: {
			shareEnabled: false
		},
		whatsapp: {
			isOpen: false
		},
		superAction: {
			isOpen: false
		},
		brandingLogo: {
			logoType: 'none'
		},
		email: {
			isOpenEmail: false
		},
		telephone: {
			isOpenPhone: false
		},
		widget: {
			isOpen: false
		},
		inquiryForm: {
			isInquiry: false
		},
		isEmbed: true,
		controlBarElem: ['currentTime'],
		showPlayIcon: false,
		needFullscreenButton: false,
		needSwitchLanguageButton: false
	}
}
