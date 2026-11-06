/**
 * 发给 LLM 的底部导航多页结构说明（与手动「添加底部导航」、编辑器 runtime 约定一致）。
 * 通过 chat 接口 `bottomNavStructureGuide` 传入，由服务端拼入 system prompt。
 */
export const BOTTOM_NAV_LLM_STRUCTURE_GUIDE = `
【底部导航 / 多页面（必读）】
当用户需要「底部 Tab 切换多个页面」时，必须同时输出「多个页面容器 + 一个底部导航」，结构与手动添加一致，否则预览与编辑器内切换会失效。

一、页面容器（每个 Tab 对应一个）
- 使用元素：<section data-gjs-type="page-container" data-page-id="唯一id" style="display:block 或 none">
- data-page-id：英文小写 + 连字符，例如 page-home、page-course、page-mine；全站唯一、稳定，不要用中文。
- 第一个页面（默认首页）必须用 style="display:block"；其余页面用 style="display:none"。
- 各页面的正文、模块必须写在该 section 内部，不要写在 section 外。

二、底部导航条
- 使用元素：<nav class="cp-bottom-nav" data-gjs-type="bottom-nav" data-pages="id1,id2,id3,...">
- data-pages：与上面各 data-page-id 完全一致，顺序 = Tab 从左到右顺序，英文逗号分隔、无空格。
- 每个 Tab 一项：子元素为 <div class="cp-nav-item nav-list not-link" data-target-page="与某 data-page-id 相同">…</div>
- 当前选中的 Tab 的 div 增加 class="active"，且其 style 里 color 使用 var(--cp-theme-primary, #3f76fc)；未选中的 Tab 不要带 active，color 用 #999。
- 每项内建议包含：<img width="22" height="22" alt="…" /> + <span style="font-size:11px;margin-top:2px;">显示名称</span>；Tab 个数必须与 data-pages 中页面数相同。
- 导航条通常放在所有 page-container 之后（画布根下最后一个兄弟），外层样式可与预设 bottom-nav-xx 类似（position:fixed; bottom:0; …）。

三、与占位预设的关系
- 若使用侧栏底部导航占位标签 <bottom-nav-xx></bottom-nav-xx>，展开后仍是固定页签；要自定义页数与名称时，请直接按上文手写完整 page-container + nav，不要使用占位。

四、禁止
- 只有 nav 没有 page-container，或 data-pages / data-target-page / data-page-id 不一致。
- 把多个页面的内容都堆在同一个 section 里却期望 Tab 切换。

五、只改某一两个 Tab 时（例如「第一页已做好，请设计第二、三页」）
- 用户未要求改动的 data-page-id 对应整段 <section …>…</section>  innerHTML 必须与当前页面 HTML 中逐字一致：不得删标签、不得去掉或改写内联 style、不得删 class、不得删改子节点上的 data-gjs-* 等属性。
- 仅允许在用户点名的页面容器内追加或替换内容；其它 Tab 的容器即使 display:none 也必须完整保留原样。
- 底部导航 <nav> 若用户未要求更换样式或 Tab 配置，须与输入 HTML 中一致，勿擅自简化。
`.trim();
