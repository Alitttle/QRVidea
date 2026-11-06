import get from 'lodash-es/get'
import set from 'lodash-es/set'

/**
 * @description: 返回对象指定属性
 * @param {Record<string, any>} obj 对象
 * @param {string | string[]} path 路径
 * @param {any} defaultValue 默认值
 * @return {any}
 */
export const getProp = <T = any>(
  obj: Record<string, any>,
  path: string | string[],
  defaultValue?: any
): { value: T } => {
  return {
    get value() {
      return get(obj, path, defaultValue)
    },
    set value(val: any) {
      set(obj, path, val)
    },
  }
}

export function objectToStyle(styles: Record<string, string> | string): string {
  if (typeof styles === 'string') {
    return styles;
  }
  let styleText = '';

  for (const key in styles) {
    styleText += `${key}: ${styles[key]};`;
  }
  return styleText;
}