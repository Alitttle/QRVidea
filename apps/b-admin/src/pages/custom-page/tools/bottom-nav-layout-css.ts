/**
 * 底部导航横排布局（与预设内联样式视觉一致）。
 * - 独立预览：`build-full-html` 拼入 &lt;style&gt;
 * - 编辑画布：`injectCanvasStyles` 写入 iframe，避免仅有 class 时 nav 退化为纵向块级布局
 */
export const BOTTOM_NAV_LAYOUT_CSS = `
.cp-bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  min-height: 60px;
  background: #fff;
  border-top: 1px solid #e8e8e8;
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  align-items: stretch;
  z-index: 100;
  box-shadow: 0 -2px 10px rgba(0,0,0,0.05);
  box-sizing: border-box;
}
.cp-bottom-nav .cp-nav-item {
  flex: 1 1 0 !important;
  min-width: 0;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer;
  padding: 8px 0;
  box-sizing: border-box;
}
.cp-bottom-nav .cp-nav-item.active {
  color: var(--cp-theme-primary, #3f76fc) !important;
}
`.trim();
