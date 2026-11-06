# 优先使用 pwc 组件能力（禁止手搓平行控件）

## 1. 能用组件能力就别自己写

- 组件已有能力的场景（行内编辑图标、单元格 hover、限长、状态点等），**用 `@polyv/vue-components` 的参数/事件/插槽**，不要自己画一层"平行控件"或自己造 hover 状态。
- 实例：素材列表改名入口本来该用 `pwc-table-column` 的 `show-edit-icon`（组件 CSS 已负责 `.pwc-table-row:hover .pwc-table-body-cell__edit-icon{opacity:1}`），却手搓了图标 + `hoveredRowId`；结果事件根本不存在（见第 3 点），图标永远不显示。
- 改名输入框的限长也走组件参数：`<pwc-input :maxlength="200">`，**不要**再写 `isXxxTooLong` 之类的自写校验。

## 2. 复用组件能力要连「落位」一起验，不能只验"存在"

- `show-edit-icon` 的语义是对的，但图标由组件渲染在**默认插槽内容之后**：若插槽根元素是"占满整行"的块级 flex（`.material-info { display:flex }`），图标会被换行挤到第二行左下（实测 `x=20,y=77`），而不是"名称右侧"。
- 正确做法：让插槽根**收缩到内容宽**并给行尾留位 ——
  ```scss
  .material-info {
    display: inline-flex;
    max-width: calc(100% - 20px);
  } // 14px 图标 + 4px margin + 余量
  .meta {
    min-width: 0;
  } // 保住 text-overflow: ellipsis
  ```
- 验收要量几何：`icon.left ≈ 名称右缘 + 4px` 且与名称**同一行**；不能只断言"图标元素存在"或"opacity 变了"。

## 3. 组件事件不可类推：先确认组件来源与实装 bundle

- **`pwc-table` 不 emit `row-mouseenter`/`row-mouseleave`**（`@polyv/vue-components` 里 `mouseenter` 只用于 scrollbar/slider）；
- 而 **`plv-table`（polyv-ui）emit `row-mouseenter`** —— 同一个仓库里两种表格组件行为不同。
- 所以照抄别的页面的 `@row-mouseenter` 写法可能**永远不触发**。排查"事件不生效"时先做两件事：
  1. `lsof`/看 import 确认用的是哪个组件；
  2. 在 `node_modules/@polyv/vue-components/vue`（或对应包）里 grep 事件名/看 `props-define.d.ts` 与 body-cell 渲染分支，**以实装 bundle 为准**。
