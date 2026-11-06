import { EXTRAS_WIDGET_CTORS } from '@/core/plugins/extras-widgets'

;(window as Window & { __KingswayVodExtras?: unknown }).__KingswayVodExtras = {
	plugins: EXTRAS_WIDGET_CTORS
}
