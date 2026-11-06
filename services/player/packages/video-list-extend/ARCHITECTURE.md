# Video List Extend 新架构设计

## 问题分析

### 当前问题
1. **播放器管理混乱**：轮播、悬浮、预览各自创建播放器，无法复用
2. **响应式依赖混乱**：大量 `$:` 导致难以追踪执行流程
3. **性能问题**：列表变化、配置变化都会销毁所有播放器并重新创建
4. **播放器无法复用**：预览层打开时重新创建播放器，浪费资源
5. **扩展性差**：预览层和组件耦合，添加新组件困难

## 新架构设计

### 核心原则

1. **播放器池（Player Pool）**：全局统一的播放器管理，按 `videoId` 缓存播放器实例
2. **状态管理（State Management）**：使用明确的状态机管理播放状态，减少响应式依赖
3. **预览层解耦（Preview Layer Decoupling）**：预览层作为独立服务，可以复用任何播放器
4. **组件职责分离（Component Separation）**：组件只负责 UI 展示和交互，不直接管理播放器

### 架构层次

```
┌─────────────────────────────────────────────────────────┐
│                    Widget Components                     │
│  (SwiperWidget, FloatWidget, GridWidget, etc.)          │
│  - 只负责 UI 展示和交互                                   │
│  - 通过 PlayerState 和 PlayerPool 操作播放器             │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│                    PreviewService                        │
│  - 独立的预览层服务                                       │
│  - 可以复用 PlayerPool 中的播放器                         │
│  - 支持画中画模式                                         │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│                    PlayerState                           │
│  - 管理当前播放的视频、播放状态                            │
│  - 提供统一的状态接口                                     │
│  - 减少响应式依赖                                         │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│                    PlayerPool                            │
│  - 全局单例，管理所有播放器实例                            │
│  - 按 videoId 缓存播放器                                  │
│  - 支持播放器复用和迁移                                   │
└─────────────────────────────────────────────────────────┘
```

### 核心模块设计

#### 1. PlayerPool（播放器池）

**职责：**
- 管理所有播放器实例，按 `videoId` 缓存
- 提供播放器的创建、获取、销毁接口
- 支持播放器在不同容器间迁移（用于预览层复用）

**接口：**
```typescript
interface PlayerPool {
  // 获取或创建播放器
  getOrCreatePlayer(videoId: string, config: PlayerConfig): Promise<Player>
  
  // 获取播放器（不创建）
  getPlayer(videoId: string): Player | null
  
  // 迁移播放器到新容器（用于预览层复用）
  migratePlayer(videoId: string, newContainer: HTMLElement): Promise<void>
  
  // 销毁播放器
  destroyPlayer(videoId: string): void
  
  // 销毁所有播放器
  destroyAll(): void
  
  // 清理未使用的播放器（LRU）
  cleanupUnused(maxSize?: number): void
}
```

**关键特性：**
- 播放器按 `videoId` 缓存，相同视频只创建一个播放器
- 支持播放器在不同容器间迁移，实现预览层复用
- LRU 缓存策略，自动清理未使用的播放器

#### 2. PlayerState（播放状态管理）

**职责：**
- 管理当前播放的视频、播放状态
- 提供统一的状态接口
- 减少响应式依赖

**接口：**
```typescript
interface PlayerState {
  // 当前播放的视频 ID
  currentVideoId: string | null
  
  // 当前播放的索引
  currentIndex: number
  
  // 播放状态
  isPlaying: boolean
  
  // 预览中的视频 ID 集合
  previewingVideoIds: Set<string>
  
  // 设置当前播放的视频
  setCurrentVideo(videoId: string, index: number): void
  
  // 开始播放
  play(): void
  
  // 暂停播放
  pause(): void
  
  // 开始预览
  startPreview(videoId: string): void
  
  // 停止预览
  stopPreview(videoId: string): void
  
  // 订阅状态变化
  subscribe(callback: (state: PlayerState) => void): () => void
}
```

**关键特性：**
- 使用明确的 API 而不是响应式依赖
- 支持订阅模式，组件可以按需订阅状态变化
- 统一管理播放和预览状态

#### 3. PreviewService（预览服务）

**职责：**
- 独立的预览层服务
- 可以复用 PlayerPool 中的播放器
- 支持画中画模式

**接口：**
```typescript
interface PreviewService {
  // 打开预览层
  open(videoId: string, index: number, options?: PreviewOptions): Promise<void>
  
  // 关闭预览层
  close(): void
  
  // 切换到画中画模式
  enterPictureInPicture(): void
  
  // 退出画中画模式
  exitPictureInPicture(): void
  
  // 切换视频
  switchVideo(videoId: string, index: number): void
  
  // 订阅预览层状态
  subscribe(callback: (state: PreviewState) => void): () => void
}
```

**关键特性：**
- 独立于具体组件，可以被任何组件使用
- 复用 PlayerPool 中的播放器，避免重新创建
- 支持从轮播、悬浮等场景无缝切换到预览层

#### 4. Widget Components（组件层）

**职责：**
- 只负责 UI 展示和交互
- 通过 PlayerState 和 PlayerPool 操作播放器
- 不直接管理播放器生命周期

**示例：SwiperWidget**
```typescript
class SwiperWidget {
  private playerPool: PlayerPool
  private playerState: PlayerState
  private previewService: PreviewService
  
  // 组件只负责 UI 展示
  // 播放器操作通过 PlayerState 和 PlayerPool
  // 预览层操作通过 PreviewService
}
```

### 数据流

#### 场景 1：轮播中悬浮预览视频

```
用户鼠标悬浮 → VideoCard 组件
  → 调用 PlayerState.startPreview(videoId)
  → PlayerPool.getOrCreatePlayer(videoId)
  → 如果播放器不存在，创建新播放器
  → 如果播放器存在，复用现有播放器
  → 播放器开始预览
```

#### 场景 2：从轮播打开预览层

```
用户点击视频卡片 → SwiperWidget
  → 调用 PreviewService.open(videoId, index)
  → PreviewService 检查 PlayerPool 中是否有该播放器
  → 如果有，迁移播放器到预览层容器（保留播放进度）
  → 如果没有，创建新播放器
  → 打开预览层
```

#### 场景 3：视频列表变化

```
视频列表更新 → Widget 组件
  → 更新 UI（不销毁播放器）
  → PlayerPool 保持现有播放器缓存
  → 只有真正不需要的播放器才会被清理（LRU）
```

### 性能优化

1. **播放器复用**：相同视频只创建一个播放器实例
2. **延迟创建**：播放器按需创建，不预创建
3. **LRU 缓存**：自动清理未使用的播放器
4. **播放器迁移**：预览层复用现有播放器，保留播放进度
5. **减少响应式依赖**：使用明确的 API 调用，减少 `$:` 使用

### 扩展性

1. **添加新组件**：只需实现 UI 展示，通过 PlayerState 和 PlayerPool 操作播放器
2. **预览层通用化**：PreviewService 可以被任何组件使用
3. **播放器管理统一化**：所有播放器操作都通过 PlayerPool，易于维护

### 迁移策略

1. **阶段 1**：实现 PlayerPool 和 PlayerState
2. **阶段 2**：实现 PreviewService
3. **阶段 3**：重构 SwiperWidget 使用新架构
4. **阶段 4**：重构 FloatWidget 使用新架构
5. **阶段 5**：清理旧代码

### 注意事项

1. **播放器迁移**：需要确保播放器在不同容器间迁移时保持状态
2. **事件处理**：播放器事件需要正确转发到 PlayerState
3. **内存管理**：LRU 缓存策略需要合理设置缓存大小
4. **向后兼容**：迁移过程中需要保持 API 兼容性

