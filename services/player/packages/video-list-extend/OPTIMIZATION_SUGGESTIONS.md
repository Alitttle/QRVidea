# 代码优化建议

## 1. 提取公共的迁移逻辑 ⭐⭐⭐

### 问题
`swiper-widget.svelte` 和 `float-widget.svelte` 中的 `handlePreviewClose` 有大量重复代码，特别是检查 `isStillVisible` 和迁移播放器的逻辑。

### 建议
创建一个公共的工具函数来处理迁移逻辑：

```typescript
// src/common/utils/preview-migration.ts
export async function migratePlayerOnPreviewClose(
  previewCurrentIndex: number,
  videoList: VideoItem[],
  targetContainer: HTMLElement | null,
  widgetOwnerId: string
): Promise<void> {
  if (previewCurrentIndex < 0 || previewCurrentIndex >= videoList.length) {
    return
  }

  const currentVideo = videoList[previewCurrentIndex]
  if (!currentVideo || !targetContainer) {
    return
  }

  const player = playerPool.getPlayer(currentVideo.videoId)
  if (player) {
    try {
      await playerPool.migratePlayer(currentVideo.videoId, targetContainer)
    } catch (e) {
      // 迁移失败则忽略，让后续 hover 再创建
      console.warn('[PreviewMigration] Migration failed:', e)
    }
  }
}

export function shouldClosePreview(
  widgetOwnerId: string
): boolean {
  return !(previewService.isVisible && previewService.ownerId === widgetOwnerId)
}
```

### 优化后的代码
```typescript
// swiper-widget.svelte
import { migratePlayerOnPreviewClose, shouldClosePreview } from '@/common/utils/preview-migration'

async function handlePreviewClose(previewCurrentIndex: number) {
  if (shouldClosePreview(widgetOwnerId)) {
    previewService.close(widgetOwnerId)
  }

  await migratePlayerOnPreviewClose(
    previewCurrentIndex,
    videoList,
    cardContainers[previewCurrentIndex],
    widgetOwnerId
  )

  // 更新当前索引的逻辑...
}
```

**收益**：
- 减少代码重复
- 提高可维护性
- 统一错误处理

---

## 2. 优化响应式语句 ⭐⭐

### 问题
`preview-overlay.svelte` 中有多个响应式语句，可能导致不必要的重新计算：

```svelte
$: if (currentIndex !== lastPreviewIndex) {
  lastPreviewIndex = currentIndex
  isMini = false
}

$: if (!enablePictureInPicture && isMini) {
  isMini = false
  updatePlayersTriggerIntercept()
}

$: if (isVisible) {
  updatePlayersTriggerIntercept()
}
```

### 建议
合并相关的响应式逻辑，减少执行次数：

```svelte
// 合并 isMini 相关的逻辑
$: {
  if (currentIndex !== lastPreviewIndex) {
    lastPreviewIndex = currentIndex
    isMini = false
  }
  
  if (!enablePictureInPicture && isMini) {
    isMini = false
  }
  
  // 只在 isMini 或 isVisible 变化时更新
  if (isVisible) {
    updatePlayersTriggerIntercept()
  }
}
```

或者使用 `$effect` (Svelte 5) 或更精确的依赖：

```svelte
$: if (isVisible && (isMini !== undefined)) {
  updatePlayersTriggerIntercept()
}
```

**收益**：
- 减少不必要的函数调用
- 提高性能

---

## 3. 优化 updatePlayersTriggerIntercept 性能 ⭐⭐

### 问题
`updatePlayersTriggerIntercept` 在每次 `isVisible` 变化时都会遍历所有视频，即使 `isMini` 没有变化。

### 建议
添加缓存机制，只在 `isMini` 实际变化时更新：

```typescript
let lastIsMini: boolean | undefined = undefined

function updatePlayersTriggerIntercept() {
  // 如果 isMini 没有变化，跳过更新
  if (lastIsMini === isMini) {
    return
  }
  lastIsMini = isMini

  const triggerIntercept = isMini
    ? (triggerMethod: TriggerMethod) => {
        return triggerMethod === TriggerMethod.Click
      }
    : undefined

  videoList.forEach((video) => {
    const player = playerPool.getPlayer(video.videoId)
    if (player && 'playerOptions' in player && player.playerOptions) {
      player.playerOptions.triggerIntercept = triggerIntercept
    }
  })
}
```

**收益**：
- 减少不必要的遍历
- 提高性能，特别是在视频列表很长时

---

## 4. 统一 onClose 调用逻辑 ⭐

### 问题
`onClose` 在多个地方被调用，逻辑分散，容易出错。

### 建议
创建一个统一的函数来处理 `onClose` 调用：

```typescript
function triggerPlayerMigration(index: number, reason: 'close' | 'switch' | 'mini') {
  // 验证索引有效性
  if (index < 0 || index >= videoList.length) {
    return
  }

  // 根据原因决定是否设置标志
  if (reason === 'close') {
    onCloseCalled = true
  }

  onClose?.(index)
}
```

然后在各个地方使用：

```typescript
// 用户点击关闭
function handleClose() {
  // ...
  triggerPlayerMigration(activeIndex, 'close')
  previewService.close(ownerId)
}

// 切换视频
$: if (isVisible && currentIndex !== lastPropCurrentIndex) {
  // ...
  triggerPlayerMigration(previousIndex, 'switch')
}

// 预览关闭
} else if (!isVisible && wasVisible) {
  if (!onCloseCalled) {
    triggerPlayerMigration(indexToMigrate, 'close')
  }
}
```

**收益**：
- 统一调用逻辑
- 更容易追踪和调试
- 减少重复的边界检查

---

## 5. 提取边界检查工具函数 ⭐

### 问题
多个地方都有 `index >= 0 && index < videoList.length` 的检查。

### 建议
创建工具函数：

```typescript
// src/common/utils/validation.ts
export function isValidIndex(index: number, arrayLength: number): boolean {
  return index >= 0 && index < arrayLength
}

export function getValidIndex(index: number, arrayLength: number, fallback: number = 0): number {
  return isValidIndex(index, arrayLength) ? index : fallback
}
```

使用：

```typescript
if (isValidIndex(previewCurrentIndex, videoList.length)) {
  // ...
}

const indexToMigrate = getValidIndex(activeIndex, videoList.length, currentIndex)
```

**收益**：
- 减少重复代码
- 统一验证逻辑

---

## 6. 优化 Swiper 实例获取 ⭐

### 问题
多处使用 `(swiperEl as any).swiper`，类型不安全。

### 建议
使用已有的 `getSwiperInstance` 工具函数（如果存在），或创建类型安全的包装：

```typescript
import { getSwiperInstance } from '@/common/utils/swiper-types'

function getSwiper() {
  if (!swiperEl) return null
  return getSwiperInstance(swiperEl)
}

// 使用
const swiper = getSwiper()
if (swiper) {
  swiper.slideTo(activeIndex)
}
```

**收益**：
- 类型安全
- 代码更清晰

---

## 7. 使用常量替代魔法数字 ⭐

### 问题
代码中有硬编码的延迟时间：

```typescript
await new Promise((resolve) => setTimeout(resolve, 50))
await new Promise((resolve) => setTimeout(resolve, 0))
setTimeout(async () => { ... }, 100)
```

### 建议
定义常量：

```typescript
// src/common/constants/timing.ts
export const TIMING = {
  PLAYER_RESIZE_DELAY: 50,
  DOM_UPDATE_DELAY: 0,
  PLAYER_MIGRATION_DELAY: 100,
} as const
```

**收益**：
- 更容易调整和维护
- 代码意图更清晰

---

## 优先级建议

1. **高优先级**：提取公共的迁移逻辑（减少重复代码）
2. **中优先级**：优化 `updatePlayersTriggerIntercept` 性能
3. **低优先级**：其他优化（代码质量提升）

---

## 注意事项

- 优化时要确保不影响现有功能
- 建议先添加单元测试，再进行重构
- 逐步优化，不要一次性改动太多

