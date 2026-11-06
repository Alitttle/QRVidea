import request from '@packages/utils/js/request'
import type { ExtendedDetailResponse, VideoListResponse } from '@/types'
import { logger } from '@/common/utils/logger'
import { handleApiResponse, VideoListExtendError } from '@/common/utils/errors'

/**
 * 获取 extendedId 的详情配置
 * @param extendedId extendedId
 * @param apiDomain API 域名
 * @returns 详情配置
 */
export async function getExtendedDetail(
	extendedId: number,
	apiDomain?: string
): Promise<ExtendedDetailResponse> {
	// 使用传入的 apiDomain 或环境变量，如果没有则使用默认值
	const domain =
		apiDomain || import.meta.env.VITE_API_DOMAIN || 'https://test-mexico.kingswayvideo.com'
	const url = `${domain}/video-list-extended/get-detail-for-viewer`

	logger.log('请求 extendedId 详情:', { extendedId, url, apiDomain })

	try {
		const response = await request.get(url, {
			params: { extendedId }
		})

		logger.debug('extendedId 详情响应:', response)

		return handleApiResponse<ExtendedDetailResponse>(response)
	} catch (error) {
		if (error instanceof VideoListExtendError) {
			throw error
		}
		const errorMessage = error instanceof Error ? error.message : String(error)
		logger.error('获取小部件详情失败:', error)
		throw new VideoListExtendError(
			`Failed to get widget detail: ${errorMessage}`,
			'GET_EXTENDED_DETAIL_ERROR',
			{ extendedId, url, error }
		)
	}
}

/**
 * 获取视频列表
 * @param classifyId 分类 ID
 * @param size 分页大小
 * @param offset 偏移量
 * @param apiDomain API 域名
 * @returns 视频列表
 */
export async function getVideoList(
	classifyId: number,
	size: number = 100,
	offset: number = 0,
	apiDomain?: string
): Promise<VideoListResponse> {
	// 使用传入的 apiDomain 或环境变量，如果没有则使用默认值
	const domain =
		apiDomain || import.meta.env.VITE_API_DOMAIN || 'https://test-mexico.kingswayvideo.com'
	const url = `${domain}/vod/video/get-classify-video-list`

	logger.log('请求视频列表:', { classifyId, size, offset, url, apiDomain })

	try {
		const response = await request.get(url, {
			params: { classifyId, size, offset }
		})

		logger.debug('视频列表响应:', response)

		return handleApiResponse<VideoListResponse>(response)
	} catch (error) {
		if (error instanceof VideoListExtendError) {
			throw error
		}
		const errorMessage = error instanceof Error ? error.message : String(error)
		logger.error('获取视频列表失败:', error)
		throw new VideoListExtendError(`Failed to get video list: ${errorMessage}`, 'GET_VIDEO_LIST_ERROR', {
			classifyId,
			size,
			offset,
			url,
			error
		})
	}
}
