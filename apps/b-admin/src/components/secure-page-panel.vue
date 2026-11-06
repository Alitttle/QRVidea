<template>
  <div class="secure-page-panel">
    <!--
      支付 iframe / 升级嵌入：仅在 billingEnabled 时渲染。
      当前面板本身无内置支付 UI；子页面（如专辑购买按钮）应自行用
      useDeployInfoStore().billingEnabled 或 shouldShowPaymentEmbed() 控制。
    -->
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * 与 layout/components/main-content-index.vue（MainContainer）同一套视觉：
 * 白底、圆角、阴影，保证与已使用 MainContainer 的页面（如视频目录、套餐）切换时不跳跃。
 *
 * Chrome MCP / 控制台测量白壳 padding 时，请使用（勿单独 query .app-container，会与 main-view 根节点冲突）：
 * .main-content-shell || .secure-page-panel || .app-main .app-container
 */
</script>

<style scoped lang="scss">
.secure-page-panel {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 20px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background:
    radial-gradient(circle at 92% 1%, rgb(15 118 110 / 4%), transparent 23%),
    #FFFFFF;
  box-shadow:
    0 18px 50px rgb(17 94 89 / 7%),
    0 2px 8px rgb(17 94 89 / 3%);
  overflow: hidden;
}

.secure-page-panel :deep(.page-section-header) {
  flex-shrink: 0;
}

.secure-page-panel :deep(input),
.secure-page-panel :deep(textarea) {
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.secure-page-panel :deep(input:focus),
.secure-page-panel :deep(textarea:focus) {
  border-color: #14B8A6 !important;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 7%);
}

.secure-page-panel :deep(.pwc-table thead tr) {
  background: #F8FAFC;
}

.secure-page-panel :deep(.pwc-table thead th) {
  color: #475569;
  font-weight: 650;
}

.secure-page-panel :deep(.pwc-table tbody tr) {
  transition: background 150ms ease;
}

.secure-page-panel :deep(.pwc-table tbody tr:hover) {
  background: #F1F5F9;
}

@media (width <= 720px) {
  .secure-page-panel {
    padding: 13px;
    border-radius: 14px;
  }
}
</style>
