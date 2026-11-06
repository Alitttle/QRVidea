<template>
  <div v-if="visible" class="c-mobile-swiper-tips" @click="onClickClose">
    <div class="c-mobile-swiper-tips__icon"></div>
    <div class="c-mobile-swiper-tips__text">{{ $t('slide.tips') }}</div>
    <div class="c-mobile-swiper-tips__close" @click="onClickClose"></div>
  </div>
</template>

<script setup lang="ts">
import { swiperTipsProps, useSwiperTips } from './use-swiper-tips';

const props = defineProps(swiperTipsProps());

const { visible, onClickClose } = useSwiperTips({ props });
</script>

<style lang="scss">
.c-mobile-swiper-tips {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  pointer-events: none;
  background: rgba(#000, 0.4);
}

.c-mobile-swiper-tips__icon {
  width: 67px;
  height: 57px;
  margin-bottom: 8px;
  background-image: url("../images/mobile-swiper-tips.png");
  background-size: contain;
}

.c-mobile-swiper-tips__text {
  font-size: 14px;
  color: #fff;
}

.c-mobile-swiper-tips__close {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 30px;
  height: 30px;
  pointer-events: initial;
  cursor: pointer;
  background-image: url("../images/close.png");
  background-size: contain;
}
</style>
