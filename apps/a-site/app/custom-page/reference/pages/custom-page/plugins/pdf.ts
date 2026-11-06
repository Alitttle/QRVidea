import { getMaterialCdnBaseUrl } from '@/tools/common';

const PDFJS_CDN_PATH = '/system/uploadmaterial/20260429';

export const pdfStyle = {
  width: '100%',
  height: 'auto',
  'margin-bottom': '24px'
};

export function polyvPdfPlugin(editor: any) {
  editor.DomComponents.addType('polyv-pdf', {
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === 'polyv-pdf') return true;
      return (
        el.tagName === 'DIV' &&
        el.classList &&
        el.classList.contains('polyv-pdf-wrapper')
      );
    },
    view: {
      events: {
        dblclick: 'onDblclick'
      },
      onDblclick() {
        editor.runCommand('open-material-dialog', { type: 'pdf' });
      }
    },
    model: {
      defaults(this: any) {
        return {
          tagName: 'div',
          droppable: false,
          attributes: {
            class: 'polyv-pdf-wrapper',
            'data-gjs-type': 'polyv-pdf',
            'data-pdf-items': '[]',
            'data-pdfjs-cdn': `${getMaterialCdnBaseUrl()}${PDFJS_CDN_PATH}`
          },
          style: pdfStyle,
          script: function () {
            const root = this as unknown as HTMLElement;

            function parseItems(el: HTMLElement) {
              let items: { url: string; title: string; size: string }[] = [];
              const raw = el.getAttribute('data-pdf-items');
              if (raw) {
                try {
                  const parsed = JSON.parse(raw);
                  if (Array.isArray(parsed)) {
                    items = parsed
                      .filter(function (it: any) {
                        return it && typeof it.url === 'string' && it.url;
                      })
                      .map(function (it: any) {
                        return {
                          url: it.url,
                          title:
                            typeof it.title === 'string' && it.title
                              ? it.title
                              : 'PDF',
                          size:
                            typeof it.size === 'string' && it.size
                              ? it.size
                              : ''
                        };
                      });
                  }
                } catch {
                  items = [];
                }
              }
              if (!items.length) {
                const legacy = el.getAttribute('data-pdf-url');
                if (legacy) {
                  items.push({
                    url: legacy,
                    title: 'PDF 文档',
                    size: ''
                  });
                }
              }
              return items;
            }

            const items = parseItems(root);
            if (!items.length) {
              root.innerHTML =
                '<div class="polyv-pdf-empty">请选择 PDF 文件</div>';
              return;
            }

            let styleTag = document.querySelector(
              'style[data-polyv-pdf-ui]'
            ) as HTMLStyleElement | null;
            if (!styleTag) {
              styleTag = document.createElement('style');
              styleTag.setAttribute('data-polyv-pdf-ui', '1');
              document.head.appendChild(styleTag);
            }
            styleTag.textContent = [
              '.polyv-pdf-wrapper{width:100%;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif;}',
              '.polyv-pdf-empty{text-align:center;padding:40px 20px;color:#999;border:1px dashed #ddd;border-radius:8px;}',
              '.polyv-pdf-cards{background:#fff;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.08);overflow:hidden;border:1px solid #f0f0f0;}',
              '.polyv-pdf-card{display:flex;align-items:stretch;width:100%;box-sizing:border-box;border-bottom:1px solid #f0f0f0;background:#fff;}',
              '.polyv-pdf-card:last-child{border-bottom:none;}',
              '.polyv-pdf-card__open{display:flex;align-items:stretch;flex:1;min-width:0;padding:14px 0 14px 16px;gap:14px;border:none;background:transparent;cursor:pointer;text-align:left;box-sizing:border-box;}',
              '.polyv-pdf-card__open:active{background:#fafafa;}',
              '.polyv-pdf-card__download{flex-shrink:0;align-self:stretch;display:flex;align-items:center;justify-content:center;padding:0 14px;min-width:48px;border:none;border-left:1px solid #f0f0f0;background:#fff;color:#e5252a;cursor:pointer;}',
              '.polyv-pdf-card__download svg{display:block;width:20px;height:20px;}',
              '.polyv-pdf-card__download:active{background:#fafafa;}',
              '.polyv-pdf-card__icon{flex-shrink:0;width:48px;height:48px;border-radius:6px;background:#e5252a;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;letter-spacing:.5px;}',
              '.polyv-pdf-card__body{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px;}',
              '.polyv-pdf-card__title{font-size:15px;line-height:1.35;color:#1a1a1a;word-break:break-all;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
              '.polyv-pdf-card__meta{font-size:13px;color:#8c8c8c;display:flex;align-items:center;gap:8px;}',
              '.polyv-pdf-preview{position:fixed;inset:0;z-index:2147483646;background:#111;display:flex;flex-direction:column;touch-action:none;overflow:hidden;}',
              '.polyv-pdf-preview__bar{flex-shrink:0;display:flex;align-items:center;gap:10px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));background:#1a1a1a;color:#fff;}',
              '.polyv-pdf-preview__close{border:none;background:transparent;color:#fff;font-size:24px;line-height:1;width:40px;height:40px;cursor:pointer;padding:0;border-radius:8px;}',
              '.polyv-pdf-preview__close:active{background:#333;}',
              '.polyv-pdf-preview__title{flex:1;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
              '.polyv-pdf-preview__pageinfo{font-size:13px;color:#cfcfcf;flex-shrink:0;}',
              '.polyv-pdf-preview__zoom-indicator{font-size:13px;color:#cfcfcf;flex-shrink:0;margin-left:6px;}',
              '.polyv-pdf-preview__stage{flex:1;position:relative;overflow-x:auto;overflow-y:auto;-webkit-overflow-scrolling:touch;display:block;padding:8px 8px calc(8px + env(safe-area-inset-bottom));box-sizing:border-box;}',
              '.polyv-pdf-preview__doc-loading{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#111;pointer-events:none;}',
              '.polyv-pdf-preview__spinner{width:44px;height:44px;border:3px solid rgba(255,255,255,.12);border-top-color:rgba(255,255,255,.85);border-radius:50%;animation:polyv-pdf-spin .85s linear infinite;}',
              '.polyv-pdf-preview__loading-text{font-size:14px;color:#aaa;}',
              '@keyframes polyv-pdf-spin{to{transform:rotate(360deg);}}',
              '@media (prefers-reduced-motion:reduce){.polyv-pdf-preview__spinner{animation:none;border-color:rgba(255,255,255,.35);border-top-color:#fff;}}',
              '.polyv-pdf-preview__canvas-wrap{display:flex;justify-content:flex-start;align-items:center;margin:0 auto;width:fit-content;min-height:100%;transform:translateX(0);opacity:1;transform-origin:center center;will-change:transform;}',
              '.polyv-pdf-preview__canvas-wrap--anim{transition:transform .32s cubic-bezier(.25,.8,.25,1),opacity .28s ease-out;}',
              '.polyv-pdf-preview__zoom-layer{display:block;transform:translate(0,0) scale(1);transform-origin:left top;}',
              '.polyv-pdf-preview__stage canvas{display:block;max-width:none;height:auto;touch-action:none;-webkit-touch-callout:none;}',
              '@media (max-width:768px){.polyv-pdf-preview__zoom-indicator{margin-left:4px;}}',
              '@media (prefers-reduced-motion:reduce){.polyv-pdf-preview__canvas-wrap--anim{transition:none!important;}}'
            ].join('');

            root.innerHTML = '';
            const listEl = document.createElement('div');
            listEl.className = 'polyv-pdf-cards';
            function sanitizeFilename(name: string) {
              const base = (name || 'document').replace(
                /[/\\?*:|"<>\\s]+/g,
                '_'
              );
              return /\.pdf$/i.test(base) ? base : base + '.pdf';
            }

            function downloadPdfFile(url: string, filename: string) {
              const safeName = sanitizeFilename(filename);
              fetch(url, { mode: 'cors' })
                .then(function (res) {
                  if (!res.ok) throw new Error('network');
                  return res.blob();
                })
                .then(function (blob) {
                  const blobUrl = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = blobUrl;
                  a.download = safeName;
                  a.rel = 'noopener';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(blobUrl);
                })
                .catch(function () {
                  const a = document.createElement('a');
                  a.href = url;
                  a.target = '_blank';
                  a.rel = 'noopener noreferrer';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                });
            }

            items.forEach(function (item) {
              const row = document.createElement('div');
              row.className = 'polyv-pdf-card';

              const openBtn = document.createElement('button');
              openBtn.type = 'button';
              openBtn.className = 'polyv-pdf-card__open';
              openBtn.setAttribute('data-pdf-open', item.url);
              openBtn.innerHTML =
                '<span class="polyv-pdf-card__icon">PDF</span>' +
                '<span class="polyv-pdf-card__body">' +
                '<span class="polyv-pdf-card__title"></span>' +
                '<span class="polyv-pdf-card__meta"></span>' +
                '</span>';
              const titleEl = openBtn.querySelector(
                '.polyv-pdf-card__title'
              ) as HTMLElement;
              const metaEl = openBtn.querySelector(
                '.polyv-pdf-card__meta'
              ) as HTMLElement;
              titleEl.textContent = item.title;
              metaEl.textContent = item.size || '-';

              const dlBtn = document.createElement('button');
              dlBtn.type = 'button';
              dlBtn.className = 'polyv-pdf-card__download';
              dlBtn.setAttribute('aria-label', '下载 PDF');
              dlBtn.setAttribute('data-pdf-download-url', item.url);
              dlBtn.setAttribute('data-pdf-download-name', item.title || 'PDF');
              dlBtn.innerHTML =
                '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

              row.appendChild(openBtn);
              row.appendChild(dlBtn);
              listEl.appendChild(row);
            });
            root.appendChild(listEl);

            // const PDFJS_VERSION = '3.11.174';
            const PDFJS_CDN =
              root.getAttribute('data-pdfjs-cdn') ||
              'https://static.kingswayvideo.com/system/uploadmaterial/20260429';

            function loadPdfJs(cb: () => void) {
              if ((window as any).pdfjsLib) {
                cb();
                return;
              }
              const s = document.createElement('script');
              s.src = PDFJS_CDN + '/pdf.min.js';
              s.onload = function () {
                (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc =
                  PDFJS_CDN + '/pdf.worker.min.js';
                cb();
              };
              s.onerror = function () {
                /* ignore — error shown when opening preview */
              };
              document.head.appendChild(s);
            }

            function openPreview(pdfUrl: string, title: string) {
              const existing = document.querySelector('.polyv-pdf-preview');
              if (existing) existing.remove();

              const overlay = document.createElement('div');
              overlay.className = 'polyv-pdf-preview';
              overlay.innerHTML =
                '<div class="polyv-pdf-preview__bar">' +
                '<button type="button" class="polyv-pdf-preview__close" aria-label="关闭">×</button>' +
                '<span class="polyv-pdf-preview__title"></span>' +
                '<span class="polyv-pdf-preview__pageinfo"></span>' +
                '<span class="polyv-pdf-preview__zoom-indicator">100%</span>' +
                '</div>' +
                '<div class="polyv-pdf-preview__stage">' +
                '<div class="polyv-pdf-preview__doc-loading" aria-busy="true" aria-label="文档加载中">' +
                '<div class="polyv-pdf-preview__spinner"></div>' +
                '<span class="polyv-pdf-preview__loading-text">文档加载中…</span>' +
                '</div>' +
                '<div class="polyv-pdf-preview__canvas-wrap">' +
                '<div class="polyv-pdf-preview__zoom-layer"><canvas></canvas></div></div></div>';

              const titleSpan = overlay.querySelector(
                '.polyv-pdf-preview__title'
              ) as HTMLElement;

              const closeBtn = overlay.querySelector(
                '.polyv-pdf-preview__close'
              ) as HTMLButtonElement;
              const zoomIndicator = overlay.querySelector(
                '.polyv-pdf-preview__zoom-indicator'
              ) as HTMLElement;
              const pageInfo = overlay.querySelector(
                '.polyv-pdf-preview__pageinfo'
              ) as HTMLElement;
              const stage = overlay.querySelector(
                '.polyv-pdf-preview__stage'
              ) as HTMLElement;
              const canvasWrap = overlay.querySelector(
                '.polyv-pdf-preview__canvas-wrap'
              ) as HTMLElement;
              const zoomLayer = overlay.querySelector(
                '.polyv-pdf-preview__zoom-layer'
              ) as HTMLElement;
              const canvasEl = overlay.querySelector(
                '.polyv-pdf-preview__zoom-layer canvas'
              ) as HTMLCanvasElement;
              const docLoadingEl = overlay.querySelector(
                '.polyv-pdf-preview__doc-loading'
              ) as HTMLElement | null;
              const reduceMotion =
                typeof window.matchMedia === 'function' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

              const prevOverflow = document.body.style.overflow;
              document.body.style.overflow = 'hidden';

              function cleanup() {
                document.body.style.overflow = prevOverflow;
                overlay.remove();
              }

              closeBtn.addEventListener('click', cleanup);

              function hideDocLoading() {
                if (docLoadingEl) {
                  docLoadingEl.style.display = 'none';
                  docLoadingEl.setAttribute('aria-busy', 'false');
                }
              }

              function runViewer() {
                const pdfjsLib = (window as any).pdfjsLib;
                if (!pdfjsLib) {
                  titleSpan.textContent = 'PDF.js 加载失败';
                  hideDocLoading();
                  return;
                }
                titleSpan.textContent = title || 'PDF';
                pdfjsLib
                  .getDocument({
                    url: pdfUrl,
                    cMapPacked: true,
                    disableRange: false,
                    disableStream: true,
                    disableAutoFetch: true,
                    rangeChunkSize: 512 * 1024
                  })
                  .promise.then(function (pdf: any) {
                    hideDocLoading();
                    const totalPages = pdf.numPages;
                    let currentPage = 1;
                    let rendering = false;
                    let hadPagePaint = false;

                    const MIN_ZOOM = 1;
                    const MAX_ZOOM = 5;
                    let zoom = 1;
                    let panX = 0;
                    let panY = 0;
                    let touchMode: string = 'none';
                    let pinchDist0 = 0;
                    let pinchZoom0 = 1;
                    let panStartX = 0;
                    let panStartY = 0;
                    let startPanX = 0;
                    let startPanY = 0;
                    let swipeStartX = 0;
                    let swipeStartY = 0;
                    let lastTapTs = 0;
                    let lastTapX = 0;
                    let lastTapY = 0;

                    function distTouches(a: Touch, b: Touch) {
                      const dx = a.clientX - b.clientX;
                      const dy = a.clientY - b.clientY;
                      return Math.sqrt(dx * dx + dy * dy);
                    }

                    function applyZoomPan() {
                      zoomLayer.style.transform =
                        'translate(' +
                        panX +
                        'px,' +
                        panY +
                        'px) scale(' +
                        zoom +
                        ')';
                    }

                    /**
                     * 未放大时：画布在预览区内垂直居中 + 水平居中（margin:auto）。
                     * 放大后：改为贴顶、贴左布局，否则 flex 居中产生的偏移会让 clampPan 仍以「左上角对齐」计算，
                     * 导致纵向或横向无法拖到头尾。
                     */
                    function syncPreviewLayoutForZoom() {
                      if (zoom <= MIN_ZOOM + 0.001) {
                        canvasWrap.style.alignItems = 'center';
                        canvasWrap.style.marginLeft = 'auto';
                        canvasWrap.style.marginRight = 'auto';
                      } else {
                        canvasWrap.style.alignItems = 'flex-start';
                        canvasWrap.style.marginLeft = '0';
                        canvasWrap.style.marginRight = 'auto';
                      }
                    }

                    function clampPan() {
                      if (zoom <= MIN_ZOOM + 0.001) {
                        panX = 0;
                        panY = 0;
                        return;
                      }
                      const cw = canvasEl.offsetWidth;
                      const ch = canvasEl.offsetHeight;
                      if (!cw || !ch) return;
                      const zw = cw * zoom;
                      const zh = ch * zoom;
                      const sw = stage.clientWidth;
                      const sh = stage.clientHeight;
                      const overflowX = Math.max(0, zw - sw);
                      const overflowY = Math.max(0, zh - sh);
                      panX = Math.max(-overflowX, Math.min(0, panX));
                      panY = Math.max(-overflowY, Math.min(0, panY));
                    }

                    function resetZoomPan() {
                      zoom = MIN_ZOOM;
                      panX = 0;
                      panY = 0;
                      syncPreviewLayoutForZoom();
                      applyZoomPan();
                      updateNav();
                    }

                    function slideOffsetPx() {
                      return Math.min(
                        40,
                        Math.max(20, stage.clientWidth * 0.08)
                      );
                    }

                    function updateNav() {
                      pageInfo.textContent = currentPage + ' / ' + totalPages;
                      zoomIndicator.textContent = Math.round(zoom * 100) + '%';
                    }

                    function setZoom(nextZoom: number) {
                      zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
                      syncPreviewLayoutForZoom();
                      clampPan();
                      applyZoomPan();
                      updateNav();
                    }

                    /** dir: 0 首屏无动效；-1 从左侧滑入；1 从右侧滑入 */
                    function showPage(num: number, dir: number) {
                      if (rendering) return;
                      rendering = true;
                      resetZoomPan();
                      const off = slideOffsetPx();
                      const useAnim =
                        !reduceMotion && dir !== 0 && hadPagePaint;
                      if (useAnim) {
                        canvasWrap.classList.remove(
                          'polyv-pdf-preview__canvas-wrap--anim'
                        );
                        canvasWrap.style.transition = 'none';
                        canvasWrap.style.transform =
                          dir === 1
                            ? 'translateX(' + off + 'px)'
                            : 'translateX(-' + off + 'px)';
                        canvasWrap.style.opacity = '0.35';
                        void canvasWrap.offsetWidth;
                      }
                      pdf.getPage(num).then(function (page: any) {
                        const ctx = canvasEl.getContext('2d', {
                          alpha: false
                        })!;
                        const maxW = Math.min(
                          stage.clientWidth - 16,
                          window.innerWidth - 16
                        );
                        const base = page.getViewport({ scale: 1 });
                        const scale = Math.max(0.2, maxW / base.width);
                        /** 逻辑尺寸（CSS 像素），用于布局与缩放 */
                        const viewportCss = page.getViewport({ scale: scale });
                        /**
                         * Retina / 高 DPR：按 devicePixelRatio 放大离屏分辨率，避免微信/iOS 上发糊
                         * 上限 3，减轻超大页内存压力
                         */
                        const dpr = Math.min(
                          typeof window.devicePixelRatio === 'number'
                            ? window.devicePixelRatio
                            : 1,
                          3
                        );
                        const viewportRender = page.getViewport({
                          scale: scale * dpr
                        });
                        canvasEl.width = Math.floor(viewportRender.width);
                        canvasEl.height = Math.floor(viewportRender.height);
                        canvasEl.style.width =
                          Math.floor(viewportCss.width) + 'px';
                        canvasEl.style.height =
                          Math.floor(viewportCss.height) + 'px';
                        page
                          .render({
                            canvasContext: ctx,
                            viewport: viewportRender
                          })
                          .promise.then(function () {
                            rendering = false;
                            updateNav();
                            if (useAnim) {
                              canvasWrap.classList.add(
                                'polyv-pdf-preview__canvas-wrap--anim'
                              );
                              canvasWrap.style.transition = '';
                              requestAnimationFrame(function () {
                                canvasWrap.style.transform = 'translateX(0)';
                                canvasWrap.style.opacity = '1';
                              });
                            } else {
                              canvasWrap.style.transform = 'translateX(0)';
                              canvasWrap.style.opacity = '1';
                            }
                            hadPagePaint = true;
                          });
                      });
                    }

                    stage.addEventListener(
                      'touchstart',
                      function (e: TouchEvent) {
                        if (e.touches.length === 2) {
                          touchMode = 'pinch';
                          pinchDist0 = distTouches(e.touches[0], e.touches[1]);
                          pinchZoom0 = zoom;
                          return;
                        }
                        if (e.touches.length === 1) {
                          const t = e.touches[0];
                          if (zoom > MIN_ZOOM + 0.01) {
                            touchMode = 'pan';
                            panStartX = t.clientX;
                            panStartY = t.clientY;
                            startPanX = panX;
                            startPanY = panY;
                          } else {
                            touchMode = 'swipe';
                            swipeStartX = t.clientX;
                            swipeStartY = t.clientY;
                          }
                        }
                      },
                      { passive: true }
                    );

                    stage.addEventListener(
                      'touchmove',
                      function (e: TouchEvent) {
                        if (e.touches.length === 2) {
                          const d = distTouches(e.touches[0], e.touches[1]);
                          if (pinchDist0 < 1) return;
                          e.preventDefault();
                          let nextZ = pinchZoom0 * (d / pinchDist0);
                          if (nextZ < MIN_ZOOM) nextZ = MIN_ZOOM;
                          if (nextZ > MAX_ZOOM) nextZ = MAX_ZOOM;
                          setZoom(nextZ);
                          return;
                        }
                        if (e.touches.length === 1 && touchMode === 'pan') {
                          e.preventDefault();
                          const t = e.touches[0];
                          panX = startPanX + (t.clientX - panStartX);
                          panY = startPanY + (t.clientY - panStartY);
                          clampPan();
                          applyZoomPan();
                        }
                      },
                      { passive: false }
                    );

                    stage.addEventListener(
                      'touchend',
                      function (e: TouchEvent) {
                        if (e.touches.length === 1 && touchMode === 'pinch') {
                          touchMode = zoom > MIN_ZOOM + 0.01 ? 'pan' : 'swipe';
                          const t = e.touches[0];
                          panStartX = t.clientX;
                          panStartY = t.clientY;
                          startPanX = panX;
                          startPanY = panY;
                          return;
                        }
                        if (e.touches.length > 0) return;

                        if (touchMode === 'pinch') {
                          touchMode = 'none';
                          return;
                        }
                        if (touchMode === 'pan') {
                          touchMode = 'none';
                          const t = e.changedTouches[0];
                          const moved =
                            Math.abs(t.clientX - panStartX) > 14 ||
                            Math.abs(t.clientY - panStartY) > 14;
                          if (zoom > MIN_ZOOM + 0.01 && !moved) {
                            const now = Date.now();
                            if (
                              now - lastTapTs < 320 &&
                              Math.hypot(
                                t.clientX - lastTapX,
                                t.clientY - lastTapY
                              ) < 48
                            ) {
                              resetZoomPan();
                              lastTapTs = 0;
                            } else {
                              lastTapTs = now;
                              lastTapX = t.clientX;
                              lastTapY = t.clientY;
                            }
                          }
                          return;
                        }
                        if (touchMode === 'swipe') {
                          const t = e.changedTouches[0];
                          const dx = t.clientX - swipeStartX;
                          const dy = t.clientY - swipeStartY;
                          touchMode = 'none';
                          if (Math.abs(dx) < 48) return;
                          if (Math.abs(dx) < Math.abs(dy) * 1.15) return;
                          if (dx < 0 && currentPage < totalPages) {
                            currentPage++;
                            showPage(currentPage, 1);
                          } else if (dx > 0 && currentPage > 1) {
                            currentPage--;
                            showPage(currentPage, -1);
                          }
                        }
                      },
                      { passive: true }
                    );

                    stage.addEventListener('dblclick', function () {
                      if (zoom > MIN_ZOOM + 0.01) {
                        resetZoomPan();
                      }
                    });

                    showPage(1, 0);
                  })
                  .catch(function () {
                    hideDocLoading();
                    titleSpan.textContent = 'PDF 加载失败';
                    if (stage) {
                      const err = document.createElement('div');
                      err.className = 'polyv-pdf-preview__loading-text';
                      err.style.cssText =
                        'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:#f5222d;font-size:14px;';
                      err.textContent = '文档无法打开，请稍后重试';
                      stage.appendChild(err);
                    }
                  });
              }

              document.body.appendChild(overlay);

              if ((window as any).pdfjsLib) {
                runViewer();
              } else {
                titleSpan.textContent = '加载中…';
                loadPdfJs(runViewer);
              }
            }

            listEl.addEventListener('click', function (ev: MouseEvent) {
              const t = ev.target as HTMLElement | null;
              if (!t) return;
              const dl = t.closest(
                '.polyv-pdf-card__download'
              ) as HTMLButtonElement | null;
              if (dl) {
                ev.preventDefault();
                ev.stopPropagation();
                const url = dl.getAttribute('data-pdf-download-url');
                const name = dl.getAttribute('data-pdf-download-name') || '';
                if (url) downloadPdfFile(url, name);
                return;
              }
              const openBtn = t.closest(
                '.polyv-pdf-card__open'
              ) as HTMLButtonElement | null;
              if (!openBtn) return;
              const url = openBtn.getAttribute('data-pdf-open');
              if (!url) return;
              const titleEl = openBtn.querySelector('.polyv-pdf-card__title');
              const docTitle = titleEl ? titleEl.textContent || '' : '';
              openPreview(url, docTitle || '');
            });
          }
        };
      }
    }
  });
}
