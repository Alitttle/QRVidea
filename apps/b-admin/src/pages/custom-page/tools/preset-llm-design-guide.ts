/**
 * 传给聊天接口 `presetDesignGuide`，由服务端拼入 system prompt：
 * - 强调优先使用侧栏预设占位 `<id></id>`
 * - 总结预设视觉语言，便于无匹配预设时手写仍统一
 */
export const PRESET_LLM_DESIGN_GUIDE = `
【预设组件优先（重要）】
1. 凡新增或替换「整块版面」（如头图区、大标题区、长正文模块、卖点列表、课程卡片栅格、分类入口、底部导流条等），必须先对照文末「侧栏组件预设目录」：能对应上的，一律用占位标签 <预设id></预设id>，不要自己从零写一大段等效 HTML。
2. 同一页面可连续使用多个不同 id 的占位；顺序与层级用外层简单 section/div 包裹即可，避免重复造轮子。
3. 仅在目录中确实没有接近场景时，才手写 HTML；手写部分必须遵守下方「预设风格规范」，看起来像同一套设计系统。

【未改动部分须原样保留（重要）】
- 用户没有明确要求修改的页面、区块或节点：输出中必须与当前页面 HTML 中对应片段一致，包括标签名、层级、class、内联 style、以及所有 data-*（含 data-gjs-*）。禁止为「省事」而删除样式、合并节点、改成无 class 的裸标签或占位段落。
- 典型场景：多页底部导航下，用户只说「设计第二、三页」时，第一页及其它未提及的 page-container 必须完整保留，只允许在指定 Tab 的容器内新增/改写内容。

【预设风格规范（手写时必须对齐）】
- 主题色：统一使用 CSS 变量，禁止随意硬编码主色。常用：var(--cp-theme-primary)、var(--cp-theme-surface)、var(--cp-theme-text-strong)、var(--cp-theme-text-muted)、var(--cp-theme-border)。浅色底、渐变底用 color-mix(in srgb, var(--cp-theme-primary) 6%~18%, white) 等与侧栏预设一致的方式。
- 区块容器：大块内容外包 section，并带 class="custom-page-preset-section cp-theme-block"（若与现有页面结构衔接需要，可再包一层，但内层模块根节点尽量保留这两个 class），与编辑器预设根节点一致。
- 设计系统 token（优先使用，确保跨预设一致）：
  • 圆角：var(--cp-theme-radius-sm)=8px / var(--cp-theme-radius-md)=12px / var(--cp-theme-radius-lg)=14px / var(--cp-theme-radius-pill)=999px。
  • 阴影：var(--cp-theme-shadow-sm) 轻（卡片容器）/ var(--cp-theme-shadow-md) 中（图片与重点卡）/ var(--cp-theme-shadow-lg) 强（主色 pill、填充卡、强调装饰）。
  • 暖色装饰：var(--cp-theme-accent-warm) 金棕 / var(--cp-theme-accent-warm-soft) 浅金 / var(--cp-theme-accent-highlight) 柠黄。仅作点缀（徽章、拉花、小装饰），不替代主色。
- 卡片：细边框常用 color-mix(in srgb, var(--cp-theme-primary) 10%~18%, white) 或 var(--cp-theme-border)。避免厚重黑框。
- 间距：块内 padding 常见 16px~24px；模块之间保留纵向间距（12px~20px），不要紧贴堆叠。
- 排版：标题字重 600~700、正文字号 14~16px、行高 1.6~1.9；说明性文字用 var(--cp-theme-text-muted)。字重用数字（500/600/700），不要写 bold。
- 渐变与装饰：可用 linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 1%, white), var(--cp-theme-surface)) 做浅背景条、头图底。
- 图片：img 设 max-width:100%，与预设一致；需要圆角时与所在卡片圆角协调。
- 按钮与标签：主按钮用主题色填充或描边 + 白字/深色字对比充足；次要按钮用浅底 + 主题色描边。圆角用 var(--cp-theme-radius-md) 或 var(--cp-theme-radius-pill)。
- 列表与宫格：用 display:grid 时列数、gap（如 12px）与现有预设密度接近，避免过密或过稀。
- 底部导航：多 Tab 页面须遵守另附的「底部导航 / 多页面」说明；不要单写 nav 不写 page-container。

【避免】
- 整页使用与 --cp-theme-* 无关的高饱和纯色块堆叠、或「每块一个随机色」的杂牌感。
- 为 div 设置 min-height 撑满（易裁切内容，已另有约束）。
- 大量无意义占位 lorem、或与用户场景无关的英文套话占满版面。
`.trim();
