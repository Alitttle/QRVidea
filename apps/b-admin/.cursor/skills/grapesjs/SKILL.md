---
name: grapesjs
description: GrapesJS Web Builder Framework 使用指南。用于创建拖拽式页面/模板编辑器、自定义组件、Blocks、富文本、存储与导出。适用场景：(1) 集成 GrapesJS 到 Vue/React 项目，(2) 定义自定义组件类型 (DomComponents.addType)，(3) 配置 Block Manager、Storage、Device Manager，(4) 替换富文本编辑器 (setCustomRte)，(5) 插件开发与事件监听。
---

# GrapesJS Skill

GrapesJS 是多用途 Web Builder 框架，支持拖拽构建 HTML 结构（网页、Newsletter、MJML 等）。官方文档：<https://grapesjs.com/docs/>

## 安装与导入

```bash
pnpm add grapesjs
```

```ts
import grapesjs from 'grapesjs';
import 'grapesjs/dist/css/grapes.min.css';
```

## 快速初始化

```ts
const editor = grapesjs.init({
  container: '#gjs', // 或 HTMLElement
  height: '300px',
  width: 'auto',
  fromElement: true, // 从容器 HTML 初始化
  storageManager: false,
  panels: { defaults: [] }
});
```

## 核心模块速查

| 模块                | 用途                                                 | 参考                                                           |
| ------------------- | ---------------------------------------------------- | -------------------------------------------------------------- |
| **Components**      | 自定义组件类型、Model/View、isComponent              | [references/components.md](references/components.md)           |
| **Blocks**          | 可拖拽块、BlockManager.add                           | [references/blocks.md](references/blocks.md)                   |
| **Storage**         | 本地/远程存储、getProjectData、loadProjectData       | [references/storage.md](references/storage.md)                 |
| **Getting Started** | 完整入门流程、Panels、Style Manager、Traits、Devices | [references/getting-started.md](references/getting-started.md) |

## 常用 API

```ts
// 组件
editor.addComponents(htmlOrDef);
editor.getSelected();
editor.getWrapper();
editor.DomComponents.addType('my-type', { model: {...}, view: {...} });

// 导出
editor.getHtml();
editor.getCss();
editor.getProjectData();
editor.loadProjectData(data);

// 命令与事件
editor.Commands.add('my-cmd', { run(ed) { ... } });
editor.runCommand('my-cmd');
editor.on('component:selected', (c) => {});
editor.on('block:drag:stop', () => {});
```

## 自定义组件插件模式

在 `plugins` 中定义组件类型，确保在加载模板前注册：

```ts
function myPlugin(editor: any) {
  editor.DomComponents.addType('my-component', {
    isComponent: (el) => el?.getAttribute?.('data-gjs-type') === 'my-component',
    model: {
      defaults: {
        tagName: 'div',
        attributes: { 'data-gjs-type': 'my-component' },
        // script 在导出 HTML 时执行
        script: function () {
          /* this = DOM element */
        }
      }
    }
  });
}

grapesjs.init({ container: '#gjs', plugins: [myPlugin] });
```

## 自定义富文本编辑器

```ts
editor.setCustomRte({
  enable: (el) => {
    /* 激活编辑 */
  },
  disable: (el) => {
    /* 禁用编辑 */
  }
});
```

## 项目内用法

本项目 `src/pages/custom-page/` 已集成 GrapesJS：

- `editor.vue`：主编辑器，使用 `polyvVideoPlugin`、`polyvPdfPlugin`、`richTextEditorPlugin`
- `plugins/video.ts`：Polyv 视频组件
- `plugins/pdf.ts`：PDF 组件
- `plugins/rich-text-editor.ts`：跨 iframe 富文本、工具栏在画布外

## 参考文档

- **Components**：isComponent、Model/View、生命周期、styles 属性 → [references/components.md](references/components.md)
- **Blocks**：content 类型、component-oriented、避免 styles/函数 → [references/blocks.md](references/blocks.md)
- **Storage**：local/remote、自定义存储、onStore/onLoad → [references/storage.md](references/storage.md)
- **Getting Started**：Canvas、Blocks、Panels、Layers、Style Manager、Traits、Devices、Theming → [references/getting-started.md](references/getting-started.md)
