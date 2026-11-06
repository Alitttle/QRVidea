/**
 * 自定义页「轮播图」：编辑器切换/增减 + 独立预览/发布页运行时。
 * 形态为图片预设 HTML（data-cp-carousel），非 polyv-* 组件类型。
 */

function afterDomTick(fn: () => void): void {
  queueMicrotask(fn);
}

export const CAROUSEL_MIN_SLIDES = 2;
export const CAROUSEL_MAX_SLIDES = 10;
export const CAROUSEL_DEFAULT_INTERVAL_MS = 3000;

const PLACEHOLDER_IMG =
  'https://static.kingswayvideo.com/system/uploadmaterial/20260414/xiaoai.png?x-oss-process=image/format,webp,image/resize,w_750';

export const SLIDE_HTML = `<div class="cp-carousel__slide nav-list action-radius"><section class="link-img-box" style="width:100%;height:100%;"><img src="${PLACEHOLDER_IMG}" alt="" style="width:100%;height:100%;display:block;object-fit:cover;"></section></div>`;

/** 画布与发布页共用的轮播布局样式 */
export const CAROUSEL_CSS = `
.cp-carousel {
  position: relative;
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.cp-carousel__viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--cp-theme-radius-lg, 12px);
  background: var(--cp-theme-surface, #f5f5f5);
}
.cp-carousel__track {
  display: flex;
  width: 100%;
  height: 100%;
  transition: transform 0.35s ease;
  will-change: transform;
}
.cp-carousel__slide {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  margin: 0 !important;
}
.cp-carousel__slide .link-img-box {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
.cp-carousel__slide img {
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  margin: 0 !important;
  display: block;
  object-fit: cover;
  border-radius: 0 !important;
}
.cp-carousel__dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 10px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  z-index: 2;
  pointer-events: none;
}
.cp-carousel__dot {
  pointer-events: auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  display: inline-block;
  flex-shrink: 0;
}
.cp-carousel__dot.is-active {
  background: #fff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.18);
  transform: scale(1.15);
}
/* 旧版根节点悬浮条：若误写入 HTML 则隐藏 */
.cp-carousel-toolbar {
  display: none !important;
}
`;

/** 仅编辑器画布 */
export const CAROUSEL_EDITOR_CSS = `
.cp-carousel__dots {
  pointer-events: auto;
}
`;

export function parseCarouselInterval(raw: string | null | undefined): number {
  const n = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(n) || n < 800) return CAROUSEL_DEFAULT_INTERVAL_MS;
  return n;
}

function findCarouselRootEl(start: HTMLElement | null): HTMLElement | null {
  let cur: HTMLElement | null = start;
  while (cur) {
    if (
      cur.hasAttribute?.('data-cp-carousel') ||
      cur.classList?.contains('cp-carousel')
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

function getSlides(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll('.cp-carousel__track > .cp-carousel__slide')
  ) as HTMLElement[];
}

function getDots(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll('.cp-carousel__dots > .cp-carousel__dot')
  ) as HTMLElement[];
}

function getTrack(root: HTMLElement): HTMLElement | null {
  return root.querySelector('.cp-carousel__track') as HTMLElement | null;
}

export function goToCarouselIndex(root: HTMLElement, index: number): void {
  const slides = getSlides(root);
  if (!slides.length) return;
  const i = ((index % slides.length) + slides.length) % slides.length;
  const track = getTrack(root);
  if (track) {
    track.style.transform = `translateX(-${i * 100}%)`;
  }
  root.setAttribute('data-cp-carousel-index', String(i));
  const dots = getDots(root);
  dots.forEach((d, di) => {
    d.classList.toggle('is-active', di === i);
  });
}

type GjsLikeComponent = {
  getEl?: () => HTMLElement | null;
  getAttributes?: () => Record<string, string>;
  addAttributes?: (attrs: Record<string, string>) => void;
  parent?: () => GjsLikeComponent | null | undefined;
};

function persistCarouselIndexOnComponent(
  fromComp: GjsLikeComponent | null | undefined,
  index: number
): void {
  let p: GjsLikeComponent | null | undefined = fromComp;
  while (p) {
    const attrs = p.getAttributes?.() || {};
    const cls = attrs.class;
    if (
      attrs['data-cp-carousel'] != null ||
      (typeof cls === 'string' && /\bcp-carousel\b/.test(cls))
    ) {
      p.addAttributes?.({ 'data-cp-carousel-index': String(index) });
      return;
    }
    p = p.parent?.();
  }
}

/**
 * 根据图片 DOM/组件定位所属 slide，并展示该张（选图后 Grapes 重绘会丢掉 transform）。
 * 返回是否成功定位到轮播内图片。
 */
export function revealCarouselSlideContainingImage(
  imgOrEl:
    | HTMLElement
    | (GjsLikeComponent & { getEl?: () => HTMLElement | null })
    | null
    | undefined
): boolean {
  const maybeComp =
    imgOrEl && typeof (imgOrEl as GjsLikeComponent).getEl === 'function'
      ? (imgOrEl as GjsLikeComponent)
      : null;
  const el = maybeComp
    ? maybeComp.getEl?.() || null
    : (imgOrEl as HTMLElement | null);
  if (!el || typeof (el as HTMLElement).closest !== 'function') return false;
  const root = findCarouselRootEl(el);
  if (!root) return false;
  const slide = el.closest('.cp-carousel__slide') as HTMLElement | null;
  if (!slide || !root.contains(slide)) return false;
  const index = getSlides(root).indexOf(slide);
  if (index < 0) return false;
  goToCarouselIndex(root, index);
  persistCarouselIndexOnComponent(maybeComp, index);
  return true;
}

/** 选图/重绘后延迟多次同步，覆盖 GrapesJS 异步 DOM 更新 */
export function scheduleRevealCarouselSlideContainingImage(
  imgOrEl:
    | HTMLElement
    | (GjsLikeComponent & { getEl?: () => HTMLElement | null })
    | null
    | undefined
): void {
  const run = () => revealCarouselSlideContainingImage(imgOrEl);
  afterDomTick(run);
  setTimeout(run, 0);
  setTimeout(run, 80);
  setTimeout(run, 220);
  setTimeout(run, 500);
}

/** 发布/独立预览页运行时 */
export function buildCarouselRuntimeScript(): string {
  return `
<script>
(function() {
  var DEFAULT_INTERVAL = ${CAROUSEL_DEFAULT_INTERVAL_MS};
  var SWIPE_THRESHOLD = 40;

  function parseInterval(raw) {
    var n = parseInt(String(raw || ''), 10);
    if (!isFinite(n) || n < 800) return DEFAULT_INTERVAL;
    return n;
  }

  function getSlides(root) {
    return Array.prototype.slice.call(
      root.querySelectorAll('.cp-carousel__track > .cp-carousel__slide')
    );
  }

  function getDots(root) {
    return Array.prototype.slice.call(
      root.querySelectorAll('.cp-carousel__dots > .cp-carousel__dot')
    );
  }

  function goTo(root, index, state) {
    var slides = getSlides(root);
    if (!slides.length) return;
    var i = ((index % slides.length) + slides.length) % slides.length;
    state.index = i;
    var track = root.querySelector('.cp-carousel__track');
    if (track) track.style.transform = 'translateX(-' + i * 100 + '%)';
    getDots(root).forEach(function(d, di) {
      if (di === i) d.classList.add('is-active');
      else d.classList.remove('is-active');
    });
  }

  function syncDots(root, state) {
    var slides = getSlides(root);
    var wrap = root.querySelector('.cp-carousel__dots');
    if (!wrap) return;
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    slides.forEach(function(_, i) {
      var dot = document.createElement('span');
      dot.className = 'cp-carousel__dot' + (i === state.index ? ' is-active' : '');
      wrap.appendChild(dot);
    });
  }

  function initOne(root) {
    var toolbar = root.querySelector('.cp-carousel-toolbar');
    if (toolbar) toolbar.parentNode.removeChild(toolbar);
    root.classList.remove('cp-carousel--toolbar-visible');

    var state = { index: 0, timer: null, suppressClick: false };
    var interval = parseInterval(root.getAttribute('data-interval'));
    syncDots(root, state);
    goTo(root, 0, state);

    function stop() {
      if (state.timer) {
        clearInterval(state.timer);
        state.timer = null;
      }
    }

    function start() {
      stop();
      var slides = getSlides(root);
      if (slides.length < 2) return;
      state.timer = setInterval(function() {
        goTo(root, state.index + 1, state);
      }, interval);
    }

    function bump() {
      stop();
      start();
    }

    root.addEventListener('click', function(e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var dot = t.closest('.cp-carousel__dot');
      if (dot && root.contains(dot)) {
        e.preventDefault();
        e.stopPropagation();
        var dots = getDots(root);
        var di = dots.indexOf(dot);
        if (di >= 0) {
          goTo(root, di, state);
          bump();
        }
        return;
      }
      if (state.suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        state.suppressClick = false;
      }
    }, true);

    var startX = 0;
    var startY = 0;
    var tracking = false;
    var moved = false;

    root.addEventListener('touchstart', function(e) {
      if (!e.touches || !e.touches[0]) return;
      tracking = true;
      moved = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    root.addEventListener('touchmove', function(e) {
      if (!tracking || !e.touches || !e.touches[0]) return;
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        moved = true;
      }
    }, { passive: true });

    root.addEventListener('touchend', function(e) {
      if (!tracking) return;
      tracking = false;
      var touch = (e.changedTouches && e.changedTouches[0]) || null;
      if (!touch) return;
      var dx = touch.clientX - startX;
      var dy = touch.clientY - startY;
      if (moved && Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        state.suppressClick = true;
        if (dx < 0) goTo(root, state.index + 1, state);
        else goTo(root, state.index - 1, state);
        bump();
        setTimeout(function() { state.suppressClick = false; }, 350);
      }
    }, { passive: true });

    start();
  }

  function initAll() {
    var roots = document.querySelectorAll('[data-cp-carousel], .cp-carousel');
    Array.prototype.forEach.call(roots, initOne);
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

function isCarouselComponent(comp: any): boolean {
  if (!comp) return false;
  const attrs = comp.getAttributes?.() || {};
  const classes: string[] = comp.getClasses?.() || [];
  const cls =
    typeof attrs.class === 'string'
      ? attrs.class.split(/\s+/).filter(Boolean)
      : classes;
  return attrs['data-cp-carousel'] !== undefined || cls.includes('cp-carousel');
}

function findCarouselComponent(editor: any, start: any): any | null {
  const wrapper = editor.getWrapper?.();
  let cur = start;
  while (cur && cur !== wrapper) {
    if (isCarouselComponent(cur)) return cur;
    cur = typeof cur.parent === 'function' ? cur.parent() : null;
  }
  return null;
}

/** 从 DOM 根解析轮播 GrapesJS 组件（工具条点击时 Utils.getComponentModel 可能拿不到） */
function resolveCarouselComponent(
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
        const byId = getById(id);
        if (isCarouselComponent(byId)) return byId;
      } catch {
        /* ignore */
      }
    }
  }
  const model = editor.Utils?.getComponentModel?.(rootEl);
  if (model) {
    const fromModel = findCarouselComponent(editor, model);
    if (fromModel) return fromModel;
  }
  const selected = editor.getSelected?.();
  if (selected) {
    const fromSelected = findCarouselComponent(editor, selected);
    if (fromSelected) return fromSelected;
  }
  // 遍历 wrapper 按 id / data-cp-carousel 匹配
  const wrapper = editor.getWrapper?.();
  let matched: any = null;
  const walk = (comp: any) => {
    if (matched || !comp) return;
    if (id && comp.getId?.() === id) {
      matched = comp;
      return;
    }
    if (isCarouselComponent(comp) && comp.getEl?.() === rootEl) {
      matched = comp;
      return;
    }
    comp.components?.().forEach((c: any) => walk(c));
  };
  if (wrapper) walk(wrapper);
  return matched && isCarouselComponent(matched)
    ? matched
    : findCarouselComponent(editor, matched);
}

function getCarouselDom(comp: any): HTMLElement | null {
  return (
    typeof comp?.getEl === 'function' ? comp.getEl() : null
  ) as HTMLElement | null;
}

function stripLegacyRootToolbar(rootEl: HTMLElement): void {
  rootEl
    .querySelectorAll(':scope > .cp-carousel-toolbar')
    .forEach((el) => el.remove());
  rootEl.classList.remove('cp-carousel--toolbar-visible');
}

/** 同步 nav-list 操作条上 +/- 的禁用态 */
function updateNavListPlusMinusDisabled(rootEl: HTMLElement): void {
  const count = getSlides(rootEl).length;
  rootEl
    .querySelectorAll<HTMLButtonElement>('[data-cp-carousel-minus]')
    .forEach((btn) => {
      btn.disabled = count <= CAROUSEL_MIN_SLIDES;
    });
  rootEl
    .querySelectorAll<HTMLButtonElement>('[data-cp-carousel-plus]')
    .forEach((btn) => {
      btn.disabled = count >= CAROUSEL_MAX_SLIDES;
    });
}

function componentHasClassName(comp: any, className: string): boolean {
  const cls: string[] = comp.getClasses?.() || [];
  if (cls.includes(className)) return true;
  const attrs = comp.getAttributes?.() || {};
  const ac = typeof attrs.class === 'string' ? attrs.class : '';
  return ac.split(/\s+/).filter(Boolean).includes(className);
}

function findDeepByClass(rootComp: any, className: string): any | null {
  let found: any = null;
  const walk = (comp: any) => {
    if (found || !comp) return;
    if (componentHasClassName(comp, className)) {
      found = comp;
      return;
    }
    comp.components?.().forEach((c: any) => walk(c));
  };
  walk(rootComp);
  return found;
}

function rebuildDotsInComponents(carouselComp: any, rootEl: HTMLElement): void {
  const slides = getSlides(rootEl);
  const current =
    Number.parseInt(rootEl.getAttribute('data-cp-carousel-index') || '0', 10) ||
    0;
  const dotsComp = findDeepByClass(carouselComp, 'cp-carousel__dots');

  const dotsHtml =
    `<div class="cp-carousel__dots" aria-hidden="true">` +
    slides
      .map(
        (_, i) =>
          `<span class="cp-carousel__dot${i === current ? ' is-active' : ''}"></span>`
      )
      .join('') +
    `</div>`;

  if (dotsComp) {
    dotsComp.replaceWith(dotsHtml);
  } else {
    carouselComp.append(dotsHtml);
  }
  afterDomTick(() => {
    const el = getCarouselDom(carouselComp) || rootEl;
    stripLegacyRootToolbar(el);
    goToCarouselIndex(el, Math.min(current, Math.max(0, slides.length - 1)));
    updateNavListPlusMinusDisabled(el);
  });
}

function findTrackComponent(carouselComp: any): any | null {
  return findDeepByClass(carouselComp, 'cp-carousel__track');
}

/** 取 slide 内第一张 image 组件，用于打开素材库换图 */
function findSlideImageComponent(slideComp: any): any | null {
  return findDeepByTagOrType(slideComp, 'img', 'image');
}

function findDeepByTagOrType(
  rootComp: any,
  tagName: string,
  typeName: string
): any | null {
  let found: any = null;
  const walk = (comp: any) => {
    if (found || !comp) return;
    if (
      comp.is?.(typeName) ||
      String(comp.get?.('tagName') || '').toLowerCase() === tagName
    ) {
      found = comp;
      return;
    }
    comp.components?.().forEach((c: any) => walk(c));
  };
  walk(rootComp);
  return found;
}

function getSlideComponents(track: any): any[] {
  const slideComps: any[] = [];
  track.components?.().forEach((c: any) => {
    if (componentHasClassName(c, 'cp-carousel__slide')) slideComps.push(c);
  });
  return slideComps;
}

/** 新增一张后选中其图片并打开素材库 */
function openImagePickerForSlide(editor: any, slideComp: any): void {
  const imgComp = findSlideImageComponent(slideComp);
  if (!imgComp) {
    editor.select?.(slideComp);
    return;
  }
  editor.select?.(imgComp);
  if (typeof editor.runCommand === 'function') {
    // 与双击换图一致：显式传入 component，避免弹窗期间选区丢失
    editor.runCommand('open-material-dialog', {
      type: 'image',
      component: imgComp
    });
  }
}

function addSlide(editor: any, carouselComp: any): void {
  const rootEl = getCarouselDom(carouselComp);
  if (!rootEl) return;
  const slides = getSlides(rootEl);
  if (slides.length >= CAROUSEL_MAX_SLIDES) return;
  const track = findTrackComponent(carouselComp);
  if (!track) {
    console.warn('[cp-carousel] track component not found, skip add');
    return;
  }
  track.append(SLIDE_HTML);
  afterDomTick(() => {
    const el = getCarouselDom(carouselComp);
    if (!el) return;
    rebuildDotsInComponents(carouselComp, el);
    const lastIndex = getSlides(el).length - 1;
    goToCarouselIndex(el, lastIndex);
    carouselComp.addAttributes?.({
      'data-cp-carousel-index': String(lastIndex)
    });
    updateNavListPlusMinusDisabled(el);
    const slideComps = getSlideComponents(track);
    const newSlide = slideComps[slideComps.length - 1];
    if (newSlide) {
      openImagePickerForSlide(editor, newSlide);
    } else {
      editor.select(carouselComp);
    }
  });
}

function removeCurrentSlide(editor: any, carouselComp: any): void {
  const rootEl = getCarouselDom(carouselComp);
  if (!rootEl) return;
  const slides = getSlides(rootEl);
  if (slides.length <= CAROUSEL_MIN_SLIDES) return;
  const index =
    Number.parseInt(rootEl.getAttribute('data-cp-carousel-index') || '0', 10) ||
    0;
  const track = findTrackComponent(carouselComp);
  if (!track) {
    console.warn('[cp-carousel] track component not found, skip remove');
    return;
  }
  const slideComps = getSlideComponents(track);
  const target = slideComps[index];
  if (target) target.remove();
  afterDomTick(() => {
    const el = getCarouselDom(carouselComp);
    if (!el) return;
    rebuildDotsInComponents(carouselComp, el);
    goToCarouselIndex(el, Math.min(index, getSlides(el).length - 1));
    updateNavListPlusMinusDisabled(el);
    editor.select(carouselComp);
  });
}

function bindCarouselDomOnce(editor: any, doc: Document): void {
  if ((doc as any).__cpCarouselBound) return;
  (doc as any).__cpCarouselBound = true;

  doc.addEventListener(
    'click',
    (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;

      const plus = t.closest('[data-cp-carousel-plus]') as HTMLElement | null;
      const minus = t.closest('[data-cp-carousel-minus]') as HTMLElement | null;
      const dot = t.closest('.cp-carousel__dot') as HTMLElement | null;

      if (plus || minus || dot) {
        e.preventDefault();
        e.stopPropagation();
      }

      const root = findCarouselRootEl(t);
      if (!root) return;

      const carouselComp = resolveCarouselComponent(editor, root);

      if (plus && root.contains(plus)) {
        if (carouselComp) addSlide(editor, carouselComp);
        return;
      }
      if (minus && root.contains(minus)) {
        if (carouselComp) removeCurrentSlide(editor, carouselComp);
        return;
      }
      if (dot && root.contains(dot)) {
        const dots = getDots(root);
        const di = dots.indexOf(dot);
        if (di >= 0) goToCarouselIndex(root, di);
      }
    },
    true
  );
}

/**
 * GrapesJS 插件：编辑器内圆点切换；增减由 nav-list 操作条 +/- 触发（无自动播放）。
 */
export function polyvCarouselPlugin(editor: any) {
  const onFrameReady = () => {
    afterDomTick(() => {
      const frame = editor.Canvas?.getFrameEl?.() as
        | HTMLIFrameElement
        | undefined;
      const doc = frame?.contentDocument;
      if (!doc) return;
      bindCarouselDomOnce(editor, doc);
      doc.querySelectorAll('[data-cp-carousel], .cp-carousel').forEach((el) => {
        const root = el as HTMLElement;
        stripLegacyRootToolbar(root);
        // 保留已有索引（选图/增减后 frame 重载时勿强制回到第 0 张）
        const comp = resolveCarouselComponent(editor, root);
        const fromComp = comp?.getAttributes?.()?.['data-cp-carousel-index'];
        const saved =
          Number.parseInt(
            String(
              fromComp ?? root.getAttribute('data-cp-carousel-index') ?? '0'
            ),
            10
          ) || 0;
        goToCarouselIndex(root, saved);
        if (comp) {
          comp.addAttributes?.({
            'data-cp-carousel-index': String(
              root.getAttribute('data-cp-carousel-index') || saved
            )
          });
        }
        updateNavListPlusMinusDisabled(root);
      });
    });
  };

  editor.on('load', onFrameReady);
  editor.on('canvas:frame:load', onFrameReady);

  // 轮播内图片 src 变更后（素材库选图）重新展示该 slide
  editor.on('component:update', (component: any) => {
    if (!component?.is?.('image')) return;
    afterDomTick(() => {
      const el =
        typeof component.getEl === 'function' ? component.getEl() : null;
      if (!el?.closest?.('[data-cp-carousel], .cp-carousel')) return;
      scheduleRevealCarouselSlideContainingImage(component);
    });
  });

  // 任意方式删掉 slide 后同步圆点（兜底）
  editor.on('component:remove', (component: any) => {
    afterDomTick(() => {
      if (
        !component ||
        !componentHasClassName(component, 'cp-carousel__slide')
      ) {
        return;
      }
      // 已被移除，从 parent 链找不到 carousel；扫描画布内所有轮播重同步
      const frame = editor.Canvas?.getFrameEl?.() as
        | HTMLIFrameElement
        | undefined;
      const doc = frame?.contentDocument;
      if (!doc) return;
      doc
        .querySelectorAll('[data-cp-carousel], .cp-carousel')
        .forEach((node) => {
          const rootEl = node as HTMLElement;
          const carouselComp = resolveCarouselComponent(editor, rootEl);
          if (!carouselComp) {
            // DOM 级同步圆点数量
            const slides = getSlides(rootEl);
            const dotsWrap = rootEl.querySelector('.cp-carousel__dots');
            if (!dotsWrap) return;
            const idx =
              Number.parseInt(
                rootEl.getAttribute('data-cp-carousel-index') || '0',
                10
              ) || 0;
            dotsWrap.innerHTML = slides
              .map(
                (_, i) =>
                  `<span class="cp-carousel__dot${
                    i === Math.min(idx, slides.length - 1) ? ' is-active' : ''
                  }"></span>`
              )
              .join('');
            goToCarouselIndex(
              rootEl,
              Math.min(idx, Math.max(0, slides.length - 1))
            );
            updateNavListPlusMinusDisabled(rootEl);
            return;
          }
          rebuildDotsInComponents(carouselComp, rootEl);
        });
    });
  });
}
