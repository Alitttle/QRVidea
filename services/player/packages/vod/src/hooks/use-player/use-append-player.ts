import type VodPlayerCore from '@/core/vod-player-core';
import { SvelteComponent } from 'svelte';

export const useAppendPlayer = (vodPlayer: VodPlayerCore) => {
  function getElement(target: Element | SvelteComponent): Element | undefined {
    if (target instanceof Element) {
      return target;
    }
    if (target.getElement) {
      return target.getElement();
    }
  }

  /**
   * 插入到播放器的右上角挂件
   * @param elem 插入的节点
   */
  function appendTopRightPendant(elem: Element) {
    const rootElem = vodPlayer.getRootElement();
    const topRightPendant = rootElem.querySelector(':scope .kwplayer-top-right-pendant');
    topRightPendant?.append(elem);
  }

  /**
   * 插入到播放器的左下角挂件
   * @param elem 插入的节点
   */
  function appendToBottomLeftCard(elem: Element) {
    const rootElem = vodPlayer.getRootElement();
    const bottomLeftPendant = rootElem.querySelector(':scope .kwplayer-bottom-left-card');
    bottomLeftPendant?.append(elem);
  }

  /**
   * 插入到播放器右侧挂件
   * @param target 插入的节点
   */
  function appendBottomRightPendant(target: Element | SvelteComponent) {
    const elem = getElement(target);
    const rootElem = vodPlayer.getRootElement();
    const rootWrap = vodPlayer.rootWrap;
    if (!rootElem || !rootWrap || !elem) {
      return;
    }
    const selector = '.kwplayer-control__pendant__content';
    let rightPendantContent = rootWrap.querySelector(selector);
    if (!rightPendantContent) {
      rightPendantContent = rootElem.querySelector(selector);
    }

    rightPendantContent?.append(elem);
  }

  /**
   * 插入到播放器控制栏尾部
   * @param target 插入的节点
   */
  function appendControlSuffix(target: Element | SvelteComponent) {
    const rootElem = vodPlayer.getRootElement();
    const elem = getElement(target);
    if (!rootElem || !elem) {
      return;
    }
    const pendantWrap = rootElem.querySelector(`:scope .kwplayer-control__bottom__right`);
    pendantWrap?.append(elem);
  }

  /**
   * 插入到播放器控制栏顶部
   * @param elem 插入的节点
   */
  function appendControlTopSection(elem: Element) {
    const rootElem = vodPlayer.getRootElement();
    if (!rootElem) {
      return;
    }
    const topSectionElem = rootElem.querySelector(`:scope .kwplayer-control__top`);
    topSectionElem?.append(elem);
  }

  /**
   * 插入到播放器节点
   * @param elem 插入的节点
   */
  function appendVideoWrap(elem: Element) {
    const rootElem = vodPlayer.getRootElement();
    if (!rootElem) {
      return;
    }
    const topSectionElem = rootElem.querySelector(':scope .kplayer-video-wrap');
    topSectionElem?.append(elem);
  }

  /**
   * 插入到播放进度跟随中
   * @param elem 插入的节点
   */
  function appendProgressFollow(elem: Element) {
    const rootElem = vodPlayer.getRootElement();
    if (!rootElem) {
      return;
    }
    const parent = rootElem.querySelector(':scope .kwplayer-control__progress .kwplayer-slider-bar-follow__content');
    parent?.append(elem);
  }

  /**
   * 插入到播放器最外层根节点
   * @param elem 插入的节点
   */
  function appendRootWrap(elem: Element) {
    const rootWrap = vodPlayer.rootWrap;
    if (!rootWrap) {
      return;
    }
    elem.classList.add('kwplayer-append-root-wrap');
    rootWrap.append(elem);
  }

  function removeRootWrap(elem: Element) {
    elem.classList.remove('kwplayer-append-root-wrap');
  }

  return {
    appendTopRightPendant,
    appendBottomRightPendant,
    appendControlSuffix,
    appendControlTopSection,
    appendVideoWrap,
    appendProgressFollow,
    appendRootWrap,
    removeRootWrap,
    appendToBottomLeftCard,
  };
};
