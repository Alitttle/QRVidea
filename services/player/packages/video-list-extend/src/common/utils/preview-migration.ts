import { playerPool } from '@/core/player-pool'
import { previewService } from '@/core/preview-service'
import type { VideoItem } from '@/types'

/**
 * 检查预览是否应该关闭
 * 如果是同组件切换视频，预览还在显示，不需要关闭
 */
export function shouldClosePreview(widgetOwnerId: string): boolean {
	return !(previewService.isVisible && previewService.ownerId === widgetOwnerId)
}

/**
 * 迁移播放器回原容器（预览关闭时）
 */
export async function migratePlayerOnPreviewClose(
	previewCurrentIndex: number,
	videoList: VideoItem[],
	targetContainer: HTMLElement | null,
	ownerId?: string
): Promise<void> {
	if (previewCurrentIndex < 0 || previewCurrentIndex >= videoList.length) {
		return
	}

	const currentVideo = videoList[previewCurrentIndex]
	if (!currentVideo || !targetContainer) {
		return
	}

	const player = playerPool.getPlayer(currentVideo.videoId, ownerId)
	if (player) {
		try {
			await playerPool.migratePlayer(currentVideo.videoId, targetContainer, ownerId)
		} catch (e) {
			// 迁移失败则忽略，让后续 hover 再创建
			console.warn('[PreviewMigration] Migration failed:', e)
		}
	}
}
