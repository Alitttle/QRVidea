<template>
  <div class="main-content-shell">
    <slot></slot>
  </div>
</template>

<script lang="ts" setup></script>
<style lang="scss" scoped>
.main-content-shell {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  height: 100%;
  min-height: min-content;
  padding: 20px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background:
    radial-gradient(circle at 92% 1%, rgb(15 118 110 / 4%), transparent 23%),
    #FFFFFF;
  box-shadow:
    0 18px 50px rgb(17 94 89 / 7%),
    0 2px 8px rgb(17 94 89 / 3%);
  overflow-x: auto;
  overflow-y: visible;
}

.main-content-shell :deep(.page-section-header) {
  flex-shrink: 0;
}

@media (width <= 1280px) {
  .main-content-shell {
    padding: 15px;
    border-radius: 15px;
  }
}

@media (width <= 720px) {
  .main-content-shell {
    padding: 12px;
    border-radius: 14px;
  }
}
</style>
