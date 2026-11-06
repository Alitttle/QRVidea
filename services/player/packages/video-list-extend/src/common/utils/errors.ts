/**
 * 自定义错误类
 */

export class VideoListExtendError extends Error {
	constructor(
		message: string,
		public code: string,
		public context?: any
	) {
		super(message)
		this.name = 'VideoListExtendError'
		// 保持堆栈跟踪
		if (Error.captureStackTrace) {
			Error.captureStackTrace(this, VideoListExtendError)
		}
	}
}

/**
 * API 响应类型
 */
export interface ApiResponse<T> {
	statusCode?: number
	message?: string
	data?: T
}

/**
 * 类型守卫：检查是否为 API 响应格式
 */
export function isApiResponse<T>(response: unknown): response is ApiResponse<T> {
	return (
		typeof response === 'object' &&
		response !== null &&
		'statusCode' in response
	)
}

/**
 * 统一处理 API 响应
 */
export function handleApiResponse<T>(response: unknown): T {
	if (isApiResponse<T>(response)) {
		if (response.statusCode !== 200) {
			throw new VideoListExtendError(
				response.message || 'API request failed',
				'API_ERROR',
				{ statusCode: response.statusCode, response }
			)
		}
		if (response.data === undefined) {
			throw new VideoListExtendError(
				'API response data is empty',
				'EMPTY_RESPONSE',
				{ response }
			)
		}
		return response.data
	}
	// 如果没有 statusCode，说明响应直接就是数据
	return response as T
}

