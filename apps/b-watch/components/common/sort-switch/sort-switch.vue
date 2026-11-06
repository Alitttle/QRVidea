<template>
  <ul class="c-sort-switch">
    <li
      v-for="item in sortTypes"
      :key="item"
      class="c-sort-switch__item"
      :class="{
        'is-active': sortType === item,
      }"
      @click="handleSortTypeChange(item)"
    >
      <span>{{ getSortLabel(item) }}</span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useVModel } from '@vueuse/core';
import { sortTypes, type SortType } from './types';
import { PropUtils } from '~/utils/vue-utils/props-utils';

const props = defineProps({
  sortType: PropUtils.oneOf(sortTypes).def('curated'),
});

const { t } = useI18n();

const sortType = useVModel(props, 'sortType');

function getSortLabel(type: SortType) {
  const labels: Record<SortType, string> = {
    curated: t('sortSwitch.curated'),
    latest: t('sortSwitch.latest'),
    popular: t('sortSwitch.popular'),
  };

  return labels[type];
};

function handleSortTypeChange(type: SortType) {
  sortType.value = type;
}
</script>

<style lang="scss">
.c-sort-switch {
  display: flex;
  margin: 0 0 16px;
  padding: 0;
}

.c-sort-switch__item {
  --height: 40px;

  list-style: none;
  margin-right: 12px;
  width: 110px;
  height: var(--height);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  cursor: pointer;
  color: var(--brand-color);

  span {
    position: relative;
    z-index: 2;
  }

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: calc(var(--height) / 2);
    box-sizing: border-box;
    border: 1px solid var(--brand-color);
    opacity: 0.3;
  }

  &.is-active {
    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: var(--brand-color);
      border-radius: calc(var(--height) / 2);
      opacity: 0.25;
      z-index: 1;
    }
  }
}

.g-layout--mini {
  .c-sort-switch {
    margin-bottom: 12px;
  }

  .c-sort-switch__item {
    --height: 26px;

    width: 72px;
    font-size: 12px;
  }
}
</style>
