/**
 * rem 基准值设置
 * @param designWidth 设计稿宽度
 */
export const useRem = (designWidth = 375) => {
  const remInited = ref(false);

  // 设置 rem 函数
  function setRem() {
    // 当前页面宽度相对于设计稿宽度的缩放比例
    const scale = document.documentElement.clientWidth / designWidth;
    // 设置页面根节点字体大小
    document.documentElement.style.fontSize = `${Math.min(Math.max(scale * 100, 50), 16)}px`;
    remInited.value = true;
  }

  onMounted(() => {
    // 初始化
    setRem();
    // 改变窗口大小时重新设置 rem
    window.addEventListener('resize', setRem);
  });

  return {
    remInited
  };
};
