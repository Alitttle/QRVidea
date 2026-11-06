/* 由 plugin-split.ts 自动生成，不要手改。 */
import type { ExtraPluginCtor } from '@/core/plugins/extras-loader'
import { SubtitlePlugin } from '@/plugins/subtitle/subtitle'
import { EmailPlugin } from '@/plugins/email/email'
import { TelephonePlugin } from '@/plugins/telephone/telephone'
import { WidgetPlugin } from '@/plugins/widget/widget'

export const EXTRAS_WIDGET_CTORS: ExtraPluginCtor[] = [
	SubtitlePlugin,
	EmailPlugin,
	TelephonePlugin,
	WidgetPlugin,
]
