import { ControlTransition } from '@/control/types';
import type VodPlayerCore from '@/core/vod-player-core';
import { useAppendPlayer } from '@/hooks/use-player/use-append-player';
import { usePlayerComputed } from '@/hooks/use-player/use-player-computed';
import { useWritableSubscribe } from '@/hooks/use-svelte';
import { get, writable } from 'svelte/store';

export const useSubtitleAppend = (vodPlayer: VodPlayerCore) => {
  const subtitleTextRef = writable<HTMLDivElement | undefined>();

  /** 移动端插入到 video 层时的 top 定位 */
  const subtitleStyle = writable<Record<string, string>>();

  const { resultionProp, rootProp, controlBarShow, controlBarHeight, controlBarTransition, layoutIsMobile } = vodPlayer.store;

  const { appendVideoWrap } = useAppendPlayer(vodPlayer);
  const { computedResultionBottomDistance } = usePlayerComputed(vodPlayer);

  /** 是否插入到 video 底部 */
  function isInsertVideoBottom() {
    // 对于移动端，竖状容器，横向流尺寸则显示在 video 下方
    return vodPlayer.renderIsMobile && get(rootProp) < 1 && get(resultionProp) > 1;
  }

  function computedPosition() {
    // 显示在 video 下方
    if (isInsertVideoBottom()) {
      subtitleStyle.set({
        top: `${computedResultionBottomDistance()}px`,
        'padding-bottom': '18px',
        transform: 'translateY(-100%)',
      });
      return;
    }

    const _controlHeight = get(controlBarHeight);

    // 控制栏显示，则定位到控制栏的上方
    if (get(controlBarShow)) {
      subtitleStyle.set({
        bottom: `${_controlHeight}px`,
      });
      return;
    }

    // 控制栏隐藏（fade）
    if (!get(controlBarShow) && get(controlBarTransition) === ControlTransition.Fade) {
      subtitleStyle.set({
        bottom: '36px',
      });
      return;
    }

    // 控制栏隐藏（move）
    if (!get(controlBarShow) && get(controlBarTransition) === ControlTransition.Move) {
      const diff = get(layoutIsMobile) ? 30 : 62;
      subtitleStyle.set({
        bottom: `${_controlHeight - diff}px`,
      });
      return;
    }
  }

  useWritableSubscribe(subtitleTextRef, (elem) => {
    if (elem) {
      if (isInsertVideoBottom()) {
        appendVideoWrap(elem);
      }

      computedPosition();
    }
  });

  useWritableSubscribe(controlBarShow, computedPosition);
  useWritableSubscribe(controlBarHeight, computedPosition);

  return {
    subtitleTextRef,
    subtitleStyle,
  };
};
