# GrapesJS Components

## 概念

- **Component Definition**：HTML 解析后的轻量表示（类似 Virtual DOM）
- **Component Type Stack**：按顺序用 `isComponent` 匹配，第一个返回 truthy 的 type 被采用
- **Model**：数据源，决定导出 HTML/JSON
- **View**：画布渲染，可与 Model 解耦（如 placeholder）

## 添加组件

```js
editor.addComponents(`<div><img src="..." /><span>Hello</span></div>`);
editor.getSelected().append(`<div>...</div>`);
editor.getWrapper().append(`<div>...</div>`);
// 指定位置
component.append('<div>...', { at: 0 });
```

## 内置类型

default, wrapper, text, textnode, comment, svg, script, image, video, label, link, map, table, thead, tbody, tfoot, row, cell

## 自定义组件类型

```js
editor.DomComponents.addType('my-input-type', {
  isComponent: (el) => el.tagName === 'INPUT',
  model: {
    defaults: {
      tagName: 'input',
      draggable: 'form, form *',
      droppable: false,
      attributes: { type: 'text', name: 'default-name', placeholder: '...' },
      traits: ['name', 'placeholder', { type: 'checkbox', name: 'required' }]
    }
  }
});
```

### isComponent

- 接收 `el`（解析后的 HTMLElement）
- 返回 `true` 或对象 `{ type: '...', attributes: {...} }` 以自定义 Definition
- 仅在有解析时执行（HTML 字符串、fromElement），对象或 `data-gjs-type` 不触发
- 保持简单，`el` 可能是 text/comment 等非 Element 节点

### Model

- `defaults`：默认属性（tagName, attributes, components, traits 等）
- `components`：字符串、对象、数组或函数
- `init()`：监听 `change:prop`、`change:attributes` 等

```js
model: {
  init() {
    this.on('change:someprop', this.handlePropChange);
  },
}
```

### View

- `events`：`{ click: 'handler', 'dblclick .inner': 'innerClick' }`
- `init({ model })`：监听 model、绑定外部事件（需在 `removed` 解绑）
- `onRender({ el, model })`：渲染后追加 DOM，可 async
- `removed()`：清理

### 生命周期

- `component:create` → model.init
- `component:mount` → view.onRender
- `component:update` / `component:update:{prop}`
- `component:remove` → model.removed

## 组件与 CSS

```js
model: {
  defaults: {
    attributes: { class: 'cmp-css' },
    components: '...',
    styles: `.cmp-css { color: red }`,
  },
}
```

- 使用 component-first 时：`selectorManager: { componentFirst: true }`

## 扩展类型

```js
domc.addType('new-type', {
  extend: 'parent-type',
  extendFn: ['init'],
  model: {
    init() {
      /* ... */
    }
  }
});
```

## 常用 API

```js
component.get('type');
component.set('draggable', false);
component.getAttributes();
component.addAttributes({ title: 'Test' });
component.components();
component.components('<div>New content</div>');
component.find('.query-string');
component.toHTML();
component.getView();
component.getEl();
```
