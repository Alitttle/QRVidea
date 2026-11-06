// 统一管理挂载在 window 上的标记键名，避免各处硬编码
export const WINDOW_SYMBOLS = {
	hasFloatInstance: '__kingsway_has_float_instance',
	needSingleInit: '__kingsway_need_single_init',
	videoListExtendInitPrefix: '__kingsway_video_list_extend_initialized_',
	vodPlayerLoading: '__kingsway_vod_player_loading',
	previewServiceState: '__kingsway_preview_service_state'
} as const

export type VideoListInitKey = `${typeof WINDOW_SYMBOLS.videoListExtendInitPrefix}${string}`

export function getVideoListInitKey(env: string): VideoListInitKey {
	return `${WINDOW_SYMBOLS.videoListExtendInitPrefix}${env}` as VideoListInitKey
}
