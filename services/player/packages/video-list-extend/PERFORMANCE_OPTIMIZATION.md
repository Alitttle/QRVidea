# 性能优化和代码结构优化建议

## 一、首次渲染性能瓶颈分析

### 1.1 主要性能问题

#### 🔴 高优先级问题

1. **VodPlayer 动态加载阻塞首次渲染**
   - **位置**: `index.ts` 和 `src/embed/index.ts`
   - **问题**: 在初始化时必须等待 vod-player 脚本加载完成，阻塞首次渲染
   - **影响**: 首次渲染延迟可能达到 1-3 秒（取决于网络速度）

2. **API 请求阻塞渲染**
   - **位置**: `src/video-list-extend.ts` 的 `init()` 方法
   - **问题**: 使用 `extendedId` 时，必须等待两个 API 请求完成才能渲染
   - **影响**: 首次渲染延迟可能达到 500ms-2s（取决于 API 响应速度）

3. **Swiper 组件注册和初始化**
   - **位置**: `src/widgets/swiper/swiper-widget.svelte`
   - **问题**: `register()` 调用会注册 web components，可能阻塞渲染
   - **影响**: 首次渲染延迟约 50-200ms

4. **播放器创建延迟**
   - **位置**: `src/core/player-pool/player-pool.ts` 和 `src/widgets/utils/player-utils.ts`
   - **问题**: 首次创建播放器需要等待 VodPlayer 加载，即使已经加载也可能需要初始化时间
   - **影响**: 首次播放器创建延迟约 100-500ms

#### 🟡 中优先级问题

5. **MutationObserver 监听整个文档**
   - **位置**: `index.ts` 第 111-142 行
   - **问题**: 监听整个 `document.body` 或 `document.documentElement` 的变化，可能影响性能
   - **影响**: 在 DOM 变化频繁的页面可能影响性能

6. **响应式语句过多**
   - **位置**: `swiper-widget.svelte` 和 `float-widget.svelte`
   - **问题**: 大量 `$:` 响应式语句可能导致不必要的重新计算
   - **影响**: 在数据变化时可能触发多次重新计算

7. **同步等待 VodPlayer**
   - **位置**: `src/widgets/utils/player-utils.ts` 的 `waitForVodPlayer`
   - **问题**: 使用 `setInterval` 轮询检查，每 50ms 检查一次，最多等待 10 秒
   - **影响**: 如果 VodPlayer 未加载，会浪费 CPU 资源

### 1.2 性能优化建议

#### 优化 1: 延迟加载 VodPlayer（推荐 ⭐⭐⭐）

**问题**: 当前在初始化时必须等待 vod-player 加载完成

**解决方案**: 
- 将 vod-player 的加载改为非阻塞方式
- 先渲染 UI 骨架屏，播放器按需加载
- 使用 `requestIdleCallback` 或 `setTimeout` 延迟加载

**实现示例**:
```typescript
// index.ts
async function ensureVodPlayerLoaded(currentEnv: string): Promise<void> {
  // 如果已经加载，直接返回
  if (typeof (window as any).VodPlayer !== 'undefined') {
    return Promise.resolve()
  }

  // 使用 requestIdleCallback 延迟加载（如果支持）
  if ('requestIdleCallback' in window) {
    return new Promise((resolve, reject) => {
      requestIdleCallback(() => {
        loadVodPlayerScript(currentEnv).then(resolve).catch(reject)
      }, { timeout: 5000 })
    })
  }

  // 否则延迟 100ms 后加载，不阻塞首次渲染
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      loadVodPlayerScript(currentEnv).then(resolve).catch(reject)
    }, 100)
  })
}
```

**收益**: 
- 首次渲染时间减少 1-3 秒
- 用户体验提升（先看到 UI，播放器稍后加载）

#### 优化 2: 并行加载 API 数据（推荐 ⭐⭐⭐）

**问题**: 当前串行执行两个 API 请求

**解决方案**: 
- 如果两个 API 请求不依赖，可以并行执行
- 使用 `Promise.all` 或 `Promise.allSettled`

**实现示例**:
```typescript
// src/video-list-extend.ts
private async loadFromExtendedId(): Promise<void> {
  if (!this.options.extendedId) {
    throw new Error('extendedId 不能为空')
  }

  // 并行执行两个请求
  const [detail, videoListResponse] = await Promise.all([
    getExtendedDetail(
      this.options.extendedId,
      this.options.baseConfig?.apiDomain
    ),
    // 注意：这里需要先获取 classifyId，所以可能需要先请求 detail
    // 如果 classifyId 可以从其他地方获取，可以并行
    // 否则只能串行
  ])

  // 或者，如果 classifyId 已知，可以并行：
  // const [detail, videoListResponse] = await Promise.all([
  //   getExtendedDetail(...),
  //   getVideoList(classifyId, ...)
  // ])
}
```

**收益**: 
- API 请求时间减少 50%（如果可并行）
- 首次渲染时间减少 500ms-1s

#### 优化 3: 懒加载 Swiper（推荐 ⭐⭐）

**问题**: Swiper 组件注册可能阻塞渲染

**解决方案**: 
- 延迟 Swiper 的注册和初始化
- 使用动态导入

**实现示例**:
```typescript
// src/widgets/swiper/swiper-widget.svelte
let swiperRegistered = false

onMount(async () => {
  // 延迟注册 Swiper
  if (!swiperRegistered) {
    // 使用 requestIdleCallback 延迟注册
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => {
        register()
        swiperRegistered = true
      })
    } else {
      setTimeout(() => {
        register()
        swiperRegistered = true
      }, 0)
    }
  }
})
```

**收益**: 
- 首次渲染时间减少 50-200ms
- 减少初始 JavaScript 执行时间

#### 优化 4: 优化 MutationObserver（推荐 ⭐⭐）

**问题**: MutationObserver 监听整个文档，可能影响性能

**解决方案**: 
- 限制监听范围
- 使用防抖或节流
- 只在需要时启用

**实现示例**:
```typescript
// index.ts
if (typeof MutationObserver !== 'undefined') {
  let debounceTimer: number | null = null
  
  const observer = new MutationObserver((mutations) => {
    // 防抖处理
    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }
    
    debounceTimer = window.setTimeout(() => {
      const hasNewElements = mutations.some((mutation) => {
        return Array.from(mutation.addedNodes).some((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const elem = node as HTMLElement
            return (
              elem.hasAttribute('data-kingsway-video-list-extend') ||
              elem.querySelector('[data-kingsway-video-list-extend]')
            )
          }
          return false
        })
      })

      if (hasNewElements) {
        initEmbed(currentEnv).catch((error) => {
          console.error('[VideoListExtend] Failed to init embed:', error)
        })
      }
    }, 100) // 防抖 100ms
  })

  // 只监听 body 的直接子元素变化，而不是整个子树
  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: false // 改为 false，只监听直接子元素
  })
}
```

**收益**: 
- 减少 MutationObserver 的性能影响
- 在 DOM 变化频繁的页面提升性能

#### 优化 5: 减少响应式语句（推荐 ⭐）

**问题**: 大量 `$:` 响应式语句可能导致不必要的重新计算

**解决方案**: 
- 合并相关的响应式逻辑
- 使用 `$effect` (Svelte 5) 或更精确的依赖
- 添加缓存机制

**实现示例**:
```typescript
// swiper-widget.svelte
// 合并相关的响应式逻辑
$: {
  // 只在相关值变化时执行
  if (currentIndex !== lastPreviewIndex) {
    lastPreviewIndex = currentIndex
    isMini = false
  }
  
  if (!enablePictureInPicture && isMini) {
    isMini = false
  }
  
  // 只在 isVisible 变化时更新
  if (isVisible) {
    updatePlayersTriggerIntercept()
  }
}
```

**收益**: 
- 减少不必要的重新计算
- 提升运行时性能

#### 优化 6: 使用 Intersection Observer 延迟加载播放器（推荐 ⭐⭐⭐）

**问题**: 播放器在首次渲染时可能立即创建，即使不在视口中

**解决方案**: 
- 使用 Intersection Observer 检测元素是否进入视口
- 只在元素可见时创建播放器

**实现示例**:
```typescript
// src/widgets/swiper/video-card.svelte
let isInViewport = false
let intersectionObserver: IntersectionObserver | null = null

onMount(() => {
  if (!playerContainerRef) return

  // 使用 Intersection Observer 检测是否在视口中
  intersectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        isInViewport = entry.isIntersecting
        if (isInViewport && !isPlayerReady) {
          // 延迟创建播放器
          initPlayer()
        }
      })
    },
    {
      rootMargin: '50px' // 提前 50px 开始加载
    }
  )

  intersectionObserver.observe(playerContainerRef)
})

onDestroy(() => {
  if (intersectionObserver) {
    intersectionObserver.disconnect()
  }
})
```

**收益**: 
- 减少初始播放器创建数量
- 提升首次渲染性能
- 节省内存和 CPU 资源

## 二、代码结构优化建议

### 2.1 代码重复问题

#### 问题 1: VodPlayer 加载逻辑重复
- **位置**: `index.ts` 和 `src/embed/index.ts` 都有 `ensureVodPlayerLoaded` 函数
- **建议**: 提取到公共工具文件

#### 问题 2: 响应式逻辑重复
- **位置**: `swiper-widget.svelte` 和 `float-widget.svelte` 有相似的响应式逻辑
- **建议**: 提取到公共 composable 或 hook

### 2.2 代码结构优化

#### 优化 1: 提取公共工具函数

**创建文件**: `src/common/utils/vod-player-loader.ts`

```typescript
/**
 * 统一的 VodPlayer 加载工具
 */
export async function ensureVodPlayerLoaded(currentEnv: string): Promise<void> {
  // 统一的加载逻辑
  // ...
}
```

#### 优化 2: 提取响应式逻辑

**创建文件**: `src/widgets/hooks/use-widget-reactive.ts`

```typescript
/**
 * 公共的响应式逻辑 hook
 */
export function useWidgetReactive(config: {
  currentIndex: Writable<number>
  videoList: Writable<VideoItem[]>
  // ...
}) {
  // 统一的响应式逻辑
  // ...
}
```

### 2.3 模块化优化

#### 优化 1: 按需导入

**问题**: 当前可能导入了所有模块，即使不使用

**解决方案**: 
- 使用动态导入 (`import()`) 按需加载
- 代码分割

**示例**:
```typescript
// src/video-list-extend.ts
private async createWidget(): Promise<IVideoWidget> {
  const styleType = this.options.styleType!
  
  if (styleType === StyleType.SWIPER) {
    const { SwiperWidget } = await import('./widgets/swiper/swiper-widget')
    return new SwiperWidget(this.container, this.options)
  } else if (styleType === StyleType.FLOAT) {
    const { FloatWidget } = await import('./widgets/float/float-widget')
    return new FloatWidget(this.container, this.options)
  }
  
  throw new Error(`Unknown style type: ${styleType}`)
}
```

## 三、性能优化优先级

### 高优先级（立即实施）
1. ✅ **延迟加载 VodPlayer** - 收益最大，实施简单
2. ✅ **使用 Intersection Observer 延迟加载播放器** - 收益大，实施中等
3. ✅ **优化 MutationObserver** - 收益中等，实施简单

### 中优先级（近期实施）
4. ⚠️ **并行加载 API 数据** - 收益中等，需要检查 API 依赖关系
5. ⚠️ **懒加载 Swiper** - 收益中等，实施简单
6. ⚠️ **减少响应式语句** - 收益中等，需要仔细测试

### 低优先级（长期优化）
7. 📝 **代码结构优化** - 提升可维护性，不影响性能
8. 📝 **模块化优化** - 减少初始包大小

## 四、实施建议

### 阶段 1: 快速优化（1-2 天）
1. 延迟加载 VodPlayer
2. 优化 MutationObserver
3. 使用 Intersection Observer 延迟加载播放器

### 阶段 2: 中期优化（3-5 天）
1. 并行加载 API 数据（如果可行）
2. 懒加载 Swiper
3. 减少响应式语句

### 阶段 3: 长期优化（1-2 周）
1. 代码结构优化
2. 模块化优化
3. 添加性能监控

## 五、性能监控建议

### 添加性能指标
```typescript
// src/common/utils/performance.ts
export function measurePerformance(name: string, fn: () => void | Promise<void>) {
  const start = performance.now()
  const result = fn()
  
  if (result instanceof Promise) {
    return result.finally(() => {
      const duration = performance.now() - start
      console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`)
      // 可以发送到监控系统
    })
  } else {
    const duration = performance.now() - start
    console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`)
  }
}

// 使用示例
await measurePerformance('init', async () => {
  await this.init()
})
```

## 六、预期收益

### 首次渲染时间优化
- **当前**: 约 2-5 秒（取决于网络和 API 响应）
- **优化后**: 约 0.5-1.5 秒
- **提升**: 60-70% 的性能提升

### 运行时性能优化
- 减少不必要的重新计算
- 减少内存占用（延迟加载播放器）
- 提升交互响应速度

## 七、注意事项

1. **向后兼容**: 确保优化不影响现有功能
2. **测试覆盖**: 每个优化都要有相应的测试
3. **渐进式优化**: 不要一次性改动太多，逐步优化
4. **性能监控**: 添加性能监控，确保优化有效

