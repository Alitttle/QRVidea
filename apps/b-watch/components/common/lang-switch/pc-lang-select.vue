<template>
  <div v-if="languageRenders.length > 1" class="c-pc-lang-select">
    <kv-icon-lang class="c-pc-lang-select__icon" />

    <span v-if="currentLanguageConfig" class="c-pc-lang-select__text">{{ currentLanguageConfig.label }}</span>

    <div class="c-pc-lang-select__popper">
      <div
        v-for="(item, index) in languageRenders"
        :key="index"
        class="c-pc-lang-select__popper-item"
        :class="{
          'is-active': item.isActive
        }"
        @click="onClickLang(item.config)"
      >
        {{ item.name }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useLangSwitch } from './use-lang-switch';
import { KvIconLang } from '~/components/component-icons/map';

const {
  currentLanguageConfig,
  languageRenders,
  onClickLang,
} = useLangSwitch();
</script>

<style lang="scss">
.c-pc-lang-select {
  position: relative;
  z-index: 999;
  display: flex;
  align-items: center;
  padding: 14px 0;
  cursor: pointer;
}

.c-pc-lang-select__icon {
  display: flex;
  margin-right: 12px;
  font-size: 24px;
}

.c-pc-lang-select__text {
  font-size: 16px;
  opacity: 0.6;
}

.c-pc-lang-select__popper {
  position: absolute;
  top: 100%;
  left: 50%;
  display: none;
  width: 134px;
  max-height: 244px;
  padding: 12px 0;
  overflow-y: auto;
  text-align: center;
  background: #fff;
  border-radius: 8px;
  box-shadow: 8px 0 32px 0 rgb(178 176 189 / 30%);
  transform: translateX(-50%);
}

.c-pc-lang-select__popper-item {
  height: 44px;
  line-height: 44px;
  font-size: 14px;

  &.is-active {
    color: #5C00CB;
  }
}

.c-pc-lang-select:hover {
  .c-pc-lang-select__popper {
    display: block;
  }
}
</style>
