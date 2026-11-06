/* 由 plugin-split.ts 自动生成，不要手改。 */
import type { ExtraPluginCtor } from '@/core/plugins/extras-loader'
import { InquiryFormPlugin } from '@/plugins/inquiry-form/inquiry-form'
import { WhatsAppPlugin } from '@/plugins/whats-app/whats-app'
import { SocialSharePlugin } from '@/plugins/social-share/social-share'
import { VideoInfoPlugin } from '@/plugins/video-info/video-info'
import { BrandingLogoPlugin } from '@/plugins/branding-logo/branding-logo'
import { ProcessPreviewPlugin } from '@/plugins/process-preview/process-preview'

export const IIFE_WIDGET_CTORS: ExtraPluginCtor[] = [
	InquiryFormPlugin,
	WhatsAppPlugin,
	SocialSharePlugin,
	VideoInfoPlugin,
	BrandingLogoPlugin,
	ProcessPreviewPlugin,
]
