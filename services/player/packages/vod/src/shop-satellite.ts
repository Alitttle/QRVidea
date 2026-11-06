import { SHOP_WIDGET_CTORS } from '@/core/plugins/shop-widgets'

;(window as Window & { __KingswayVodShop?: unknown }).__KingswayVodShop = {
	plugins: SHOP_WIDGET_CTORS
}
