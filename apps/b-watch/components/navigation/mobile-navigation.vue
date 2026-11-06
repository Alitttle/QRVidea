<template>
  <div
    class="c-mobile-navigation-icon"
    @click="toggle"
  >
    <kv-icon-navigation v-if="!visible" />
    <kv-icon-close v-else />
  </div>

  <div
    v-show="visible"
    class="c-mobile-navigation"
    @click="close"
  >
    <div class="c-mobile-navigation__inner">
      <template
        v-for="item in channelNavigation"
        :key="item.navId"
      >
        <navigation-link
          v-if="item.type === ChannelNavigationType.Url"
          :item="item"
        />

        <mobile-navigation-group
          v-if="item.type === ChannelNavigationType.Navigation"
          :item="item"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { KvIconNavigation, KvIconClose } from '../component-icons/map';
import NavigationLink from './navigation-link.vue';
import MobileNavigationGroup from './mobile-navigation-group.vue';
import { ChannelNavigationType } from '~/interface/navigation';
import { useSimpleVisible } from '~/hooks/use-simple-visible';

const channelStore = useChannelStore();
const { channelNavigation } = storeToRefs(channelStore);

const { visible, toggle, close } = useSimpleVisible();
</script>

<style lang="scss">
.c-mobile-navigation-icon {
  .polyv-icon {
    display: flex;
    font-size: 24px;
    color: #4E5969;
  }
}

.c-mobile-navigation {
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  height: 100vh;
  z-index: 10;
}

.c-mobile-navigation__inner {
  position: absolute;
  top: 0;
  width: 100%;
  left: 0;
  background: #fff;
  font-family: var(--app-font-family);
  padding: 8px 0;
  box-shadow: 0 8px 16px 0 rgb(178 176 189 / 30%);

  & > .c-navigation-link {
    display: block;
    padding: 8px 16px 9px 36px;
    color: var(--primary-text-color);
    text-decoration: none;
    font-size: 16px;
    line-height: 22px;
  }
}
</style>
