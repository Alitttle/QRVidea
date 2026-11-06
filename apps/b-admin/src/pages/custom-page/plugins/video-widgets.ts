/**
 * 自定义页 Video Widget（故事流 / Video Carousel / 网格墙 / Floating Video）
 * HTML 预设 + data-cp-video-widget；编辑器封面选片与 +/-；发布页 List Preview + Feed。
 */

function afterDomTick(fn: () => void): void {
  queueMicrotask(fn);
}

export const VW_STORIES_MIN = 2;
export const VW_STORIES_MAX = 12;
export const VW_CAROUSEL_MIN = 2;
export const VW_CAROUSEL_MAX = 10;
export const VW_GRID_MIN = 2;
export const VW_GRID_MAX = 12;
export const VW_FLOAT_COUNT = 1;

export type VideoWidgetKind = 'stories' | 'carousel' | 'grid' | 'float';

/** 与其它视频预设空态一致：蓝底 REPLAY + 双击提示（非实拍封面） */
export const PLACEHOLDER_HINT_DEFAULT = '双击配置视频';

/** 1×1 透明图：避免 Grapes 把无 src 的 img 渲成默认「空白图片」占位 */
export const EMPTY_COVER_SRC =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function buildClipHtml(hint: string = PLACEHOLDER_HINT_DEFAULT): string {
  const safeHint = String(hint || PLACEHOLDER_HINT_DEFAULT)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return `<div class="cp-vw__clip nav-list not-link action-radius" data-vid="" data-cover="" data-resolution="1080x1920"><div class="cp-vw__placeholder" data-gjs-editable="false"><span class="cp-vw__placeholder-badge">REPLAY</span><span class="cp-vw__placeholder-text">${safeHint}</span></div><img class="cp-vw__cover" src="${EMPTY_COVER_SRC}" alt="" data-cp-vw-empty="1"></div>`;
}

export const CLIP_HTML = buildClipHtml();

export function getClipBounds(kind: VideoWidgetKind): {
  min: number;
  max: number;
} {
  if (kind === 'stories') return { min: VW_STORIES_MIN, max: VW_STORIES_MAX };
  if (kind === 'carousel')
    return { min: VW_CAROUSEL_MIN, max: VW_CAROUSEL_MAX };
  if (kind === 'grid') return { min: VW_GRID_MIN, max: VW_GRID_MAX };
  return { min: VW_FLOAT_COUNT, max: VW_FLOAT_COUNT };
}

export function buildVideoWidgetPresetHtml(
  kind: VideoWidgetKind,
  clipCount?: number,
  hint: string = PLACEHOLDER_HINT_DEFAULT
): string {
  const { min, max } = getClipBounds(kind);
  const defaults: Record<VideoWidgetKind, number> = {
    stories: 4,
    carousel: 3,
    grid: 6,
    float: 1
  };
  const n = Math.min(max, Math.max(min, clipCount ?? defaults[kind]));
  const clipHtml = buildClipHtml(hint);
  const clips = Array.from({ length: n }, () => clipHtml).join('');
  // Floating Video 发布/画布均为 fixed 左下；勿写 position:relative 以免压过样式
  const rootStyle =
    kind === 'float' ? 'display:block;' : 'position:relative;display:block;';
  return `<section class="custom-page-preset-section cp-theme-block cp-vw cp-vw--${kind}" data-cp-video-widget="${kind}" style="${rootStyle}"><div class="cp-vw__track">${clips}</div></section>`;
}

/** 画布与发布页共用布局样式 */
export const VIDEO_WIDGET_CSS = `
.cp-vw {
  position: relative;
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.cp-vw__track {
  display: flex;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
}
.cp-vw__clip {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  cursor: pointer;
  box-sizing: border-box;
  container-type: size;
  background: var(--cp-theme-surface, #f5f5f5);
}
.cp-vw__clip[data-cover=''],
.cp-vw__clip:not([data-cover]) {
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--cp-theme-primary, #3f76fc) 82%, black),
    var(--cp-theme-text-strong, #1f2329)
  );
}
.cp-vw__cover {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  margin: 0 !important;
}
/* 未选片：透明封面沉底，露出 REPLAY 空态（以 data-cover 为准，勿看 img src） */
.cp-vw__clip[data-cover=''] > .cp-vw__cover,
.cp-vw__clip:not([data-cover]) > .cp-vw__cover,
.cp-vw__cover[data-cp-vw-empty='1'] {
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: 0;
  pointer-events: none;
}
.cp-vw__placeholder {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px;
  box-sizing: border-box;
  text-align: center;
  color: #fff;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--cp-theme-primary, #3f76fc) 82%, black),
    var(--cp-theme-text-strong, #1f2329)
  );
}
.cp-vw__clip[data-cover]:not([data-cover='']) > .cp-vw__placeholder {
  display: none;
}
.cp-vw__clip[data-cover]:not([data-cover='']) > .cp-vw__cover {
  position: relative;
  z-index: 1;
  opacity: 1;
  pointer-events: auto;
}
.cp-vw__placeholder-badge {
  padding: 3px 8px;
  border-radius: var(--cp-theme-radius-pill, 999px);
  background: rgba(255, 255, 255, 0.14);
  font-size: clamp(8px, 9cqi, 12px);
  line-height: 1.2;
  letter-spacing: 0.04em;
}
.cp-vw__placeholder-text {
  font-size: clamp(9px, 11cqi, 15px);
  font-weight: 600;
  line-height: 1.25;
}
.cp-vw--stories .cp-vw__placeholder-text,
.cp-vw--float .cp-vw__placeholder-text {
  display: none;
}
.cp-vw__clip .cp-vw__player-host {
  position: absolute;
  inset: 0;
  z-index: 1;
}
.cp-vw--stories,
.cp-vw--carousel {
  position: relative;
}
.cp-vw--stories .cp-vw__track,
.cp-vw--carousel .cp-vw__track {
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
  -webkit-overflow-scrolling: touch;
}
.cp-vw--stories .cp-vw__track::-webkit-scrollbar,
.cp-vw--carousel .cp-vw__track::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
.cp-vw--stories .cp-vw__track {
  padding: 8px 28px 12px 4px;
  scroll-snap-type: x proximity;
}
.cp-vw--stories .cp-vw__clip {
  width: 128px;
  height: 128px;
  border-radius: 50%;
  scroll-snap-align: start;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cp-theme-primary, #3f76fc) 55%, white);
}
.cp-vw--carousel .cp-vw__track {
  padding: 4px 28px 8px 2px;
  scroll-snap-type: x proximity;
}
.cp-vw--carousel .cp-vw__clip {
  width: 300px;
  height: 500px;
  border-radius: var(--cp-theme-radius-lg, 12px);
  scroll-snap-align: start;
}
/* 可横滑提示：左右箭头 */
.cp-vw__scroll-btn {
  position: absolute;
  top: 50%;
  z-index: 5;
  display: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  transform: translateY(-50%);
  background: rgba(255, 255, 255, 0.94);
  color: #334155;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.18);
  -webkit-tap-highlight-color: transparent;
}
.cp-vw--scrollable > .cp-vw__scroll-btn {
  display: inline-flex;
}
.cp-vw__scroll-btn--prev {
  left: 4px;
}
.cp-vw__scroll-btn--next {
  right: 4px;
}
.cp-vw__scroll-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.cp-vw--stories.cp-vw--hint-nudge .cp-vw__track,
.cp-vw--carousel.cp-vw--hint-nudge .cp-vw__track {
  scroll-behavior: smooth;
}
.cp-vw--grid .cp-vw__track {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}
.cp-vw--grid .cp-vw__clip {
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: var(--cp-theme-radius-lg, 12px);
}
/* 轮播展示 / 网格墙：居中播放按钮，避免被当成静态图片 */
.cp-vw--carousel .cp-vw__clip::after,
.cp-vw--grid .cp-vw__clip::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 2;
  width: 48px;
  height: 48px;
  margin: 0;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background-color: rgba(15, 23, 42, 0.48);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23fff'%3E%3Cpath d='M8 5v14l11-7z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: 55% 50%;
  background-size: 22px 22px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.28);
  pointer-events: none;
}
.cp-vw--carousel .cp-vw__clip:has(.cp-vw__player-host)::after,
.cp-vw--grid .cp-vw__clip:has(.cp-vw__player-host)::after,
.cp-vw--carousel .cp-vw__clip[data-cover='']::after,
.cp-vw--grid .cp-vw__clip[data-cover='']::after,
.cp-vw--carousel .cp-vw__clip:not([data-cover])::after,
.cp-vw--grid .cp-vw__clip:not([data-cover])::after {
  opacity: 0;
}
.cp-vw--float {
  /* 画布 iframe / 发布页：相对视口左下固定（侧栏预览另有 editor.scss 覆盖）
   * left/bottom/top 必须 !important：Grapes 会写 #id { top/left }，特异性高于类选择器 */
  position: fixed !important;
  left: 16px !important;
  right: auto !important;
  top: auto !important;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px)) !important;
  z-index: 40 !important;
  width: auto !important;
  height: auto !important;
  min-height: 0 !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  overflow: visible !important;
}
.cp-vw--float.cp-vw--float-above-nav {
  bottom: calc(72px + env(safe-area-inset-bottom, 0px)) !important;
}
.cp-vw--float .cp-vw__track {
  justify-content: flex-start;
  overflow: visible;
}
.cp-vw--float .cp-vw__clip {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
  /* 圆角裁切交给封面/播放器；clip 本身 overflow visible，编辑器操作条才不被挡住 */
  overflow: visible;
}
.cp-vw--float .cp-vw__cover,
.cp-vw--float .cp-vw__placeholder,
.cp-vw--float .cp-vw__player-host {
  border-radius: 50%;
  overflow: hidden;
}
/* 发布页隐藏编辑器 toolbar；编辑器内由 VIDEO_WIDGET_EDITOR_CSS 覆盖显示 */
.cp-vw-toolbar {
  display: none !important;
}
.cp-vw-feed {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: #000;
  display: none;
  flex-direction: column;
}
.cp-vw-feed.is-open {
  display: flex;
}
.cp-vw-feed__close {
  position: absolute;
  top: 12px;
  right: 12px;
  /* 高于播放器内部层（如 pv-log-message z-index:20），避免点不到 */
  z-index: 10050;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: rgba(255,255,255,0.18);
  color: #fff;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
}
.cp-vw-feed__stage {
  flex: 1;
  position: relative;
  z-index: 1;
  min-height: 0;
}
.cp-vw-feed__player {
  position: absolute;
  inset: 0;
}
`;

/** 仅编辑器画布：故事流根级 +/- toolbar */
export const VIDEO_WIDGET_EDITOR_CSS = `
/* 未选片封面对 Grapes 透明，避免空白图片组件样式盖住 REPLAY */
.cp-vw__clip[data-cover=''] > .cp-vw__cover,
.cp-vw__cover[data-cp-vw-empty='1'] {
  opacity: 0 !important;
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
  background: transparent !important;
  border: 0 !important;
  outline: none !important;
  box-shadow: none !important;
}
.cp-vw__placeholder {
  pointer-events: none;
  z-index: 2 !important;
}
.cp-vw__placeholder,
.cp-vw__placeholder * {
  user-select: none;
}
.cp-vw-toolbar {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 25;
  display: none;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}
.cp-vw--stories.cp-vw--toolbar-visible > .cp-vw-toolbar {
  display: flex !important;
}
.cp-vw-toolbar [data-cp-vw-minus],
.cp-vw-toolbar [data-cp-vw-plus] {
  flex-shrink: 0;
  display: inline-flex;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #d6e2ff;
  border-radius: 8px;
  background: #fff;
  color: #3f76fc;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  align-items: center;
  justify-content: center;
}
.cp-vw-toolbar [data-cp-vw-minus]:hover:not(:disabled),
.cp-vw-toolbar [data-cp-vw-plus]:hover:not(:disabled) {
  border-color: #3f76fc;
  background: #f5f8ff;
}
.cp-vw-toolbar [data-cp-vw-minus]:disabled,
.cp-vw-toolbar [data-cp-vw-plus]:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
/* 故事流 / 悬浮视频：隐藏 Clip 级操作条（故事流仅保留根级 Stories Toolbar） */
.cp-vw--stories .cp-vw__clip > .cp-route-actions,
.cp-vw--float .cp-vw__clip > .cp-route-actions,
.cp-vw--stories .cp-route-vw-minus,
.cp-vw--stories .cp-route-vw-plus {
  display: none !important;
}
`;

export function parseVideoWidgetKind(
  raw: string | null | undefined
): VideoWidgetKind | null {
  if (
    raw === 'stories' ||
    raw === 'carousel' ||
    raw === 'grid' ||
    raw === 'float'
  ) {
    return raw;
  }
  return null;
}

export function findVideoWidgetRootEl(
  start: HTMLElement | null
): HTMLElement | null {
  let cur: HTMLElement | null = start;
  while (cur) {
    if (
      cur.hasAttribute?.('data-cp-video-widget') ||
      cur.classList?.contains('cp-vw')
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

export function getClips(root: HTMLElement): HTMLElement[] {
  return Array.prototype.slice.call(
    root.querySelectorAll('.cp-vw__track > .cp-vw__clip')
  );
}

function normalizeVid(vid: string): string {
  if (!vid) return '';
  if (vid.includes('_')) return vid;
  return `${vid}_${vid[0]}`;
}

/** 发布 / 独立预览页：布局增强 + List Preview + Feed */
export function buildVideoWidgetRuntimeScript(): string {
  return `
<script>
(function() {
  var PLAYER_SRC = 'https://player.polyv.net/resp/vod-player-mobile/latest/player.js';
  var previewState = { clip: null, host: null, destroy: null };
  var feedState = { open: false, vids: [], index: 0, destroy: null };
  /** 关闭 Feed 后短时忽略再次打开，避免关闭按钮 click 穿透到下方 Clip */
  var ignoreOpenUntil = 0;

  function loadPlayerSdk(cb) {
    if (window.polyvVideoPlayer) { cb(); return; }
    var s = document.createElement('script');
    s.src = PLAYER_SRC;
    s.onload = function() { cb(); };
    document.head.appendChild(s);
  }

  function normalizeVid(vid) {
    if (!vid) return '';
    if (vid.indexOf('_') >= 0) return vid;
    return vid + '_' + vid.charAt(0);
  }

  function getClips(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.cp-vw__track > .cp-vw__clip'));
  }

  function getKind(root) {
    return root.getAttribute('data-cp-video-widget') || '';
  }

  function stopListPreview() {
    if (previewState.destroy) {
      try { previewState.destroy(); } catch (e) {}
      previewState.destroy = null;
    }
    if (previewState.host && previewState.host.parentNode) {
      previewState.host.parentNode.removeChild(previewState.host);
    }
    previewState.host = null;
    previewState.clip = null;
  }

  function startListPreview(clip) {
    var vid = clip.getAttribute('data-vid') || '';
    if (!vid) return;
    if (previewState.clip === clip) return;
    stopListPreview();
    previewState.clip = clip;
    var host = document.createElement('div');
    host.className = 'cp-vw__player-host';
    var wrapId = 'cp-vw-prev-' + Math.random().toString(36).slice(2, 9);
    var wrap = document.createElement('div');
    wrap.id = wrapId;
    wrap.style.cssText = 'width:100%;height:100%;';
    host.appendChild(wrap);
    clip.appendChild(host);
    previewState.host = host;
    loadPlayerSdk(function() {
      if (previewState.clip !== clip) return;
      try {
        var inst = window.polyvVideoPlayer({
          wrap: '#' + wrapId,
          width: '100%',
          height: '100%',
          vid: normalizeVid(vid),
          autoplay: true,
          df: 1,
          watchStartTime: 0
        });
        previewState.destroy = function() {
          try {
            if (inst && typeof inst.destroy === 'function') inst.destroy();
          } catch (e) {}
        };
        var media = host.querySelector('video');
        if (media) {
          media.muted = true;
          media.setAttribute('muted', '');
          media.playsInline = true;
          var p = media.play();
          if (p && p.catch) p.catch(function() {});
        }
      } catch (e) {
        stopListPreview();
      }
    });
  }

  function bindFeedClose(el) {
    var btn = el.querySelector('.cp-vw-feed__close');
    if (!btn || btn.getAttribute('data-cp-vw-close-bound') === '1') return;
    btn.setAttribute('data-cp-vw-close-bound', '1');
    var onClose = function(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      }
      closeFeed();
    };
    // pointerdown 优先：在 click 穿透到下方 Clip 之前就关掉并设忽略窗
    btn.addEventListener('pointerdown', onClose, true);
    btn.addEventListener('click', onClose, true);
    btn.addEventListener('touchend', onClose, { capture: true, passive: false });
  }

  function ensureFeedDom() {
    var el = document.getElementById('cp-vw-feed');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cp-vw-feed';
      el.className = 'cp-vw-feed';
      // stage 在前、关闭钮在后：同层绘制时按钮在上
      el.innerHTML =
        '<div class="cp-vw-feed__stage"><div class="cp-vw-feed__player" id="cp-vw-feed-player"></div></div>' +
        '<button type="button" class="cp-vw-feed__close" aria-label="close">×</button>';
      document.body.appendChild(el);
      var startY = 0;
      var tracking = false;
      el.addEventListener('touchstart', function(e) {
        if (!e.touches || !e.touches[0]) return;
        if (e.target && e.target.closest && e.target.closest('.cp-vw-feed__close')) return;
        tracking = true;
        startY = e.touches[0].clientY;
      }, { passive: true });
      el.addEventListener('touchend', function(e) {
        if (!tracking) return;
        tracking = false;
        if (e.target && e.target.closest && e.target.closest('.cp-vw-feed__close')) return;
        var t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        var dy = t.clientY - startY;
        if (Math.abs(dy) < 48) return;
        if (dy < 0) goFeed(feedState.index + 1);
        else goFeed(feedState.index - 1);
      }, { passive: true });
      el.addEventListener('wheel', function(e) {
        if (!feedState.open) return;
        if (Math.abs(e.deltaY) < 20) return;
        e.preventDefault();
        if (e.deltaY > 0) goFeed(feedState.index + 1);
        else goFeed(feedState.index - 1);
      }, { passive: false });
    }
    bindFeedClose(el);
    return el;
  }

  function destroyFeedPlayer() {
    if (feedState.destroy) {
      try { feedState.destroy(); } catch (e) {}
      feedState.destroy = null;
    }
    var box = document.getElementById('cp-vw-feed-player');
    if (box) box.innerHTML = '';
  }

  function goFeed(index) {
    if (!feedState.vids.length) return;
    var i = ((index % feedState.vids.length) + feedState.vids.length) % feedState.vids.length;
    feedState.index = i;
    destroyFeedPlayer();
    var box = document.getElementById('cp-vw-feed-player');
    if (!box) return;
    var wrapId = 'cp-vw-feed-wrap';
    box.innerHTML = '<div id="' + wrapId + '" style="width:100%;height:100%;"></div>';
    loadPlayerSdk(function() {
      try {
        var inst = window.polyvVideoPlayer({
          wrap: '#' + wrapId,
          width: '100%',
          height: '100%',
          vid: normalizeVid(feedState.vids[i]),
          autoplay: true
        });
        feedState.destroy = function() {
          try {
            if (inst && typeof inst.destroy === 'function') inst.destroy();
          } catch (e) {}
        };
      } catch (e) {}
    });
  }

  function openFeed(root, startClip) {
    if (Date.now() < ignoreOpenUntil) return;
    var clips = getClips(root).filter(function(c) {
      return !!(c.getAttribute('data-vid') || '');
    });
    if (!clips.length) return;
    var vids = clips.map(function(c) { return c.getAttribute('data-vid') || ''; });
    var start = Math.max(0, clips.indexOf(startClip));
    if (start < 0) start = 0;
    stopListPreview();
    feedState.vids = vids;
    feedState.index = start;
    feedState.open = true;
    var el = ensureFeedDom();
    el.classList.add('is-open');
    document.documentElement.style.overflow = 'hidden';
    goFeed(start);
  }

  function closeFeed() {
    ignoreOpenUntil = Date.now() + 400;
    feedState.open = false;
    destroyFeedPlayer();
    feedState.vids = [];
    var el = document.getElementById('cp-vw-feed');
    // 延后隐藏，避免同一次 click/touch 穿透到下方故事流圆圈再次打开
    setTimeout(function() {
      if (feedState.open) return;
      if (el) el.classList.remove('is-open');
      document.documentElement.style.overflow = '';
    }, 0);
  }

  function updateScrollAffordance(root, track, prevBtn, nextBtn) {
    var max = Math.max(0, track.scrollWidth - track.clientWidth);
    var scrollable = max > 4;
    root.classList.toggle('cp-vw--scrollable', scrollable);
    var canLeft = scrollable && track.scrollLeft > 2;
    var canRight = scrollable && track.scrollLeft < max - 2;
    if (prevBtn) prevBtn.disabled = !canLeft;
    if (nextBtn) nextBtn.disabled = !canRight;
  }

  function ensureScrollAffordance(root) {
    var kind = getKind(root);
    if (kind !== 'stories' && kind !== 'carousel') return;
    var track = root.querySelector('.cp-vw__track');
    if (!track) return;
    var prev = root.querySelector(':scope > .cp-vw__scroll-btn--prev');
    var next = root.querySelector(':scope > .cp-vw__scroll-btn--next');
    if (!prev) {
      prev = document.createElement('button');
      prev.type = 'button';
      prev.className = 'cp-vw__scroll-btn cp-vw__scroll-btn--prev';
      prev.setAttribute('aria-label', 'previous');
      prev.textContent = '\u2039';
      root.appendChild(prev);
    }
    if (!next) {
      next = document.createElement('button');
      next.type = 'button';
      next.className = 'cp-vw__scroll-btn cp-vw__scroll-btn--next';
      next.setAttribute('aria-label', 'next');
      next.textContent = '\u203A';
      root.appendChild(next);
    }
    if (root.getAttribute('data-cp-vw-scroll-bound') !== '1') {
      root.setAttribute('data-cp-vw-scroll-bound', '1');
      var step = kind === 'carousel' ? 312 : 140;
      var onScroll = function() {
        updateScrollAffordance(root, track, prev, next);
      };
      track.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      var stopOpen = function(e) {
        e.preventDefault();
        e.stopPropagation();
      };
      prev.addEventListener('pointerdown', stopOpen);
      next.addEventListener('pointerdown', stopOpen);
      prev.addEventListener('click', function(e) {
        stopOpen(e);
        track.scrollBy({ left: -step, behavior: 'smooth' });
      });
      next.addEventListener('click', function(e) {
        stopOpen(e);
        track.scrollBy({ left: step, behavior: 'smooth' });
      });
      var tryNudge = function() {
        if (root.getAttribute('data-cp-vw-nudged') === '1') return;
        if (track.scrollWidth <= track.clientWidth + 8) return;
        var rect = root.getBoundingClientRect();
        var vh = window.innerHeight || 0;
        var inView = rect.bottom > 40 && rect.top < vh - 40;
        if (!inView) return;
        root.setAttribute('data-cp-vw-nudged', '1');
        root.classList.add('cp-vw--hint-nudge');
        var start = track.scrollLeft;
        track.scrollTo({ left: start + 40, behavior: 'smooth' });
        setTimeout(function() {
          track.scrollTo({ left: start, behavior: 'smooth' });
          setTimeout(function() {
            root.classList.remove('cp-vw--hint-nudge');
          }, 400);
        }, 480);
      };
      tryNudge();
      window.addEventListener('scroll', tryNudge, { passive: true });
    }
    updateScrollAffordance(root, track, prev, next);
  }

  function bindRoot(root) {
    var kind = getKind(root);
    if (kind === 'float') {
      if (document.querySelector('.cp-bottom-nav, [data-gjs-type="bottom-nav"]')) {
        root.classList.add('cp-vw--float-above-nav');
      }
    }

    root.addEventListener('click', function(e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('.cp-vw__scroll-btn')) return;
      var clip = t.closest('.cp-vw__clip');
      if (!clip || !root.contains(clip)) return;
      var vid = clip.getAttribute('data-vid') || '';
      if (!vid) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      openFeed(root, clip);
    });

    if (kind === 'carousel' || kind === 'grid') {
      getClips(root).forEach(function(clip) {
        clip.addEventListener('mouseenter', function() {
          if (clip.getAttribute('data-vid')) startListPreview(clip);
        });
        clip.addEventListener('mouseleave', function() {
          if (previewState.clip === clip) stopListPreview();
        });
      });
    }

    if (kind === 'float') {
      var fclip = getClips(root)[0];
      if (fclip && fclip.getAttribute('data-vid')) {
        startListPreview(fclip);
      }
    }

    if (kind === 'stories') {
      var storyClips = getClips(root).filter(function(c) {
        return !!(c.getAttribute('data-vid') || '');
      });
      var si = 0;
      function cycle() {
        if (!storyClips.length) return;
        if (!root.isConnected) return;
        var rect = root.getBoundingClientRect();
        var inView = rect.bottom > 0 && rect.top < (window.innerHeight || 0);
        if (inView) {
          startListPreview(storyClips[si % storyClips.length]);
          si += 1;
        }
      }
      cycle();
      setInterval(cycle, 3500);
    }

    ensureScrollAffordance(root);
  }

  function initAll() {
    var roots = document.querySelectorAll('[data-cp-video-widget], .cp-vw');
    Array.prototype.forEach.call(roots, bindRoot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
</script>
`.trim();
}

function componentHasClassName(comp: any, className: string): boolean {
  const classes: string[] = comp.getClasses?.() || [];
  const attrs = comp.getAttributes?.() || {};
  const fromAttr =
    typeof attrs.class === 'string'
      ? attrs.class.split(/\s+/).filter(Boolean)
      : [];
  return classes.includes(className) || fromAttr.includes(className);
}

function isVideoWidgetComponent(comp: any): boolean {
  if (!comp) return false;
  const attrs = comp.getAttributes?.() || {};
  return (
    attrs['data-cp-video-widget'] !== undefined ||
    componentHasClassName(comp, 'cp-vw')
  );
}

function findVideoWidgetComponent(editor: any, start: any): any | null {
  const wrapper = editor.getWrapper?.();
  let cur = start;
  while (cur && cur !== wrapper) {
    if (isVideoWidgetComponent(cur)) return cur;
    cur = typeof cur.parent === 'function' ? cur.parent() : null;
  }
  return null;
}

function resolveVideoWidgetComponent(
  editor: any,
  rootEl: HTMLElement
): any | null {
  const id = rootEl.getAttribute('id');
  const getters = [
    editor.DomComponents?.getById?.bind(editor.DomComponents),
    editor.Components?.getById?.bind(editor.Components)
  ].filter(Boolean) as Array<(cid: string) => any>;
  if (id) {
    for (const getById of getters) {
      try {
        const c = getById(id);
        if (c && isVideoWidgetComponent(c)) return c;
      } catch {
        /* ignore */
      }
    }
  }
  const wrapper = editor.getWrapper?.();
  let found: any = null;
  const walk = (comp: any) => {
    if (found || !comp) return;
    if (isVideoWidgetComponent(comp)) {
      const el = typeof comp.getEl === 'function' ? comp.getEl() : null;
      if (el === rootEl) {
        found = comp;
        return;
      }
    }
    comp.components?.().forEach((c: any) => walk(c));
  };
  walk(wrapper);
  return found;
}

function getVideoWidgetDom(comp: any): HTMLElement | null {
  const el = typeof comp.getEl === 'function' ? comp.getEl() : null;
  return el || null;
}

function findTrackComponent(widgetComp: any): any | null {
  let found: any = null;
  const walk = (comp: any) => {
    if (found || !comp) return;
    if (componentHasClassName(comp, 'cp-vw__track')) {
      found = comp;
      return;
    }
    comp.components?.().forEach((c: any) => walk(c));
  };
  walk(widgetComp);
  return found;
}

function getClipComponents(track: any): any[] {
  const list: any[] = [];
  track.components?.().forEach((c: any) => {
    if (componentHasClassName(c, 'cp-vw__clip')) list.push(c);
  });
  return list;
}

function openVideoPickerForClip(editor: any, clipComp: any): void {
  editor.select?.(clipComp);
  if (typeof editor.runCommand === 'function') {
    editor.runCommand('open-material-dialog', {
      type: 'video',
      component: clipComp
    });
  }
}

/** 在 afterIndex 之后插入；无参照时追加到末尾 */
export function resolveClipInsertAt(
  clipCount: number,
  afterIndex: number
): number {
  if (
    !Number.isFinite(afterIndex) ||
    afterIndex < 0 ||
    afterIndex >= clipCount
  ) {
    return clipCount;
  }
  return afterIndex + 1;
}

function addClip(
  editor: any,
  widgetComp: any,
  afterClipEl?: HTMLElement | null
): void {
  const rootEl = getVideoWidgetDom(widgetComp);
  if (!rootEl) return;
  const kind = parseVideoWidgetKind(
    rootEl.getAttribute('data-cp-video-widget')
  );
  if (!kind || kind === 'float') return;
  const { max } = getClipBounds(kind);
  const clips = getClips(rootEl);
  if (clips.length >= max) return;
  const track = findTrackComponent(widgetComp);
  if (!track) return;

  // 轮播展示 / 网格墙：插到当前 Clip 的下一个；故事流根级 toolbar 无参照则追加末尾
  const afterIndex =
    afterClipEl && clips.includes(afterClipEl)
      ? clips.indexOf(afterClipEl)
      : -1;
  const at = resolveClipInsertAt(clips.length, afterIndex);
  track.components().add(CLIP_HTML, { at });

  afterDomTick(() => {
    const clipComps = getClipComponents(track);
    const neu = clipComps[at] ?? clipComps[clipComps.length - 1];
    if (neu) openVideoPickerForClip(editor, neu);
    else editor.select(widgetComp);
    syncStoriesToolbar(editor);
    syncScrollAffordances(editor);
  });
}

function removeClip(
  editor: any,
  widgetComp: any,
  clipEl?: HTMLElement | null
): void {
  const rootEl = getVideoWidgetDom(widgetComp);
  if (!rootEl) return;
  const kind = parseVideoWidgetKind(
    rootEl.getAttribute('data-cp-video-widget')
  );
  if (!kind || kind === 'float') return;
  const { min } = getClipBounds(kind);
  const clips = getClips(rootEl);
  if (clips.length <= min) return;
  const track = findTrackComponent(widgetComp);
  if (!track) return;
  const clipComps = getClipComponents(track);

  let targetEl: HTMLElement | null =
    clipEl && clips.includes(clipEl) ? clipEl : null;
  if (!targetEl) {
    const selClip = findClipComponentFromSelection(editor.getSelected?.());
    const selEl = typeof selClip?.getEl === 'function' ? selClip.getEl() : null;
    if (selEl && clips.includes(selEl)) targetEl = selEl;
  }
  if (!targetEl) targetEl = clips[clips.length - 1] || null;
  if (!targetEl) return;

  const idx = clips.indexOf(targetEl);
  const target = clipComps[idx];
  if (target) target.remove();
  afterDomTick(() => {
    editor.select(widgetComp);
    syncStoriesToolbar(editor);
    syncScrollAffordances(editor);
  });
}

function ensureEditorStyles(doc: Document): void {
  if (doc.getElementById('cp-vw-editor-style')) return;
  const style = doc.createElement('style');
  style.id = 'cp-vw-editor-style';
  style.textContent = VIDEO_WIDGET_EDITOR_CSS;
  doc.head.appendChild(style);
}

function ensureStoriesToolbar(rootEl: HTMLElement): HTMLElement {
  let bar = rootEl.querySelector(
    ':scope > .cp-vw-toolbar'
  ) as HTMLElement | null;
  if (!bar) {
    bar = rootEl.ownerDocument.createElement('div');
    bar.className = 'cp-vw-toolbar';
    bar.setAttribute('contenteditable', 'false');
    bar.innerHTML =
      '<button type="button" data-cp-vw-minus title="删除视频">−</button>' +
      '<button type="button" data-cp-vw-plus title="添加视频">+</button>';
    rootEl.appendChild(bar);
  }
  return bar;
}

function updateEditorScrollAffordance(rootEl: HTMLElement): void {
  const kind = parseVideoWidgetKind(
    rootEl.getAttribute('data-cp-video-widget')
  );
  if (kind !== 'stories' && kind !== 'carousel') return;
  const track = rootEl.querySelector('.cp-vw__track') as HTMLElement | null;
  if (!track) return;
  const doc = rootEl.ownerDocument;
  let prev = rootEl.querySelector(
    ':scope > .cp-vw__scroll-btn--prev'
  ) as HTMLButtonElement | null;
  let next = rootEl.querySelector(
    ':scope > .cp-vw__scroll-btn--next'
  ) as HTMLButtonElement | null;
  if (!prev) {
    prev = doc.createElement('button');
    prev.type = 'button';
    prev.className = 'cp-vw__scroll-btn cp-vw__scroll-btn--prev';
    prev.setAttribute('aria-label', 'previous');
    prev.setAttribute('contenteditable', 'false');
    prev.textContent = '\u2039';
    rootEl.appendChild(prev);
  }
  if (!next) {
    next = doc.createElement('button');
    next.type = 'button';
    next.className = 'cp-vw__scroll-btn cp-vw__scroll-btn--next';
    next.setAttribute('aria-label', 'next');
    next.setAttribute('contenteditable', 'false');
    next.textContent = '\u203A';
    rootEl.appendChild(next);
  }
  if (rootEl.getAttribute('data-cp-vw-scroll-bound') !== '1') {
    rootEl.setAttribute('data-cp-vw-scroll-bound', '1');
    const step = kind === 'carousel' ? 312 : 140;
    const onScroll = () => updateEditorScrollAffordance(rootEl);
    track.addEventListener('scroll', onScroll, { passive: true });
    doc.defaultView?.addEventListener('resize', onScroll);
    prev.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      track.scrollBy({ left: -step, behavior: 'smooth' });
    });
    next.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      track.scrollBy({ left: step, behavior: 'smooth' });
    });
  }
  const max = Math.max(0, track.scrollWidth - track.clientWidth);
  const scrollable = max > 4;
  rootEl.classList.toggle('cp-vw--scrollable', scrollable);
  const canLeft = scrollable && track.scrollLeft > 2;
  const canRight = scrollable && track.scrollLeft < max - 2;
  prev.disabled = !canLeft;
  next.disabled = !canRight;
}

function syncScrollAffordances(editor: any): void {
  const frame = editor.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frame?.contentDocument;
  if (!doc) return;
  ensureEditorStyles(doc);
  doc
    .querySelectorAll<HTMLElement>(
      '[data-cp-video-widget="stories"], [data-cp-video-widget="carousel"], .cp-vw--stories, .cp-vw--carousel'
    )
    .forEach((rootEl) => updateEditorScrollAffordance(rootEl));
}

function updateStoriesToolbarDisabled(rootEl: HTMLElement): void {
  const { min, max } = getClipBounds('stories');
  const count = getClips(rootEl).length;
  rootEl
    .querySelectorAll<HTMLButtonElement>('.cp-vw-toolbar [data-cp-vw-minus]')
    .forEach((btn) => {
      btn.disabled = count <= min;
    });
  rootEl
    .querySelectorAll<HTMLButtonElement>('.cp-vw-toolbar [data-cp-vw-plus]')
    .forEach((btn) => {
      btn.disabled = count >= max;
    });
}

function hideAllStoriesToolbars(doc: Document): void {
  doc
    .querySelectorAll('.cp-vw--stories.cp-vw--toolbar-visible')
    .forEach((el) => {
      el.classList.remove('cp-vw--toolbar-visible');
    });
}

function resolveStoriesWidgetComp(editor: any, selected: any): any | null {
  if (!selected) return null;
  // 选中 Clip 时从 DOM 定位 stories 根组件
  const el = typeof selected.getEl === 'function' ? selected.getEl() : null;
  const rootEl = findVideoWidgetRootEl(el);
  if (
    rootEl &&
    parseVideoWidgetKind(rootEl.getAttribute('data-cp-video-widget')) ===
      'stories'
  ) {
    return resolveVideoWidgetComponent(editor, rootEl);
  }
  let cur = selected;
  while (cur) {
    const cel = typeof cur.getEl === 'function' ? cur.getEl() : null;
    if (
      parseVideoWidgetKind(cel?.getAttribute?.('data-cp-video-widget')) ===
      'stories'
    ) {
      return cur;
    }
    cur = typeof cur.parent === 'function' ? cur.parent() : null;
  }
  return null;
}

function syncStoriesToolbar(editor: any): void {
  const frame = editor.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frame?.contentDocument;
  if (!doc) return;
  ensureEditorStyles(doc);
  hideAllStoriesToolbars(doc);

  const selected = editor.getSelected?.();
  const widgetComp = resolveStoriesWidgetComp(editor, selected);
  const rootEl = widgetComp ? getVideoWidgetDom(widgetComp) : null;
  if (!rootEl || !rootEl.classList.contains('cp-vw--stories')) return;

  ensureStoriesToolbar(rootEl);
  rootEl.classList.add('cp-vw--toolbar-visible');
  updateStoriesToolbarDisabled(rootEl);
}

/** 清掉 Grapes 写入的 top/left/position，避免压过左下 fixed */
function normalizeFloatComponentStyles(comp: any): void {
  if (!comp) return;
  const el = typeof comp.getEl === 'function' ? comp.getEl() : null;
  const kind = parseVideoWidgetKind(
    el?.getAttribute?.('data-cp-video-widget') ||
      comp.getAttributes?.()?.['data-cp-video-widget']
  );
  if (kind !== 'float' && !componentHasClassName(comp, 'cp-vw--float')) {
    // 也可能是 float 根被包了一层，再向下找
    let found: any = null;
    const walk = (c: any) => {
      if (found || !c) return;
      const attrs = c.getAttributes?.() || {};
      if (
        attrs['data-cp-video-widget'] === 'float' ||
        componentHasClassName(c, 'cp-vw--float')
      ) {
        found = c;
        return;
      }
      c.components?.().forEach((child: any) => walk(child));
    };
    walk(comp);
    if (found) normalizeFloatComponentStyles(found);
    return;
  }
  try {
    comp.removeStyle?.('top');
    comp.removeStyle?.('left');
    comp.removeStyle?.('right');
    comp.removeStyle?.('bottom');
    comp.removeStyle?.('position');
    comp.removeStyle?.('height');
    comp.addStyle?.({
      position: 'fixed',
      left: '16px',
      right: 'auto',
      top: 'auto',
      bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
      width: 'auto',
      height: 'auto',
      'min-height': '0',
      margin: '0',
      padding: '0'
    });
  } catch {
    /* ignore */
  }
  if (el) {
    el.style.setProperty('position', 'fixed', 'important');
    el.style.setProperty('left', '16px', 'important');
    el.style.setProperty('right', 'auto', 'important');
    el.style.setProperty('top', 'auto', 'important');
    el.style.setProperty(
      'bottom',
      'calc(16px + env(safe-area-inset-bottom, 0px))',
      'important'
    );
  }
}

/** 画布内有底部导航时抬高悬浮球，与发布 runtime 一致 */
function syncFloatAboveNav(editor: any): void {
  const frame = editor.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frame?.contentDocument;
  if (!doc) return;
  const hasNav = !!doc.querySelector(
    '.cp-bottom-nav, [data-gjs-type="bottom-nav"]'
  );
  doc.querySelectorAll('.cp-vw--float').forEach((node) => {
    const el = node as HTMLElement;
    el.classList.toggle('cp-vw--float-above-nav', hasNav);
    if (hasNav) {
      el.style.setProperty(
        'bottom',
        'calc(72px + env(safe-area-inset-bottom, 0px))',
        'important'
      );
    } else if (el.style.bottom) {
      el.style.setProperty(
        'bottom',
        'calc(16px + env(safe-area-inset-bottom, 0px))',
        'important'
      );
    }
  });
}

function syncAllFloatWidgets(editor: any): void {
  const wrapper = editor.getWrapper?.();
  if (!wrapper) {
    syncFloatAboveNav(editor);
    return;
  }
  const walk = (comp: any) => {
    if (!comp) return;
    const attrs = comp.getAttributes?.() || {};
    if (
      attrs['data-cp-video-widget'] === 'float' ||
      componentHasClassName(comp, 'cp-vw--float')
    ) {
      normalizeFloatComponentStyles(comp);
    }
    comp.components?.().forEach((c: any) => walk(c));
  };
  walk(wrapper);
  syncFloatAboveNav(editor);
}

function bindVideoWidgetDomOnce(editor: any, doc: Document): void {
  if ((doc as any).__cpVideoWidgetBound) return;
  (doc as any).__cpVideoWidgetBound = true;
  ensureEditorStyles(doc);

  doc.addEventListener(
    'dblclick',
    (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      const clip = t.closest('.cp-vw__clip') as HTMLElement | null;
      if (!clip) return;
      const root = findVideoWidgetRootEl(clip);
      if (!root) return;
      e.preventDefault();
      e.stopPropagation();
      const widgetComp = resolveVideoWidgetComponent(editor, root);
      const track = widgetComp ? findTrackComponent(widgetComp) : null;
      const clipComps = track ? getClipComponents(track) : [];
      const idx = getClips(root).indexOf(clip);
      const clipComp = clipComps[idx];
      if (clipComp) openVideoPickerForClip(editor, clipComp);
    },
    true
  );

  doc.addEventListener(
    'click',
    (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      const plus = t.closest('[data-cp-vw-plus]') as HTMLElement | null;
      const minus = t.closest('[data-cp-vw-minus]') as HTMLElement | null;
      if (!plus && !minus) return;
      e.preventDefault();
      e.stopPropagation();
      const clip = t.closest('.cp-vw__clip') as HTMLElement | null;
      const root = findVideoWidgetRootEl(t);
      if (!root) return;
      const widgetComp = resolveVideoWidgetComponent(editor, root);
      if (!widgetComp) return;
      if (plus) {
        addClip(editor, widgetComp, clip);
        afterDomTick(() => syncStoriesToolbar(editor));
      }
      if (minus) removeClip(editor, widgetComp, clip);
    },
    true
  );
}

/**
 * GrapesJS 插件：画布内双击换片；
 * 故事流 +/- 在组件根级 toolbar；Video Carousel / 网格墙在 Clip 操作条。
 */
export function polyvVideoWidgetsPlugin(editor: any) {
  const onFrameReady = () => {
    afterDomTick(() => {
      const frame = editor.Canvas?.getFrameEl?.() as
        | HTMLIFrameElement
        | undefined;
      const doc = frame?.contentDocument;
      if (!doc) return;
      bindVideoWidgetDomOnce(editor, doc);
      syncStoriesToolbar(editor);
      syncScrollAffordances(editor);
      syncAllFloatWidgets(editor);
    });
  };

  editor.on('load', onFrameReady);
  editor.on('canvas:frame:load', onFrameReady);
  editor.on('component:selected', () => {
    afterDomTick(() => {
      syncStoriesToolbar(editor);
      syncScrollAffordances(editor);
      syncAllFloatWidgets(editor);
    });
  });
  editor.on('component:deselected', () => {
    afterDomTick(() => syncStoriesToolbar(editor));
  });
  editor.on('component:add', (comp: any) => {
    afterDomTick(() => {
      normalizeFloatComponentStyles(comp);
      syncScrollAffordances(editor);
      syncAllFloatWidgets(editor);
    });
  });
  editor.on('component:remove', () => {
    afterDomTick(() => {
      syncFloatAboveNav(editor);
      syncScrollAffordances(editor);
    });
  });
}

/** 供 material-select / 外部判断 */
export function isVideoWidgetClipComponent(comp: any): boolean {
  if (!comp) return false;
  if (componentHasClassName(comp, 'cp-vw__clip')) return true;
  const el = typeof comp.getEl === 'function' ? comp.getEl() : null;
  return !!el?.classList?.contains?.('cp-vw__clip');
}

export function findClipComponentFromSelection(comp: any): any | null {
  let cur = comp;
  while (cur) {
    if (isVideoWidgetClipComponent(cur)) return cur;
    cur = typeof cur.parent === 'function' ? cur.parent() : null;
  }
  return null;
}

export { findVideoWidgetComponent, normalizeVid };
