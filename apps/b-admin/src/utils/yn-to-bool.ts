/**
 * 将 Y/N 字符串转换为布尔值
 * @param value - 'Y' 或 'N' 字符串，或其他值
 * @returns 布尔值
 */
export function ynToBool(value: unknown): boolean {
  if (value === 'Y' || value === 'y' || value === true || value === 1) {
    return true;
  }
  return false;
}
