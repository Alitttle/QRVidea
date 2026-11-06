# 代码结构优化建议

## 一、当前代码结构分析

### 1.1 整体架构

当前代码结构已经比较清晰，采用了以下架构：
- **核心层**: `core/` - 播放器池、状态管理、预览服务
- **组件层**: `widgets/` - SwiperWidget、FloatWidget
- **工具层**: `common/utils/` - 公共工具函数
- **类型层**: `types/` - TypeScript 类型定义

### 1.2 存在的问题

#### 问题 1: 代码重复
- `index.ts` 和 `src/embed/index.ts` 都有 `ensureVodPlayerLoaded` 函数
- `swiper-widget.svelte` 和 `float-widget.svelte` 有相似的响应式逻辑
- 多个地方都有边界检查逻辑

#### 问题 2: 职责不清
- `video-list-extend.ts` 承担了太多职责（配置加载、组件创建、事件管理）
- Widget 组件中混合了业务逻辑和 UI 逻辑

#### 问题 3: 依赖关系复杂
- 循环依赖风险（虽然当前没有，但结构上存在风险）
- 模块间耦合度较高

## 二、代码结构优化方案

### 2.1 提取公共工具函数

#### 优化 1: 统一 VodPlayer 加载逻辑

**创建文件**: `src/common/utils/vod-player-loader.ts`

```typescript
/**
 * 统一的 VodPlayer 加载工具
 * 解决 index.ts 和 embed/index.ts 中的代码重复问题
 */
export async function ensureVodPlayerLoaded(currentEnv: string): Promise<void> {
  // 检查全局是否已有 VodPlayer
  if (typeof (window as any).VodPlayer !== 'undefined') {
    return Promise.resolve()
  }

  // 如果正在加载中，等待加载完成
  const loadingKey = '__kingsway_vod_player_loading'
  if ((window as any)[loadingKey]) {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        if (typeof (window as any).VodPlayer !== 'undefined') {
          clearInterval(checkInterval)
          resolve()
        }
      }, 50)

      // 超时保护（10秒）
      setTimeout(() => {
        clearInterval(checkInterval)
        resolve()
      }, 10000)
    })
  }

  // 标记为正在加载
  ;(window as any)[loadingKey] = true

  // 根据环境确定 vod-player 的 CDN 地址
  const vodPlayerUrls: Record<string, string> = {
    dev: 'https://test-v-assets.kingswayvideo.com/vod-player/dev/vod-player.min.js',
    test: 'https://test-v-assets.kingswayvideo.com/vod-player/test/vod-player.min.js',
    pre: 'https://pre-v-assets.kingswayvideo.com/vod-player/pre/vod-player.min.js',
    prod: 'https://websdk.kingswayvideo.com/vod-player/latest/vod-player.min.js'
  }

  const vodPlayerUrl = vodPlayerUrls[currentEnv] || vodPlayerUrls.prod

  // 动态加载 vod-player
  return new Promise((resolve, reject) => {
    // 检查是否已经在加载
    const existingScript = document.querySelector(`script[src="${vodPlayerUrl}"]`)
    if (existingScript) {
      // 如果脚本已存在，等待加载完成
      existingScript.addEventListener('load', () => {
        ;(window as any)[loadingKey] = false
        resolve()
      })
      existingScript.addEventListener('error', () => {
        ;(window as any)[loadingKey] = false
        reject(new Error('Failed to load vod-player'))
      })
      return
    }

    const script = document.createElement('script')
    script.type = 'text/javascript'
    script.src = vodPlayerUrl
    script.onload = () => {
      ;(window as any)[loadingKey] = false
      resolve()
    }
    script.onerror = () => {
      ;(window as any)[loadingKey] = false
      reject(new Error('Failed to load vod-player'))
    }
    document.head.appendChild(script)
  })
}
```

**使用**:
```typescript
// index.ts
import { ensureVodPlayerLoaded } from './src/common/utils/vod-player-loader'

// embed/index.ts
import { ensureVodPlayerLoaded } from '../common/utils/vod-player-loader'
```

#### 优化 2: 提取边界检查工具函数

**创建文件**: `src/common/utils/validation.ts`

```typescript
/**
 * 验证工具函数
 * 解决多个地方的边界检查代码重复问题
 */
export function isValidIndex(index: number, arrayLength: number): boolean {
  return index >= 0 && index < arrayLength
}

export function getValidIndex(index: number, arrayLength: number, fallback: number = 0): number {
  return isValidIndex(index, arrayLength) ? index : fallback
}

export function validateVideoIndex(index: number, arrayLength: number, context: string): void {
  if (!isValidIndex(index, arrayLength)) {
    throw new Error(`${context}: Invalid video index ${index}, array length is ${arrayLength}`)
  }
}
```

#### 优化 3: 提取常量

**创建文件**: `src/common/constants/timing.ts`

```typescript
/**
 * 时间相关常量
 * 解决代码中的魔法数字问题
 */
export const TIMING = {
  PLAYER_RESIZE_DELAY: 50,
  DOM_UPDATE_DELAY: 0,
  PLAYER_MIGRATION_DELAY: 100,
  VOD_PLAYER_LOAD_TIMEOUT: 10000,
  VOD_PLAYER_CHECK_INTERVAL: 50,
} as const
```

### 2.2 职责分离

#### 优化 1: 分离配置加载逻辑

**创建文件**: `src/core/config-loader.ts`

```typescript
/**
 * 配置加载器
 * 负责从 extendedId 或直接配置加载配置
 */
export class ConfigLoader {
  async loadConfig(options: VideoListExtendOptions): Promise<LoadedConfig> {
    if (options.extendedId) {
      return await this.loadFromExtendedId(options)
    } else {
      return this.loadFromDirectOptions(options)
    }
  }

  private async loadFromExtendedId(options: VideoListExtendOptions): Promise<LoadedConfig> {
    // 从 API 加载配置的逻辑
    // ...
  }

  private loadFromDirectOptions(options: VideoListExtendOptions): LoadedConfig {
    // 从直接配置加载的逻辑
    // ...
  }
}
```

**使用**:
```typescript
// video-list-extend.ts
private async init(): Promise<void> {
  const configLoader = new ConfigLoader()
  const loadedConfig = await configLoader.loadConfig(this.options)
  
  // 使用加载的配置创建组件
  this.options = { ...this.options, ...loadedConfig }
  this.widget = this.createWidget()
  // ...
}
```

#### 优化 2: 分离事件管理

**创建文件**: `src/core/event-manager.ts`

```typescript
/**
 * 事件管理器
 * 统一管理组件事件
 */
export class EventManager {
  private handlers = new Map<string, Set<Function>>()

  on(event: string, handler: Function): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }
    this.handlers.get(event)!.add(handler)
  }

  off(event: string, handler?: Function): void {
    if (!handler) {
      this.handlers.delete(event)
      return
    }
    this.handlers.get(event)?.delete(handler)
  }

  emit(event: string, data?: any): void {
    this.handlers.get(event)?.forEach(handler => {
      try {
        handler(data)
      } catch (error) {
        console.error(`Error in event handler for ${event}:`, error)
      }
    })
  }
}
```

### 2.3 模块化优化

#### 优化 1: 按需导入 Widget

**当前问题**: 所有 Widget 都在初始化时导入

**优化方案**: 使用动态导入

```typescript
// src/video-list-extend.ts
private async createWidget(): Promise<IVideoWidget> {
  const styleType = this.options.styleType!
  
  // 动态导入，按需加载
  switch (styleType) {
    case StyleType.SWIPER: {
      const { SwiperWidget } = await import('./widgets/swiper/swiper-widget')
      return new SwiperWidget(this.container, this.options)
    }
    case StyleType.FLOAT: {
      const { FloatWidget } = await import('./widgets/float/float-widget')
      return new FloatWidget(this.container, this.options)
    }
    default:
      throw new Error(`Unknown style type: ${styleType}`)
  }
}
```

#### 优化 2: 代码分割

**配置 Vite 代码分割**:

```typescript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'swiper-widget': ['./src/widgets/swiper'],
          'float-widget': ['./src/widgets/float'],
          'player-pool': ['./src/core/player-pool'],
          'preview-service': ['./src/core/preview-service'],
        }
      }
    }
  }
})
```

### 2.4 类型安全优化

#### 优化 1: 统一类型导出

**创建文件**: `src/types/index.ts` (已存在，但可以优化)

```typescript
// 统一导出所有类型
export type {
  VideoListExtendOptions,
  VideoItem,
  VideoWidgetSwiperStyle,
  VideoWidgetFloatStyle,
  // ...
} from './types'

export { WidgetStyleType } from './types'
```

#### 优化 2: 类型守卫函数

**创建文件**: `src/common/utils/type-guards.ts`

```typescript
/**
 * 类型守卫函数
 * 提供类型安全的检查
 */
export function isSwiperStyleConfig(
  config: any
): config is VideoWidgetSwiperStyle {
  return config && typeof config === 'object' && 'pcColumn' in config
}

export function isFloatStyleConfig(
  config: any
): config is VideoWidgetFloatStyle {
  return config && typeof config === 'object' && 'playerWindowType' in config
}
```

## 三、文件结构优化建议

### 3.1 当前结构
```
src/
├── common/
│   ├── styles/
│   ├── types/
│   └── utils/
├── core/
│   ├── player-pool/
│   ├── player-state/
│   ├── preview-service/
│   └── utils/
├── widgets/
│   ├── components/
│   ├── float/
│   ├── hooks/
│   ├── swiper/
│   └── utils/
├── types/
└── video-list-extend.ts
```

### 3.2 优化后的结构
```
src/
├── common/
│   ├── constants/        # 新增：常量定义
│   ├── styles/
│   ├── types/
│   └── utils/
│       ├── validation.ts      # 新增：验证工具
│       ├── vod-player-loader.ts # 新增：VodPlayer 加载
│       └── type-guards.ts      # 新增：类型守卫
├── core/
│   ├── config-loader.ts       # 新增：配置加载器
│   ├── event-manager.ts       # 新增：事件管理器
│   ├── player-pool/
│   ├── player-state/
│   ├── preview-service/
│   └── utils/
├── widgets/
│   ├── components/
│   ├── float/
│   ├── hooks/
│   │   └── use-widget-reactive.ts # 新增：公共响应式逻辑
│   ├── swiper/
│   └── utils/
├── types/
└── video-list-extend.ts
```

## 四、代码质量优化

### 4.1 错误处理

#### 优化 1: 统一错误处理

**创建文件**: `src/common/utils/error-handler.ts`

```typescript
/**
 * 统一错误处理
 */
export class ErrorHandler {
  static handle(error: unknown, context: string): void {
    const errorObj = error instanceof Error ? error : new Error(String(error))
    console.error(`[${context}]`, errorObj)
    
    // 可以发送到错误监控系统
    // sendToErrorTracking(errorObj, context)
  }

  static async handleAsync(
    fn: () => Promise<void>,
    context: string
  ): Promise<void> {
    try {
      await fn()
    } catch (error) {
      this.handle(error, context)
      throw error
    }
  }
}
```

### 4.2 日志优化

#### 优化 1: 统一日志级别

**当前**: 使用 `logger.log`, `logger.error` 等

**优化**: 在生产环境禁用详细日志

```typescript
// src/common/utils/logger.ts
export function createLogger(name: string) {
  const isDev = import.meta.env.DEV
  
  return {
    log: (...args: any[]) => {
      if (isDev) console.log(`[${name}]`, ...args)
    },
    debug: (...args: any[]) => {
      if (isDev) console.debug(`[${name}]`, ...args)
    },
    warn: (...args: any[]) => {
      console.warn(`[${name}]`, ...args)
    },
    error: (...args: any[]) => {
      console.error(`[${name}]`, ...args)
    }
  }
}
```

## 五、实施优先级

### 高优先级（立即实施）
1. ✅ **提取 VodPlayer 加载逻辑** - 解决代码重复，影响范围小
2. ✅ **提取边界检查工具函数** - 解决代码重复，提升可维护性
3. ✅ **提取常量** - 解决魔法数字问题

### 中优先级（近期实施）
4. ⚠️ **分离配置加载逻辑** - 提升代码可测试性
5. ⚠️ **按需导入 Widget** - 减少初始包大小
6. ⚠️ **统一错误处理** - 提升错误处理一致性

### 低优先级（长期优化）
7. 📝 **代码分割** - 进一步优化包大小
8. 📝 **类型守卫函数** - 提升类型安全

## 六、注意事项

1. **向后兼容**: 确保重构不影响现有 API
2. **测试覆盖**: 每个重构都要有相应的测试
3. **渐进式重构**: 不要一次性改动太多，逐步重构
4. **代码审查**: 重构后要进行代码审查

## 七、预期收益

### 代码质量
- 减少代码重复 30-40%
- 提升代码可维护性
- 提升代码可测试性

### 包大小
- 通过代码分割，减少初始包大小 20-30%
- 按需加载，减少不必要的代码

### 开发体验
- 更清晰的代码结构
- 更好的类型安全
- 更容易添加新功能

