import type VodPlayerCore from '@/core/vod-player-core';
import { onDestroy, onMount } from 'svelte';
import { get } from 'svelte/store';
import { ControlVisibilityType } from '../types';
import { useWritableSubscribe } from '@/hooks/use-svelte';
import { isMobile } from '@packages/utils/js';

/**
 * 控制栏自动隐藏
 */
const useControlAutoHide = (vodPlayer: VodPlayerCore) => {
  const { controlBarShow, controlBarLocked } = vodPlayer.store;

  let hideTimer: number | undefined;

  function removeHideTimer() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = undefined;
    }
  }

  function startHideTimer() {
    removeHideTimer();
    hideTimer = window.setTimeout(() => {
      if (get(controlBarLocked)) {
        return;
      }

      controlBarShow.set(false);
    }, 3000);
  }

  onDestroy(removeHideTimer);

  return {
    startHideTimer,
    removeHideTimer,
  };
};

/**
 * 控制栏 hover 交互
 */
const useControlHover = (vodPlayer: VodPlayerCore) => {
  const { startHideTimer, removeHideTimer } = useControlAutoHide(vodPlayer);
  const { controlBarLocked, controlBarShow } = vodPlayer.store;

  const rootElem = vodPlayer.getRootElement();

  function toShowControl(autoHide = true) {
    if (get(controlBarLocked)) {
      return;
    }
    controlBarShow.set(true);
    if (autoHide) {
      startHideTimer();
    } else {
      removeHideTimer();
    }
  }

  function onMouseMove(event: MouseEvent | TouchEvent) {
    let inControl = false;
    const target = event.target as Element;
    const rootElem = vodPlayer.getRootElement();
    const controlElem = rootElem.querySelector(':scope .kwplayer-control');
    if (controlElem?.contains(target)) {
      inControl = true;
    }

    toShowControl(!inControl);
  }

  function onMouseLeave(event: MouseEvent) {
    if (rootElem.contains(event.relatedTarget as Element)) {
      return;
    }
    if (get(controlBarLocked)) {
      return;
    }
    controlBarShow.set(false);
  }

  function onClick(event: Event) {
    // 如果点击的是顶部热区（如移动端顶栏），则交由热区自身逻辑处理，不在这里强制显示
    const target = event.target as Element | null;
    if (target && target.closest('.kwplayer-control__top')) {
      return;
    }
    toShowControl();
  }

  function onTouchFinish() {
    startHideTimer();
  }

  function listenEvent() {
    rootElem.addEventListener('click', onClick, true);

    if (isMobile) {
      rootElem.addEventListener('touchmove', onMouseMove, true);
      rootElem.addEventListener('touchend', onTouchFinish, true);
      rootElem.addEventListener('touchcancel', onTouchFinish, true);
    } else {
      rootElem.addEventListener('mousemove', onMouseMove, true);
      rootElem.addEventListener('mouseleave', onMouseLeave, true);
    }
  }

  function unlistenEvent() {
    rootElem.removeEventListener('click', onClick, true);
    rootElem.removeEventListener('touchmove', onMouseMove, true);
    rootElem.removeEventListener('touchend', onTouchFinish, true);
    rootElem.removeEventListener('touchcancel', onTouchFinish, true);
    rootElem.removeEventListener('mousemove', onMouseMove, true);
    rootElem.removeEventListener('mouseleave', onMouseLeave, true);
  }

  onMount(() => {
    listenEvent();
    startHideTimer();
  });

  onDestroy(() => {
    unlistenEvent();
  });
};

/**
 * 控制栏交互 hook
 */
export const useControlInteract = (vodPlayer: VodPlayerCore) => {
  const rootElem = vodPlayer.getRootElement();

  const { controlBarShow, controlBarVisibility, controlBarTransition } = vodPlayer.store;

  if (get(controlBarVisibility) === ControlVisibilityType.Hover) {
    useControlHover(vodPlayer);
  }

  // 根据显示状态设置根节点的 dataset
  useWritableSubscribe(controlBarShow, (show) => {
    rootElem.setAttribute('data-ctrl-hidden', `${!show}`);
  });

  useWritableSubscribe(controlBarTransition, (transition) => {
    rootElem.setAttribute('data-ctrl-transition', transition);
  });
};
