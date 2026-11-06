export const useSystemStore = defineStore('system', () => {
  const referer = ref<string>();

  return {
    referer,
  };
});
