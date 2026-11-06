# 重构指南

## 核心模块已完成

以下核心模块已经实现并可以使用：

1. **PlayerPool** (`src/core/player-pool/`)
   - 全局播放器池，按 videoId 缓存播放器
   - 支持播放器在不同容器间迁移
   - LRU 缓存策略

2. **PlayerState** (`src/core/player-state/`)
   - 统一的状态管理
   - 订阅模式，减少响应式依赖

3. **PreviewService** (`src/core/preview-service/`)
   - 独立的预览层服务
   - 可以复用 PlayerPool 中的播放器

## 使用示例

### 在组件中使用 PlayerPool

```typescript
import { playerPool } from '@/core/player-pool'
import { playerState } from '@/core/player-state'

// 创建或获取播放器
const player = await playerPool.getOrCreatePlayer({
  videoId: video.videoId,
  container: containerRef,
  playerOptions: {},
  aspectRatio: '16:9',
  autoplay: false
})

// 开始预览
playerState.startPreview(video.videoId)
await player.play()
```

### 在组件中使用 PreviewService

```typescript
import { previewService } from '@/core/preview-service'

// 打开预览层
await previewService.open(videoId, index, {
  videoList,
  playerOptions,
  baseConfig,
  styleConfig
})

// 订阅预览层状态
const unsubscribe = previewService.subscribe((state) => {
  if (state.isVisible) {
    // 预览层已打开
  }
})
```

## 下一步重构计划

### 1. 重构 VideoCard 组件

将 `playerManager` 替换为 `PlayerPool` 和 `PlayerState`：

```typescript
// 旧代码
playerManager.setContainer(index, playerContainerRef)
playerManager.createPlayer(index, video, aspectRatio)
playerManager.preview(index)

// 新代码
const player = await playerPool.getOrCreatePlayer({
  videoId: video.videoId,
  container: playerContainerRef,
  playerOptions,
  aspectRatio,
  autoplay: false
})
playerState.startPreview(video.videoId)
await player.play()
```

### 2. 重构 SwiperWidget

- 移除 `playerManager`，使用 `PlayerPool` 和 `PlayerState`
- 移除大量响应式依赖
- 使用 `PreviewService` 打开预览层

### 3. 重构 FloatWidget

- 使用 `PlayerPool` 管理播放器
- 使用 `PreviewService` 打开预览层

### 4. 重构 PreviewOverlay

- 使用 `PlayerPool` 管理播放器
- 订阅 `PreviewService` 的状态
- 减少响应式依赖

## 注意事项

1. **播放器迁移**：当播放器在不同容器间迁移时，PlayerPool 会自动处理 DOM 迁移和状态保持
2. **状态管理**：使用 PlayerState 的订阅模式，而不是响应式语句
3. **预览层复用**：PreviewService 会自动复用 PlayerPool 中的播放器，避免重新创建

## 迁移检查清单

- [ ] VideoCard 组件使用 PlayerPool
- [ ] SwiperWidget 使用新架构
- [ ] FloatWidget 使用新架构
- [ ] PreviewOverlay 使用新架构
- [ ] 移除旧的 playerManager
- [ ] 测试播放器复用功能
- [ ] 测试预览层功能
- [ ] 性能测试

