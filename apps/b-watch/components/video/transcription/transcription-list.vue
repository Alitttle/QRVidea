<template>
  <div class="c-transcription-list">
    <div
      v-for="(item, index) in subtitleList"
      :key="index"
      class="c-transcription-list__item"
      :class="{
        'is-active': checkActive(item)
      }"
      @click="onClickItem(item)"
    >
      <span class="c-transcription-list__time">{{ formatSeconds(item.start / 1000) }}</span>
      <span class="c-transcription-list__text">{{ item.text }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatSeconds } from '@polyv/utils/es/date';
import type { SubtitleItem } from '~/interface/player';
import { emitter, EmitterEvents } from '~/hooks/use-event-emitter';
const playerStore = usePlayerStore();
const { subtitleList } = storeToRefs(playerStore);

function checkActive(subtitle: SubtitleItem) {
  const currentMs = playerStore.currentTime * 1000;
  return currentMs >= subtitle.start && currentMs < subtitle.end;
}

function onClickItem(subtitle: SubtitleItem) {
  emitter.emit(EmitterEvents.SetPlayerCurrentTime, subtitle.start / 1000);
}
</script>

<style lang="scss">
.c-transcription-list {
  flex: 1;
  padding: 0 8px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgb(16 1 70 / 10%) rgb(0 0 0 / 0%);
}

.c-transcription-list__item {
  display: flex;
  padding: 4px 8px;
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
  position: relative;

  & + & {
    margin-top: 12px;
  }

  span {
    opacity: 0.6;
  }

  &:hover {
    span {
      opacity: 1;
    }
  }

  &.is-active {
    span {
      opacity: 1;
    }

    &::before {
      content: '';
      width: 100%;
      height: 100%;
      border-radius: 4px;
      background: currentcolor;
      opacity: 0.04;
      position: absolute;
      top: 0;
      left: 0;
    }
  }
}

.c-transcription-list__time {
  width: 52px;
}

.c-transcription-list__text {
  flex: 1;
}
</style>
