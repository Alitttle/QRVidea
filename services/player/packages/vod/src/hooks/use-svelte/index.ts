import { onDestroy } from 'svelte';
import type { Writable } from 'svelte/store';

/**
 * 监听响应式对象
 * @param target 响应式对象
 * @param callback 更改回调
 */
export const useWritableSubscribe = <T>(target: Writable<T>, callback: (val: T) => unknown) => {
  const unsubscribe = target.subscribe((val) => {
    callback(val);
  });

  onDestroy(() => {
    unsubscribe();
  });
};
