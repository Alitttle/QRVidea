export const useDispenseStore = defineStore("dispense", () => {
  const basePath = ref("/videos");

  /** 是否默认的 basePath */
  const isNormalPath = computed(() => {
    return basePath.value === '/videos';
  });

  function setBasePath(path: string) {
    basePath.value = path;
  }

  return {
    basePath,
    isNormalPath,
    setBasePath,
  };
});
