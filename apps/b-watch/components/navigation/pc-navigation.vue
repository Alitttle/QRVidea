<template>
  <div class="c-pc-navigation">
    <template v-for="item in channelNavigation" :key="item.navId">
      <navigation-link
        v-if="item.type === ChannelNavigationType.Url"
        :item="item"
      />

      <template v-if="item.type === ChannelNavigationType.Navigation">
        <div v-if="item.children?.length" class="c-pc-navigation__group-wrap">
          <div class="c-pc-navigation__group" tabindex="0">
            <span>{{ item.name }}</span>
            <kv-icon-arrow-down />
          </div>

          <div class="c-pc-navigation__group__popper__list">
            <navigation-link
              v-for="subItem in item.children"
              :key="subItem.navId"
              :item="subItem"
            />
          </div>
        </div>

        <div
          v-else
          class="c-pc-navigation__group c-pc-navigation__group--placeholder"
        >
          <span>{{ item.name }}</span>
          <kv-icon-arrow-down />
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { KvIconArrowDown } from "../component-icons/map";
import NavigationLink from "./navigation-link.vue";
import { ChannelNavigationType } from "~/interface/navigation";

const channelStore = useChannelStore();
const { channelNavigation } = storeToRefs(channelStore);
</script>

<style lang="scss">
@use "@/assets/styles/mixins.scss" as *;

.c-pc-navigation {
  display: flex;
  gap: 12px;
  font-family: var(--app-font-family);

  & > .c-navigation-link {
    padding: 10px 16px;
    line-height: 24px;
    font-size: 18px;
    text-decoration: none;
    font-weight: 500;
    color: var(--primary-text-color);
    white-space: nowrap;

    &:hover {
      color: var(--brand-color);
    }
  }
}

.c-pc-navigation__group-wrap {
  position: relative;

  &:hover,
  &:focus-within {
    .c-pc-navigation__group {
      color: var(--brand-color);
    }

    .c-pc-navigation__group__popper__list {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0);
      visibility: visible;
    }
  }
}

.c-pc-navigation__group {
  display: flex;
  align-items: center;
  font-family: var(--app-font-family);
  padding: 10px 16px;
  line-height: 24px;
  font-size: 18px;
  text-decoration: none;
  font-weight: 500;
  color: var(--primary-text-color);
  cursor: pointer;
  white-space: nowrap;
  outline: none;

  .polyv-icon {
    display: flex;
    align-items: center;
    font-size: 20px;
    margin-left: 4px;
  }
}

.c-pc-navigation__group--placeholder {
  pointer-events: none;
}

.c-pc-navigation__group__popper__list {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  min-width: 195px;
  padding: 12px 16px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 8px 0 32px 0 rgb(178 176 189 / 30%);
  max-height: 360px;
  overflow-y: auto;
  opacity: 0;
  pointer-events: none;
  transform: translateY(4px);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease,
    visibility 0.2s ease;
  visibility: hidden;
  z-index: 20;

  @include common-scrollbar;

  .c-navigation-link {
    display: block;
    font-family: var(--app-font-family);
    padding: 13px 12px;
    line-height: 17px;
    font-size: 14px;
    text-decoration: none;
    color: var(--primary-text-color);

    &:hover {
      color: var(--brand-color);
    }
  }
}

.g-layout--mini {
  .c-pc-navigation {
    gap: 4px;
    margin-left: 8px;

    & > .c-navigation-link {
      font-size: 14px;
      padding: 8px 10px;
      line-height: 22px;
    }
  }

  .c-pc-navigation__group {
    font-size: 14px;
    padding: 8px 10px;
    line-height: 22px;

    .polyv-icon {
      font-size: 16px;
    }
  }
}
</style>
