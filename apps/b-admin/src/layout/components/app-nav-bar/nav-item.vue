<template>
  <plv-menu-item
    class="app-nav-bar-item"
    :icon="menuItem.icon"
    :active-icon="menuItem.activeIcon"
    :index="menuItem.path"
    :title="menuItem.title"
  >
    <template v-if="menuItem.children && menuItem.children.length">
      <nav-item
        v-for="child in menuItem.children"
        :key="child.path"
        :menu-item="child"
      />
    </template>
  </plv-menu-item>
</template>

<script lang="ts" setup>
import { MenuItem as PlvMenuItem } from '@polyv/polyv-ui/lib-admin';
import type { MenuItem } from './nav-item';
defineProps<{
  menuItem: MenuItem;
}>();
</script>

<style lang="scss" scoped>
.app-nav-bar-item {
  /* stylelint-disable-next-line selector-class-pattern */
  :deep(.plv-menu-item__icon) {
    font-size: 20px;
  }
}
</style>
