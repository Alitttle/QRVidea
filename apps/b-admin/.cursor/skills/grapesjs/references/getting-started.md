# GrapesJS Getting Started

## 导入

```html
<link rel="stylesheet" href="//unpkg.com/grapesjs/dist/css/grapes.min.css" />
<script src="//unpkg.com/grapesjs"></script>
```

```js
import 'grapesjs/dist/css/grapes.min.css';
import grapesjs from 'grapesjs';
```

## Canvas 初始化

```html
<div id="gjs"><h1>Hello World!</h1></div>
```

```js
const editor = grapesjs.init({
  container: '#gjs',
  fromElement: true,
  height: '300px',
  width: 'auto',
  storageManager: false,
  panels: { defaults: [] }
});
```

## Blocks

```js
blockManager: {
  appendTo: '#blocks',
  blocks: [
    {
      id: 'section',
      label: '<b>Section</b>',
      attributes: { class: 'gjs-block-section' },
      content: `<section><h1>Title</h1><div>Lorem ipsum</div></section>`,
    },
    {
      id: 'text',
      label: 'Text',
      content: '<div data-gjs-type="text">Insert your text here</div>',
    },
    {
      id: 'image',
      label: 'Image',
      select: true,
      content: { type: 'image' },
      activate: true,
    },
  ],
}
```

动态添加：`editor.BlockManager.add('my-block-id', { label: '...', content: '...' });`

## Components

- HTML 字符串会被解析为 Component Definition，通过 `isComponent` 分配 type
- Model 是数据源，View 负责画布渲染
- 自定义类型放在 plugin 中，在模板加载前注册

```js
editor.getWrapper().append('<div>...</div>');
editor.getSelected().append('<div>...', { at: 0 });
```

## Panels & Commands

```js
editor.Panels.addPanel({
  id: 'basic-actions',
  el: '.panel__basic-actions',
  buttons: [
    {
      id: 'visibility',
      className: 'btn-toggle-borders',
      label: '<u>B</u>',
      command: 'sw-visibility'
    },
    {
      id: 'export',
      className: 'btn-open-export',
      label: 'Exp',
      command: 'export-template'
    }
  ]
});
```

## Layers

```js
layerManager: {
  appendTo: '.layers-container';
}
```

## Style Manager

```js
styleManager: {
  appendTo: '.styles-container',
  sectors: [
    { name: 'Dimension', buildProps: ['width', 'min-height', 'padding'] },
    { name: 'Extra', buildProps: ['background-color', 'box-shadow'] },
  ],
}
```

## Traits

```js
traitManager: {
  appendTo: '.traits-container';
}
```

## Responsive (Device Manager)

```js
deviceManager: {
  devices: [
    { name: 'Desktop', width: '' },
    { name: 'Mobile', width: '320px', widthMedia: '480px' },
  ],
}
editor.setDevice('Mobile');
editor.on('change:device', () => console.log(editor.getDevice()));
```

## Storage

```js
storageManager: {
  type: 'local', // 或 'remote'
  autosave: true,
  autoload: true,
  stepsBeforeSave: 1,
  options: {
    local: { key: 'gjsProject' },
    remote: { urlStore: '...', urlLoad: '...' },
  },
}
```

## Theming

```css
.gjs-one-bg {
  background-color: #78366a;
}
.gjs-two-color {
  color: rgba(255, 255, 255, 0.7);
}
.gjs-three-bg {
  background-color: #ec5896;
  color: white;
}
.gjs-four-color,
.gjs-four-color-h:hover {
  color: #ec5896;
}
```

或使用 CSS 变量：`--gjs-primary-color`, `--gjs-secondary-color` 等。
