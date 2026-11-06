# 新架构实现计划

## 目录结构

```
packages/video-list-extend/src/
├── core/
│   ├── player-pool/
│   │   ├── index.ts                    # PlayerPool 导出
│   │   ├── player-pool.ts              # PlayerPool 实现
│   │   ├── player-cache.ts             # LRU 缓存实现
│   │   └── types.ts                     # PlayerPool 类型定义
│   ├── player-state/
│   │   ├── index.ts                    # PlayerState 导出
│   │   ├── player-state.ts             # PlayerState 实现
│   │   └── types.ts                    # PlayerState 类型定义
│   └── preview-service/
│       ├── index.ts                    # PreviewService 导出
│       ├── preview-service.ts          # PreviewService 实现
│       ├── preview-overlay.svelte      # 预览层组件（重构）
│       └── types.ts                    # PreviewService 类型定义
├── widgets/
│   ├── swiper/
│   │   ├── swiper-widget.svelte        # 重构后的轮播组件
│   │   └── video-card.svelte           # 视频卡片组件
│   ├── float/
│   │   └── float-widget.svelte        # 重构后的悬浮组件
│   └── grid/                            # 新增：网格墙组件示例
│       └── grid-widget.svelte
└── ...
```

## 实现步骤

### 阶段 1：核心基础设施（PlayerPool + PlayerState）

#### 1.1 实现 PlayerPool

**文件：`src/core/player-pool/player-pool.ts`**

```typescript
import type { VideoItem } from '@/types'
import type { VodPlayerOptions } from '@kingsway/vod-player'
import VodPlayer from '@kingsway/vod-player'
import { VodPlayerEmpty } from '@/widgets/utils/vod-player-empty'
import { createVodPlayer } from '@/widgets/utils/player-utils'
import { LRUCache } from './player-cache'

export interface PlayerConfig {
  videoId: string
  container: HTMLElement
  playerOptions: Partial<VodPlayerOptions>
  useEmptyPlayer?: boolean
  aspectRatio?: '16:9' | '9:16'
  autoplay?: boolean
}

export type Player = VodPlayer | VodPlayerEmpty

class PlayerPool {
  private cache: LRUCache<Player>
  private playerConfigs = new Map<string, PlayerConfig>()
  private containers = new Map<string, HTMLElement>()
  
  constructor(maxSize: number = 10) {
    this.cache = new LRUCache<Player>(maxSize, (player, videoId) => {
      this.destroyPlayer(videoId)
    })
  }
  
  async getOrCreatePlayer(config: PlayerConfig): Promise<Player> {
    const { videoId } = config
    
    // 检查缓存
    const cached = this.cache.get(videoId)
    if (cached) {
      // 如果容器不同，需要迁移
      if (this.containers.get(videoId) !== config.container) {
        await this.migratePlayer(videoId, config.container)
      }
      return cached
    }
    
    // 创建新播放器
    const player = createVodPlayer({
      container: config.container,
      videoId: config.videoId,
      playerOptions: config.playerOptions,
      autoplay: config.autoplay ?? false,
      useEmptyPlayer: config.useEmptyPlayer ?? false,
      overrides: {
        ...getEmptyPlayerOptions(config.aspectRatio ?? '16:9')
      }
    })
    
    // 缓存播放器
    this.cache.set(videoId, player)
    this.playerConfigs.set(videoId, config)
    this.containers.set(videoId, config.container)
    
    return player
  }
  
  getPlayer(videoId: string): Player | null {
    return this.cache.get(videoId) || null
  }
  
  async migratePlayer(videoId: string, newContainer: HTMLElement): Promise<void> {
    const player = this.cache.get(videoId)
    if (!player) {
      throw new Error(`Player not found: ${videoId}`)
    }
    
    const oldContainer = this.containers.get(videoId)
    if (oldContainer === newContainer) {
      return // 容器相同，无需迁移
    }
    
    // 保存播放状态
    const currentTime = await this.getCurrentTime(player)
    const isPlaying = !player.paused
    
    // 迁移 DOM（将播放器元素移动到新容器）
    const playerElement = oldContainer.querySelector('.kplayer')
    if (playerElement && newContainer) {
      newContainer.appendChild(playerElement)
    }
    
    // 更新容器引用
    this.containers.set(videoId, newContainer)
    const config = this.playerConfigs.get(videoId)
    if (config) {
      config.container = newContainer
    }
    
    // 恢复播放状态
    if (currentTime > 0) {
      await player.seek(currentTime)
    }
    if (isPlaying) {
      await player.play()
    }
  }
  
  private async getCurrentTime(player: Player): Promise<number> {
    // 获取播放器当前时间
    if ('currentTime' in player && typeof player.currentTime === 'number') {
      return player.currentTime
    }
    // 通过 video 元素获取
    const videoElement = player.container?.querySelector('video')
    return videoElement?.currentTime ?? 0
  }
  
  destroyPlayer(videoId: string): void {
    const player = this.cache.get(videoId)
    if (player) {
      player.destroy()
      this.cache.delete(videoId)
      this.playerConfigs.delete(videoId)
      this.containers.delete(videoId)
    }
  }
  
  destroyAll(): void {
    this.cache.forEach((player, videoId) => {
      this.destroyPlayer(videoId)
    })
  }
  
  cleanupUnused(maxSize?: number): void {
    // LRU 缓存自动处理
    if (maxSize !== undefined) {
      this.cache.resize(maxSize)
    }
  }
}

// 全局单例
export const playerPool = new PlayerPool(10)
```

#### 1.2 实现 LRU 缓存

**文件：`src/core/player-pool/player-cache.ts`**

```typescript
export class LRUCache<T> {
  private cache = new Map<string, T>()
  private maxSize: number
  private onEvict?: (value: T, key: string) => void
  
  constructor(maxSize: number, onEvict?: (value: T, key: string) => void) {
    this.maxSize = maxSize
    this.onEvict = onEvict
  }
  
  get(key: string): T | null {
    const value = this.cache.get(key)
    if (value !== undefined) {
      // 移动到末尾（最近使用）
      this.cache.delete(key)
      this.cache.set(key, value)
      return value
    }
    return null
  }
  
  set(key: string, value: T): void {
    if (this.cache.has(key)) {
      // 更新现有值
      this.cache.delete(key)
    } else if (this.cache.size >= this.maxSize) {
      // 删除最旧的项（第一个）
      const firstKey = this.cache.keys().next().value
      if (firstKey) {
        const oldValue = this.cache.get(firstKey)
        this.cache.delete(firstKey)
        if (oldValue && this.onEvict) {
          this.onEvict(oldValue, firstKey)
        }
      }
    }
    this.cache.set(key, value)
  }
  
  delete(key: string): boolean {
    return this.cache.delete(key)
  }
  
  forEach(callback: (value: T, key: string) => void): void {
    this.cache.forEach(callback)
  }
  
  resize(newSize: number): void {
    this.maxSize = newSize
    while (this.cache.size > newSize) {
      const firstKey = this.cache.keys().next().value
      if (firstKey) {
        const value = this.cache.get(firstKey)
        this.cache.delete(firstKey)
        if (value && this.onEvict) {
          this.onEvict(value, firstKey)
        }
      }
    }
  }
  
  get size(): number {
    return this.cache.size
  }
}
```

#### 1.3 实现 PlayerState

**文件：`src/core/player-state/player-state.ts`**

```typescript
import { playerPool } from '../player-pool/player-pool'
import type { Player } from '../player-pool/player-pool'

export interface PlayerStateSnapshot {
  currentVideoId: string | null
  currentIndex: number
  isPlaying: boolean
  previewingVideoIds: Set<string>
}

class PlayerState {
  private currentVideoId: string | null = null
  private currentIndex: number = -1
  private isPlaying: boolean = false
  private previewingVideoIds = new Set<string>()
  private listeners = new Set<(snapshot: PlayerStateSnapshot) => void>()
  private currentPlayer: Player | null = null
  
  setCurrentVideo(videoId: string, index: number): void {
    if (this.currentVideoId === videoId) {
      return
    }
    
    // 暂停当前播放器
    if (this.currentPlayer) {
      this.currentPlayer.pause()
    }
    
    this.currentVideoId = videoId
    this.currentIndex = index
    this.currentPlayer = playerPool.getPlayer(videoId)
    this.notify()
  }
  
  async play(): Promise<void> {
    if (!this.currentVideoId) {
      return
    }
    
    const player = playerPool.getPlayer(this.currentVideoId)
    if (player) {
      await player.play()
      this.isPlaying = true
      this.currentPlayer = player
      this.notify()
    }
  }
  
  pause(): void {
    if (this.currentPlayer) {
      this.currentPlayer.pause()
      this.isPlaying = false
      this.notify()
    }
  }
  
  startPreview(videoId: string): void {
    this.previewingVideoIds.add(videoId)
    this.notify()
  }
  
  stopPreview(videoId: string): void {
    this.previewingVideoIds.delete(videoId)
    const player = playerPool.getPlayer(videoId)
    if (player) {
      player.pause()
    }
    this.notify()
  }
  
  subscribe(callback: (snapshot: PlayerStateSnapshot) => void): () => void {
    this.listeners.add(callback)
    // 立即调用一次
    callback(this.getSnapshot())
    // 返回取消订阅函数
    return () => {
      this.listeners.delete(callback)
    }
  }
  
  private notify(): void {
    const snapshot = this.getSnapshot()
    this.listeners.forEach(callback => callback(snapshot))
  }
  
  private getSnapshot(): PlayerStateSnapshot {
    return {
      currentVideoId: this.currentVideoId,
      currentIndex: this.currentIndex,
      isPlaying: this.isPlaying,
      previewingVideoIds: new Set(this.previewingVideoIds)
    }
  }
  
  // Getters
  get currentVideoId(): string | null {
    return this.currentVideoId
  }
  
  get currentIndex(): number {
    return this.currentIndex
  }
  
  get isPlaying(): boolean {
    return this.isPlaying
  }
  
  get previewingVideoIds(): Set<string> {
    return new Set(this.previewingVideoIds)
  }
}

// 全局单例
export const playerState = new PlayerState()
```

### 阶段 2：PreviewService

#### 2.1 实现 PreviewService

**文件：`src/core/preview-service/preview-service.ts`**

```typescript
import { playerPool } from '../player-pool/player-pool'
import { playerState } from '../player-state/player-state'
import type { VideoItem } from '@/types'
import type { VodPlayerOptions } from '@kingsway/vod-player'

export interface PreviewOptions {
  videoList: VideoItem[]
  playerOptions: Partial<VodPlayerOptions>
  baseConfig?: any
  styleConfig?: any
}

class PreviewService {
  private isVisible = false
  private currentVideoId: string | null = null
  private currentIndex: number = -1
  private isMini = false
  private listeners = new Set<(state: PreviewState) => void>()
  private previewContainer: HTMLElement | null = null
  
  async open(videoId: string, index: number, options: PreviewOptions): Promise<void> {
    if (this.isVisible && this.currentVideoId === videoId) {
      return // 已经打开
    }
    
    this.currentVideoId = videoId
    this.currentIndex = index
    this.isVisible = true
    this.isMini = false
    
    // 获取或创建播放器
    const player = await playerPool.getOrCreatePlayer({
      videoId,
      container: this.previewContainer!,
      playerOptions: options.playerOptions,
      useEmptyPlayer: options.baseConfig?.useVideoExample,
      aspectRatio: this.getAspectRatio(options.styleConfig),
      autoplay: true
    })
    
    // 如果播放器是从其他地方迁移过来的，需要迁移到预览层容器
    // 这里简化处理，实际需要检查播放器当前容器
    
    // 更新 PlayerState
    playerState.setCurrentVideo(videoId, index)
    await playerState.play()
    
    this.notify()
  }
  
  close(): void {
    if (!this.isVisible) {
      return
    }
    
    // 暂停当前播放器
    if (this.currentVideoId) {
      playerState.pause()
    }
    
    this.isVisible = false
    this.isMini = false
    this.notify()
  }
  
  enterPictureInPicture(): void {
    if (!this.isVisible) {
      return
    }
    this.isMini = true
    this.notify()
  }
  
  exitPictureInPicture(): void {
    if (!this.isVisible) {
      return
    }
    this.isMini = false
    this.notify()
  }
  
  switchVideo(videoId: string, index: number): void {
    if (!this.isVisible) {
      return
    }
    this.currentVideoId = videoId
    this.currentIndex = index
    playerState.setCurrentVideo(videoId, index)
    this.notify()
  }
  
  subscribe(callback: (state: PreviewState) => void): () => void {
    this.listeners.add(callback)
    callback(this.getState())
    return () => {
      this.listeners.delete(callback)
    }
  }
  
  setContainer(container: HTMLElement): void {
    this.previewContainer = container
  }
  
  private notify(): void {
    const state = this.getState()
    this.listeners.forEach(callback => callback(state))
  }
  
  private getState(): PreviewState {
    return {
      isVisible: this.isVisible,
      currentVideoId: this.currentVideoId,
      currentIndex: this.currentIndex,
      isMini: this.isMini
    }
  }
  
  private getAspectRatio(styleConfig?: any): '16:9' | '9:16' {
    // 根据 styleConfig 判断
    if (styleConfig?.ratio === '9:16') {
      return '9:16'
    }
    return '16:9'
  }
}

export interface PreviewState {
  isVisible: boolean
  currentVideoId: string | null
  currentIndex: number
  isMini: boolean
}

// 全局单例
export const previewService = new PreviewService()
```

### 阶段 3：重构组件

#### 3.1 重构 SwiperWidget

**关键变化：**
1. 移除内部的播放器管理逻辑
2. 使用 PlayerPool 和 PlayerState
3. 使用 PreviewService 打开预览层
4. 减少响应式依赖

**示例代码：**
```typescript
<script lang="ts">
  import { playerPool } from '@/core/player-pool'
  import { playerState } from '@/core/player-state'
  import { previewService } from '@/core/preview-service'
  
  // 移除内部的 playerManager
  // 移除大量的 $: 响应式语句
  
  // 使用 PlayerState 订阅状态
  let unsubscribe: (() => void) | null = null
  
  onMount(() => {
    unsubscribe = playerState.subscribe((snapshot) => {
      // 根据状态更新 UI
      currentIndex = snapshot.currentIndex
      isPlaying = snapshot.isPlaying
    })
  })
  
  onDestroy(() => {
    unsubscribe?.()
  })
  
  // 视频卡片点击
  function handleVideoClick(video: VideoItem, index: number) {
    previewService.open(video.videoId, index, {
      videoList,
      playerOptions,
      baseConfig,
      styleConfig
    })
  }
  
  // 悬浮预览
  async function handleMouseEnter(video: VideoItem, index: number) {
    const container = getContainerRef(index)
    if (!container) return
    
    // 获取或创建播放器
    const player = await playerPool.getOrCreatePlayer({
      videoId: video.videoId,
      container,
      playerOptions,
      useEmptyPlayer: baseConfig.useVideoExample,
      aspectRatio: '16:9',
      autoplay: false
    })
    
    // 开始预览
    playerState.startPreview(video.videoId)
    await player.play()
  }
</script>
```

## 迁移检查清单

- [ ] 实现 PlayerPool
- [ ] 实现 LRU 缓存
- [ ] 实现 PlayerState
- [ ] 实现 PreviewService
- [ ] 重构 PreviewOverlay 组件使用 PreviewService
- [ ] 重构 SwiperWidget
- [ ] 重构 FloatWidget
- [ ] 添加单元测试
- [ ] 性能测试
- [ ] 文档更新

## 注意事项

1. **播放器迁移**：需要确保 DOM 元素正确迁移，播放状态保持
2. **事件处理**：播放器事件需要正确转发到 PlayerState
3. **内存管理**：合理设置 LRU 缓存大小
4. **向后兼容**：保持现有 API 兼容性

