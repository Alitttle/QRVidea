/* 由 plugin-split.ts 自动生成，不要手改。 */
import type { ExtraPluginCtor } from '@/core/plugins/extras-loader'
import { ShopifyProductCarouselPlugin } from '@/plugins/shopify-product-carousel/shopify-product-carousel'
import { SuperActionPlugin } from '@/plugins/super-action/super-action'

export const SHOP_WIDGET_CTORS: ExtraPluginCtor[] = [
	ShopifyProductCarouselPlugin,
	SuperActionPlugin,
]
