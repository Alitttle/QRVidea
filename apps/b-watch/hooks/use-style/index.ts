import type { CssVarKey } from "./enum";

export const useStyle = () => {
  /** 设置 css 样式变量 */
  function setCssVar(key: CssVarKey, value: string) {
    document.documentElement.style.setProperty(key, value);
  }

  return {
    setCssVar,
  };
};
