# 超级二维码功能说明

## 功能概述

超级二维码功能允许用户通过可视化编辑器创建和编辑页面，类似低代码平台。当前实现基于 GrapesJS 编辑器。

## 已实现功能

1. **页面列表管理**
   - 查看所有超级二维码
   - 搜索页面
   - 删除页面
   - 编辑页面

2. **页面编辑器**
   - 基于 GrapesJS 的可视化编辑器
   - 支持拖拽式页面编辑
   - 支持设备预览（Desktop、Tablet、Mobile）
   - 支持样式编辑和属性编辑

3. **发布功能**
   - 生成 HTML、CSS、JS 文件
   - 上传到 OSS（阿里云对象存储）
   - 调用服务端 API 保存页面信息

## 文件结构

```
src/pages/custom-page/
├── index.vue          # 页面列表
├── editor.vue         # 页面编辑器
└── README.md          # 说明文档

src/apis/
└── custom-page.ts     # API 接口定义
```

## 使用说明

### 1. 安装依赖

首先需要安装 GrapesJS：

```bash
pnpm add grapesjs
```

### 2. 访问功能

1. 在左侧导航栏点击"超级二维码"
2. 点击「创建二维码」创建新页面
3. 在编辑器中拖拽组件进行页面设计
4. 点击"保存"保存草稿
5. 点击"发布"发布页面

## 关于 Silex 插件

**重要说明**：`grapesjs-plugin-silex` 这个包不存在。Silex 的功能分散在多个独立的插件包中。

### 推荐的插件组合

#### 方案 1: 基础版（当前实现）

```bash
pnpm add grapesjs
```

已集成基础 GrapesJS 编辑器。

#### 方案 2: 增强版（推荐）

```bash
pnpm add grapesjs @silexlabs/grapesjs-symbols @silexlabs/grapesjs-notifications grapesjs-blocks-basic grapesjs-plugin-forms
```

#### 方案 3: 完整版（数据驱动）

```bash
pnpm add grapesjs @silexlabs/grapesjs-symbols @silexlabs/grapesjs-data-source @silexlabs/grapesjs-notifications @silexlabs/grapesjs-fonts grapesjs-blocks-basic grapesjs-plugin-forms
```

### 详细说明

请查看 [PLUGINS.md](./PLUGINS.md) 了解：

- 所有可用的 Silex Labs 插件列表
- 每个插件的功能描述
- 详细的安装和配置步骤
- 故障排除指南

## API 接口说明

### 获取页面列表

```
GET /custom-page/list
参数: page, pageSize, keyword
```

### 获取页面详情

```
GET /custom-page/:id
```

### 创建页面

```
POST /custom-page/create
参数: pageName, description
```

### 更新页面

```
POST /custom-page/:id/update
参数: pageName, description, htmlUrl, cssUrl, jsUrl, status
```

### 发布页面

```
POST /custom-page/:id/publish
参数: htmlUrl, cssUrl, jsUrl
```

### 删除页面

```
POST /custom-page/:id/delete
```

## OSS 上传说明

发布页面时，系统会：

1. 生成完整的 HTML 文档（包含 CSS 和 JS）
2. 获取 OSS 凭证（使用现有的 `getOssCredentialApi`）
3. 上传 HTML、CSS、JS 文件到 OSS
4. 将 OSS URL 传给服务端保存

如果 OSS 上传失败，会在控制台输出生成的 HTML/CSS/JS 内容，方便调试。

## 后续优化建议

1. **添加 Silex 插件支持**：根据实际需求集成 Silex 相关插件
2. **改进编辑器布局**：优化编辑器的 UI/UX
3. **添加更多组件**：扩展可用的页面组件库
4. **预览功能**：添加页面预览功能
5. **模板功能**：支持页面模板
6. **版本管理**：支持页面版本历史

## 注意事项

1. 当前实现是技术调研版本，主要用于测试 GrapesJS 在 Vue 项目中的可行性
2. OSS 上传功能如果失败，会 fallback 到控制台输出
3. 服务端 API 需要根据实际后端接口进行调整
4. 建议在使用前先运行 `pnpm install` 安装依赖
