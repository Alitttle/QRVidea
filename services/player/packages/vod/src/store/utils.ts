import { type Writable } from 'svelte/store';

/**
 * 将对象属性设置到对象存储中
 * @param obj 对象
 * @param store 数据存储
 */
export const objectToStore = (obj: Record<string, any>, store: Record<string, Writable<any>>) => {
  for (const key in obj) {
    if (key in store) {
      const writableObj = store[key];
      writableObj.set(obj[key]);
    }
  }
};
