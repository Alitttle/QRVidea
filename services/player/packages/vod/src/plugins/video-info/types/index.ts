export interface VideoInfoConfig {
	/** 是否显示视频标题 */
	showTitle: boolean
	/** 视频标题 */
	title: string
	/** 是否显示视频描述 */
	showDescription: boolean
	/** 视频描述 */
	description: string
	/** 是否显示品牌 logo */
	showBrandLogo: boolean
	/** 品牌 logo */
	brandLogo: string
	/** 是否显示 cta */
	showCta: boolean
	/** 是否展示 More 按钮 */
	showMore: boolean
	/** More 按钮位置 */
	moreBtnPosition: 'after-title' | 'after-description'
}
