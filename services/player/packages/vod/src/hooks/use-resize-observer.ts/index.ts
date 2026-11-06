import { onDestroy, onMount } from 'svelte';
import { get, type Writable } from 'svelte/store';

export const useResizeObserver = (
  target: Element | Writable<Element | undefined>,
  resizeCallback: (data: { elem: Element, width: number, height: number }) => unknown,
) => {
  const getElem = () => {
    if (target instanceof Element) {
      return target;
    }
    return get(target);
  };

  function toCallback() {
    const elem = getElem();
    if (!elem) {
      return;
    }
    resizeCallback({
      width: elem.clientWidth,
      height: elem.clientHeight,
      elem,
    });
  }

  const observer = new ResizeObserver(toCallback);

  let isObservered = false;

  /** 开始监听 */
  function startObserver() {
    if (isObservered) {
      return;
    }

    const elem = getElem();
    if (elem) {
      isObservered = true;
      observer.observe(elem);
    }
  }

  /** 关闭监听 */
  function closeObserver() {
    observer.disconnect();
    isObservered = false;
  }

  // 响应式对象类型
  if ('subscribe' in target) {
    const unsubscribe = target.subscribe((elem) => {
      if (elem) {
        startObserver();
      } else {
        closeObserver();
      }
    });

    onDestroy(() => {
      unsubscribe();
    });
  }

  onMount(() => {
    startObserver();
  });

  onDestroy(() => {
    closeObserver();
  });
};
