# GrapesJS Blocks

## 配置

```js
blockManager: {
  appendTo: '.myblocks',
  blocks: [
    {
      id: 'image',
      label: 'Image',
      media: `<svg>...</svg>`,
      content: { type: 'image' },
      activate: true,
      select: true,
    },
  ],
}
```

## content 类型

### Component-oriented（推荐）

```js
content: { type: 'my-cmp', prop1: 'value1' }
```

- 精确控制，减少 project JSON 体积
- 复用组件类型，用 `extend` 创建变体

### HTML 字符串

```js
content: `<div class="el-X"><div class="el-Y">A</div></div>`;
```

- 配合 `isComponent` 绑定自定义类型
- 或使用 `data-gjs-type="cmp-Y"` 声明类型

### Mixed

```js
content: [{ type: 'image' }, `<div>Extra</div>`];
```

- `activate`/`select` 仅作用于第一个组件

## 注意事项

### 避免非可序列化属性

不要在 block 的 content 中放函数，放在 component 定义里。

### 避免 styles

不要在 block 中写 styles，放在 component 的 `styles` 中。否则可能冲突或无法正确清理。

## 编程 API

```js
const bm = editor.Blocks; // 或 BlockManager
bm.add('BLOCK-ID', { label: 'My block', content: '...' });
bm.get('BLOCK-ID');
block.set({ label: 'Updated' });
bm.remove('BLOCK-ID');
```

## 自定义 UI

```js
blockManager: {
  custom: true;
}
editor.on('block:custom', (props) => {
  // props.blocks, props.dragStart, props.dragStop, props.container
});
```
