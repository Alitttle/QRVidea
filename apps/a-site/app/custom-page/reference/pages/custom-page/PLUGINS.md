# GrapesJS 插件安装和使用指南

## 概述

`grapesjs-plugin-silex` 这个包不存在。Silex 的功能分散在多个独立的插件包中。本文档说明如何选择和安装这些插件。

## 推荐的插件组合

### 方案 1: 基础版（最小配置）

适合：简单的页面编辑器，只需要基本的拖拽编辑功能

```bash
pnpm add grapesjs
```

**已集成**：基础 GrapesJS 编辑器，包含基本的块、样式编辑等功能

### 方案 2: 增强版（推荐）

适合：需要组件复用和更好的用户体验

```bash
# 基础 GrapesJS
pnpm add grapesjs

# Silex Labs 插件
pnpm add @silexlabs/grapesjs-symbols @silexlabs/grapesjs-notifications

# 常用 GrapesJS 官方插件
pnpm add grapesjs-blocks-basic grapesjs-plugin-forms
```

**功能**：

- `grapesjs-symbols`: 创建可复用的组件/符号
- `grapesjs-notifications`: 通知系统，更好的用户反馈
- `grapesjs-blocks-basic`: 更多基础组件块
- `grapesjs-plugin-forms`: 表单组件支持

### 方案 3: 完整版（数据驱动）

适合：需要动态数据绑定、API 集成等高级功能

```bash
# 基础 + 增强版的所有插件
pnpm add grapesjs \
  @silexlabs/grapesjs-symbols \
  @silexlabs/grapesjs-data-source \
  @silexlabs/grapesjs-notifications \
  @silexlabs/grapesjs-fonts \
  grapesjs-blocks-basic \
  grapesjs-plugin-forms
```

**额外功能**：

- `grapesjs-data-source`: 数据源绑定，支持 GraphQL/REST API
- `grapesjs-fonts`: 字体管理，支持 Google Fonts

## 可用的 Silex Labs 插件列表

| 插件包名                                 | 功能描述                            | 推荐度     |
| ---------------------------------------- | ----------------------------------- | ---------- |
| `@silexlabs/grapesjs-symbols`            | 创建可复用的组件/符号，支持实例同步 | ⭐⭐⭐⭐⭐ |
| `@silexlabs/grapesjs-data-source`        | 数据源绑定，支持 GraphQL，动态内容  | ⭐⭐⭐⭐   |
| `@silexlabs/grapesjs-notifications`      | 通知系统，错误/警告提示             | ⭐⭐⭐⭐   |
| `@silexlabs/grapesjs-fonts`              | 字体管理，Google Fonts 集成         | ⭐⭐⭐     |
| `@silexlabs/grapesjs-ui-suggest-classes` | CSS 类名自动补全建议                | ⭐⭐⭐     |
| `@silexlabs/grapesjs-ai-copilot`         | AI 辅助功能（SEO、可访问性优化）    | ⭐⭐       |
| `@silexlabs/grapesjs-version-flow`       | 版本升级管理                        | ⭐         |

## 安装步骤

### 1. 安装插件

根据你的需求选择方案，例如选择方案 2（增强版）：

```bash
pnpm add grapesjs @silexlabs/grapesjs-symbols @silexlabs/grapesjs-notifications grapesjs-blocks-basic grapesjs-plugin-forms
```

### 2. 更新编辑器代码

编辑 `src/pages/custom-page/editor.vue`，取消相应插件的注释：

```typescript
// 取消注释以启用插件
import symbolsPlugin from '@silexlabs/grapesjs-symbols';
import notificationsPlugin from '@silexlabs/grapesjs-notifications';
import 'grapesjs-blocks-basic';
import 'grapesjs-plugin-forms';

// 在 initEditor 函数中
const plugins = [symbolsPlugin, notificationsPlugin];
const pluginsOpts = {
  [symbolsPlugin]: {
    appendTo: '.gjs-pn-views-container'
  }
};
```

### 3. 配置插件选项

根据插件文档配置 `pluginsOpts`，例如：

```typescript
// Symbols 插件配置
pluginsOpts[symbolsPlugin] = {
  appendTo: '.gjs-pn-views-container'
};

// Data Source 插件配置（如果使用）
pluginsOpts[dataSourcePlugin] = {
  dataSources: [
    {
      id: 'api',
      type: 'graphql',
      url: 'https://your-api.com/graphql',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }
  ],
  filters: 'liquid'
};
```

## 常用 GrapesJS 官方插件

除了 Silex Labs 的插件，还有一些常用的官方插件：

| 插件包名                      | 功能描述                           |
| ----------------------------- | ---------------------------------- |
| `grapesjs-blocks-basic`       | 基础组件块（文本、图片、链接等）   |
| `grapesjs-plugin-forms`       | 表单组件（输入框、按钮、选择器等） |
| `grapesjs-blocks-flexbox`     | Flexbox 布局组件                   |
| `grapesjs-plugin-export`      | 导出功能                           |
| `grapesjs-plugin-code-editor` | 代码编辑器                         |
| `grapesjs-plugin-tabs`        | 标签页组件                         |
| `grapesjs-plugin-carousel`    | 轮播图组件                         |

安装方式：

```bash
pnpm add grapesjs-blocks-basic grapesjs-plugin-forms
```

## 从 GitHub 安装（如果 npm 上没有）

如果某个插件在 npm 上找不到，可以从 GitHub 安装：

```bash
# 例如安装 symbols 插件
pnpm add github:silexlabs/grapesjs-symbols
```

## 验证安装

安装完成后，启动项目并访问编辑器页面，检查：

1. 编辑器是否正常加载
2. 左侧面板是否显示新的组件块
3. 控制台是否有错误信息

## 故障排除

### 问题 1: 插件未生效

- 检查是否正确导入插件
- 检查插件是否添加到 `plugins` 数组
- 检查 `pluginsOpts` 配置是否正确

### 问题 2: 样式问题

某些插件可能需要额外的 CSS，检查插件文档是否需要导入样式文件：

```typescript
import 'plugin-name/dist/plugin-name.css';
```

### 问题 3: 版本兼容性

确保 GrapesJS 和插件的版本兼容，查看插件文档了解兼容的 GrapesJS 版本。

## 参考资源

- [GrapesJS 官方文档](https://grapesjs.com/docs/)
- [Silex Labs GitHub](https://github.com/silexlabs)
- [GrapesJS 插件列表](https://grapesjs.com/docs/modules/Plugins.html)

## 当前项目状态

当前项目已集成：

- ✅ GrapesJS 基础编辑器
- ⏳ Silex Labs 插件（待安装和配置）
- ⏳ 常用官方插件（待安装和配置）

根据实际需求选择合适的插件组合进行安装。
