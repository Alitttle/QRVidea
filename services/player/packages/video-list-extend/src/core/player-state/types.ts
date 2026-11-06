export interface PlayerStateSnapshot {
	currentOwnerId: string | null
	currentVideoId: string | null
	currentIndex: number
	isPlaying: boolean
	previewingVideoIds: Set<string>
}

export interface PlayerState {
	// 当前播放的视频 ID
	readonly currentVideoId: string | null
	// 当前播放的视频所属 owner
	readonly currentOwnerId: string | null
	// 当前播放的索引
	readonly currentIndex: number
	// 播放状态
	readonly isPlaying: boolean
	// 预览中的视频 ID 集合
	readonly previewingVideoIds: Set<string>

	// 设置当前播放的视频
	setCurrentVideo(videoId: string, index: number, ownerId?: string): void

	// 开始播放
	play(): Promise<void>

	// 暂停播放
	pause(): void

	// 开始预览
	startPreview(videoId: string, ownerId?: string): void

	// 停止预览
	stopPreview(videoId: string, ownerId?: string): void

	// 订阅状态变化
	subscribe(callback: (snapshot: PlayerStateSnapshot) => void): () => void
}
