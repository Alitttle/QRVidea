import { defineStore } from 'pinia';
import { ref } from 'vue';

interface ResolutionState {
  df: number;
  [key: string]: string | number;
}

export const useResolutionState = defineStore(
  'polyvPlayerStorage',
  () => {
    const state = ref<ResolutionState>({
      df: 1
    });

    const setValue = (key: string, value: string | number) => {
      state.value[key] = value;
    };

    const getValue = (key: string) => {
      return state.value[key];
    };

    return {
      state,
      setValue,
      getValue
    };
  },
  {
    persist: {
      key: 'polyvPlayerStorage', // 存储的 key
      storage: localStorage // 存储方式
    }
  }
);
