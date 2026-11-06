export const useWindowResize = (callback: () => unknown, options: {
  autoCallback?: boolean;
} = {}) => {
  const { autoCallback = false } = options;

  onMounted(() => {
    if (autoCallback) {
      callback();
    }
    window.addEventListener('resize', callback);
  });

  onUnmounted(() => {
    window.removeEventListener('resize', callback);
  });
};
