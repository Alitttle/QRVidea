<template>
  <div
    class="c-mobile-navigation-group"
    :class="{
      'c-mobile-navigation-group--show': visible,
    }"
  >
    <div class="c-mobile-navigation-group__label" @click.stop="toggle">
      <kv-icon-arrow-right v-if="!visible" />
      <kv-icon-arrow-down v-else />
      {{ item.name }}
    </div>

    <template v-if="visible">
      <navigation-link
        v-for="subItem in item.children"
        :key="subItem.navId"
        :item="subItem"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { KvIconArrowRight, KvIconArrowDown } from '../component-icons/map';
import NavigationLink from './navigation-link.vue';
import type { ChannelNavigationData } from '~/interface/navigation';
import { useSimpleVisible } from '~/hooks/use-simple-visible';
import { PropUtils } from '~/utils/vue-utils/props-utils';

defineProps({
  item: PropUtils.object<ChannelNavigationData>().isRequired,
});

const { visible, toggle } = useSimpleVisible();
</script>

<style lang="scss">
.c-mobile-navigation-group {
  padding-bottom: 4px;

  .c-navigation-link {
    display: block;
    padding: 4px 26px 4px 48px;
    line-height: 22px;
    font-size: 16px;
    color: var(--primary-text-color);
    text-decoration: none;
    opacity: 0.8;
  }
}

.c-mobile-navigation-group__label {
  padding: 8px 16px 9px 36px;
  color: var(--primary-text-color);
  text-decoration: none;
  font-size: 16px;
  line-height: 22px;
  position: relative;

  .polyv-icon {
    font-size: 16px;
    display: flex;
    position: absolute;
    top: 50%;
    left: 16px;
    transform: translateY(-50%);
  }
}
</style>
