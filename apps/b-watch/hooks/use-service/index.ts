export const useService = () => {
  const nuxtApp = useNuxtApp();

  /**
   * 是否为服务端
   * @returns 是否为服务端
   */
  function isService() {
    if (nuxtApp.ssrContext) {
      return true;
    }

    return false;
  }

  return {
    isService,
  };
};

export const useClientRender = () => {
  const canRender = ref(false);

  onMounted(() => {
    canRender.value = true;
  });

  return {
    canRender,
  };
};
