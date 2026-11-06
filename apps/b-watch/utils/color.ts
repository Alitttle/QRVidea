import tinycolor from 'tinycolor2';

/**
 * 判断颜色是否为浅色
 * @param target 目标颜色
 */
export function isLightColor(target: string) {
  const instance = tinycolor(target);
  let hex = instance.toHexString();

  // 去掉开头的 #
  hex = hex.replace('#', '');

  // 提取 R、G、B 值
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  // 计算亮度
  const brightness = 0.299 * r + 0.587 * g + 0.114 * b;

  // 判断颜色是浅色还是深色
  return brightness > 186;
}
