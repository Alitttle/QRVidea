<template>
  <teleport to="body">
    <div
      v-if="visible"
      class="c-mobile-popup"
    >
      <transition name="popup-slide" @after-leave="onAfterLeave">
        <div
          v-show="contentVisible"
          class="c-mobile-popup__content"
          :style="{ height: height }"
          @click.stop
        >
          <div class="c-mobile-popup__header">
            <kv-icon-close
              class="c-mobile-popup__close"
              @click="close"
            />
          </div>

          <div class="c-mobile-popup__inner">
            <slot></slot>
          </div>
        </div>
      </transition>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { useVModel } from '@vueuse/core';
import { ref, watch } from 'vue';
import { PropUtils } from '@/utils/vue-utils/props-utils';
import { KvIconClose } from '~/components/component-icons/map';

const props = defineProps({
  visible: PropUtils.bool.def(false),
  height: PropUtils.string,
});

const visible = useVModel(props, 'visible');

const wrapVisible = ref(false);
const contentVisible = ref(false);

function open() {
  wrapVisible.value = true;
  contentVisible.value = true;
}

function close() {
  contentVisible.value = false;
  visible.value = false;
}

/** 处理离开动画结束之后 */
function onAfterLeave() {
  wrapVisible.value = false;
}

watch(
  () => props.visible,
  () => {
    if (props.visible) {
      open();
    } else {
      close();
    }
  },
  { immediate: true },
);
</script>

<style lang="scss">
.c-mobile-popup {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 9999;
  width: 100%;
  height: 100%;
  background: rgba(#000, 0.4);
}

.c-mobile-popup__content {
  position: absolute;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 75%;
  overflow: hidden;
  background: #F7F8FA;
  border-radius: 8px 8px 0 0;
  transition: 0.3s;
}

.c-mobile-popup__header {
  box-sizing: border-box;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  width: 100%;
  height: 52px;
  padding: 0 20px;
}

.c-mobile-popup__close {
  display: flex;
  margin-left: auto;
  font-size: 24px;
  color: #999;
}

.c-mobile-popup__inner {
  flex: 1;
  padding-bottom: 16px;
  overflow-y: auto;
}

// 底部滑出动画
.popup-slide-enter-active {
  animation: popup-slide-in .2s ease-in-out;
}

.popup-slide-leave-active {
  animation: popup-slide-in .15s reverse ease-in-out;
}

@keyframes popup-slide-in {
  0% {
    transform: translate(0, 100%);
  }

  100% {
    transform: translate(0, 0);
  }
}
</style>
