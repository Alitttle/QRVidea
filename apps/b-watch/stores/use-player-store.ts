import { defineStore } from "pinia";
import { ref } from "vue";
import type { SubtitleItem } from "~/interface/player";

export const usePlayerStore = defineStore('player', () => {
  /** 当前播放时间，单位秒 */
  const currentTime = ref(0);

  /** 字幕列表 */
  const subtitleList = ref<SubtitleItem[]>([]);

  return {
    subtitleList,
    currentTime,
  };
});
