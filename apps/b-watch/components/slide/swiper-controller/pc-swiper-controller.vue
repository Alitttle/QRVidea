<template>
  <div
    class="c-pc-video-swiper-controller"
    :class="{
      'is-light-bg': isLightBg
    }"
  >
    <div
      class="c-pc-video-swiper-controller__prev"
      :class="{
        'is-disabled': prevDisabled
      }"
      @click="toPrev"
    >
      <KvIconArrowTop />
    </div>
    <div
      class="c-pc-video-swiper-controller__next"
      :class="{
        'is-disabled': nextDisabled
      }"
      @click="toNext"
    >
      <KvIconArrowDown />
    </div>
  </div>
</template>

<script setup lang="ts">
import { KvIconArrowDown, KvIconArrowTop } from '~/components/component-icons/map';
import { emitFunc } from '~/utils/vue-utils/emit-utils';

const props = defineProps<{
  prevDisabled: boolean;
  nextDisabled: boolean;
}>();

const emit = defineEmits({
  'to-next': emitFunc<void>(),
  'to-prev': emitFunc<void>(),
});

const brandStore = useBrandStore();
const { isLightBg } = storeToRefs(brandStore);

function toPrev() {
  if (props.prevDisabled) {
    return;
  }
  emit('to-prev');
}

function toNext() {
  if (props.nextDisabled) {
    return;
  }
  emit('to-next');
}
</script>

<style lang="scss">
.c-pc-video-swiper-controller {
  position: absolute;
  top: 50%;
  left: 100%;
  width: 44px;
  height: 88px;
  margin-left: 12px;
  background-color: rgba(#fff, 0.2);
  border-radius: 22px;
  transform: translateY(-50%);

  &.is-light-bg {
    background-color: rgba(#000, 0.2);
  }
}

.c-pc-video-swiper-controller__prev,
.c-pc-video-swiper-controller__next {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 50%;
  cursor: pointer;

  span {
    font-size: 28px;
    display: flex;
    color: #fff;
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }
}
</style>
