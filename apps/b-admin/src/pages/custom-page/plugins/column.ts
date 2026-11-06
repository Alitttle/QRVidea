/**
 * 专栏预设：data-gjs-type="polyv-column"，内含 polyv-video（.polyv-column-video）与
 * polyv-column-pre / polyv-column-next / polyv-column-video-title / polyv-column-video-desc /
 * polyv-column-index / polyv-column-total。
 * 发布页由 script 根据 data-videos（JSON）与 data-current-index 驱动切换；编辑器内双击打开专栏选择。
 */

import {
  buildLoadColumnVodPlayerSource,
  getColumnPlayerApiDomain,
  getColumnPlayerScriptUrl
} from './column-vod-player.ts';

export const POLYV_COLUMN_ROOT_CLASS = 'polyv-column-root';

/**
 * 生成发布页内嵌的专栏分页运行时脚本。
 * 该脚本通过事件委托监听 .polyv-column-next / .polyv-column-pre 点击，
 * 在已加载视频用完时自动 fetch 下一页并追加到 data-videos。
 */
export const buildColumnPaginationRuntimeScript = () =>
  `<script>
(function () {
  var ROOT_CLASS = '${POLYV_COLUMN_ROOT_CLASS}';
  ${buildLoadColumnVodPlayerSource()}

  function findRoot(el) {
    while (el) {
      if (el.classList && el.classList.contains(ROOT_CLASS)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function parseVideos(root) {
    try { var v = JSON.parse(root.getAttribute('data-videos') || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }

  function renderAt(root, at) {
    var videos = parseVideos(root);
    var total = parseInt(root.getAttribute('data-total') || '0', 10) || videos.length;
    if (!videos.length || at < 0 || at >= videos.length) return;
    root.setAttribute('data-current-index', String(at));
    var v = videos[at];
    var res = v.resolution || '1920x1080';
    var videoEl = root.querySelector('.polyv-column-video');
    if (videoEl) {
      videoEl.setAttribute('data-vid', v.vid);
      videoEl.setAttribute('data-resolution', res);
      loadColumnVodPlayer(videoEl, v.vid, res);
    }
    var titleEl = root.querySelector('.polyv-column-video-title');
    if (titleEl) titleEl.textContent = (v.title || '').trim() || '暂无标题';
    var descEl = root.querySelector('.polyv-column-video-desc');
    if (descEl) descEl.textContent = (v.desc || '').trim() || '暂无简介';
    var indexEl = root.querySelector('.polyv-column-index');
    if (indexEl) indexEl.textContent = String(at + 1);
    root.querySelectorAll('.polyv-column-total').forEach(function (el) {
      el.textContent = String(total);
    });
    var preEl = root.querySelector('.polyv-column-pre');
    if (preEl) preEl.style.opacity = at <= 0 ? '0.45' : '1';
    var nextEl = root.querySelector('.polyv-column-next');
    if (nextEl) {
      var isLast = at >= total - 1;
      nextEl.style.opacity = isLast ? '0.45' : '1';
    }
  }

  function fetchPage(root, page, cb) {
    var apiHost = root.getAttribute('data-api-host') || '';
    var rid = root.getAttribute('data-column-id') || '';
    var pageSize = parseInt(root.getAttribute('data-page-size') || '10', 10) || 10;
    if (!apiHost || !rid) { cb(false); return; }
    var url = apiHost + '/video-column/' + rid + '/videos?page=' + page + '&pageSize=' + pageSize;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          var json = JSON.parse(xhr.responseText);
          var data = json.data || json;
          var list = data.list || [];
          var videos = parseVideos(root);
          for (var i = 0; i < list.length; i++) {
            var item = list[i];
            videos.push({ vid: item.videoPoolId, title: item.title, desc: (item.describ || '').trim(), resolution: '1920x1080' });
          }
          root.setAttribute('data-videos', JSON.stringify(videos));
          root.setAttribute('data-page', String(page));
          if (data.total != null) root.setAttribute('data-total', String(data.total));
          cb(true);
        } catch (e) { cb(false); }
      } else { cb(false); }
    };
    xhr.send();
  }

  // 用于防止并发请求的标记
  var fetchingMap = {};

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    // 处理"下一个"
    var nextNode = target.closest('.polyv-column-next');
    if (nextNode) {
      event.preventDefault();
      event.stopPropagation();
      var root = findRoot(nextNode);
      if (!root) return;
      var rootId = root.getAttribute('data-column-id') || '';
      if (fetchingMap[rootId]) return;
      var videos = parseVideos(root);
      var idx = parseInt(root.getAttribute('data-current-index') || '0', 10) || 0;
      var total = parseInt(root.getAttribute('data-total') || '0', 10) || videos.length;
      var nextIdx = idx + 1;
      if (nextIdx >= total) return;
      if (nextIdx < videos.length) {
        renderAt(root, nextIdx);
      } else {
        // 需要加载下一页
        var curPage = parseInt(root.getAttribute('data-page') || '1', 10) || 1;
        fetchingMap[rootId] = true;
        var nextEl = root.querySelector('.polyv-column-next');
        if (nextEl) { nextEl.style.opacity = '0.45'; nextEl.style.pointerEvents = 'none'; }
        fetchPage(root, curPage + 1, function (ok) {
          fetchingMap[rootId] = false;
          if (nextEl) { nextEl.style.pointerEvents = 'auto'; }
          if (ok) {
            var updatedVideos = parseVideos(root);
            if (nextIdx < updatedVideos.length) {
              renderAt(root, nextIdx);
            }
          }
        });
      }
      return;
    }

    // 处理"上一个"
    var preNode = target.closest('.polyv-column-pre');
    if (preNode) {
      event.preventDefault();
      event.stopPropagation();
      var root2 = findRoot(preNode);
      if (!root2) return;
      var idx2 = parseInt(root2.getAttribute('data-current-index') || '0', 10) || 0;
      if (idx2 > 0) renderAt(root2, idx2 - 1);
    }
  }, true);

  function bootColumns() {
    var roots = document.querySelectorAll('.' + ROOT_CLASS);
    for (var i = 0; i < roots.length; i++) {
      var root = roots[i];
      var videos = parseVideos(root);
      if (!videos.length) continue;
      var idx = parseInt(root.getAttribute('data-current-index') || '0', 10) || 0;
      if (idx < 0 || idx >= videos.length) idx = 0;
      renderAt(root, idx);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootColumns);
  } else {
    bootColumns();
  }
})();
</script>`;

export function polyvColumnPlugin(_editor: any) {
  _editor.DomComponents.addType('polyv-column', {
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === 'polyv-column') return true;
      return el.classList?.contains(POLYV_COLUMN_ROOT_CLASS) ?? false;
    },
    model: {
      defaults() {
        return {
          tagName: 'div',
          droppable: false,
          attributes: {
            class: POLYV_COLUMN_ROOT_CLASS,
            'data-gjs-type': 'polyv-column',
            'data-column-id': '',
            'data-videos': '[]',
            'data-current-index': '0',
            'data-total': '0',
            'data-page': '1',
            'data-page-size': '10',
            'data-api-host': ''
          },
          'script-props': ['playerScriptUrl', 'apiDomain'],
          playerScriptUrl: getColumnPlayerScriptUrl(),
          apiDomain: getColumnPlayerApiDomain(),
          script: function (props: {
            playerScriptUrl?: string;
            apiDomain?: string;
          }) {
            const root = this as unknown as HTMLElement;
            if (!root || !root.querySelector) return;
            const playerScriptUrl = (props && props.playerScriptUrl) || '';
            const apiDomain = (props && props.apiDomain) || '';

            function parseVideos(): {
              vid: string;
              title?: string;
              desc?: string;
              resolution?: string;
            }[] {
              const raw = root.getAttribute('data-videos') || '[]';
              try {
                const v = JSON.parse(raw);
                return Array.isArray(v) ? v : [];
              } catch {
                return [];
              }
            }

            let videos = parseVideos();
            let idx =
              parseInt(root.getAttribute('data-current-index') || '0', 10) || 0;

            const videoEl = root.querySelector(
              '.polyv-column-video'
            ) as HTMLElement | null;
            const titleEl = root.querySelector('.polyv-column-video-title');
            const descEl = root.querySelector('.polyv-column-video-desc');
            const preEl = root.querySelector('.polyv-column-pre');
            const nextEl = root.querySelector('.polyv-column-next');
            const indexEl = root.querySelector('.polyv-column-index');

            /** 与发布页一致：data-total 为 0 时用已加载条数；专栏绑定后会写入真实 total */
            function resolvedTotalForLabels(): number {
              const list = parseVideos();
              const fromAttr = parseInt(
                root.getAttribute('data-total') || '0',
                10
              );
              return fromAttr || list.length;
            }

            function setAllTotalLabels(n: number) {
              root.querySelectorAll('.polyv-column-total').forEach((el) => {
                el.textContent = String(n);
              });
            }

            function loadColumnVodPlayer(
              wrap: HTMLElement,
              vidRaw: string,
              resolution: string
            ) {
              let vid = vidRaw;
              if (vid && !vid.includes('_')) {
                vid = `${vid}_${vid[0]}`;
              }
              if (!wrap || !vid) return;
              const parent = document.createElement('div');
              parent.style.width = '100%';
              parent.style.height = '0';
              parent.style.position = 'relative';
              const parts = (resolution || '1920x1080')
                .split(',')[0]
                .split('x');
              const width = parts[0] || '1920';
              const height = parts[1] || '1080';
              parent.style.paddingTop = `${((Number(height) / Number(width)) * 100).toFixed(2)}%`;
              wrap.innerHTML = '';
              wrap.appendChild(parent);

              const containerId =
                'cp-col-pl-' + Math.random().toString(36).slice(2, 11);
              const playerContainer = document.createElement('div');
              playerContainer.style.cssText =
                'width:100%;height:100%;position:absolute;inset:0;';
              playerContainer.id = containerId;
              parent.appendChild(playerContainer);

              const mount = (detail?: Record<string, unknown> | null) => {
                const w = window as Window & {
                  VodPlayer?: new (...args: unknown[]) => unknown;
                };
                if (!w.VodPlayer) return;
                const el = document.getElementById(containerId);
                if (!el) return;
                const options: Record<string, unknown> = {
                  vid,
                  width: '100%',
                  height: '100%',
                  apiDomain,
                  disableDataReport: true,
                  autoplay: false
                };
                if (detail) options.videoDetail = detail;
                new w.VodPlayer(el, options);
              };
              const fetchDetail = (
                done: (detail: Record<string, unknown> | null) => void
              ) => {
                const base = String(apiDomain || '').replace(/\/$/, '');
                if (!base) {
                  done(null);
                  return;
                }
                const url = `${base}/vod/video-no-cache/${encodeURIComponent(vid)}.json`;
                const xhr = new XMLHttpRequest();
                xhr.open('GET', url, true);
                xhr.onreadystatechange = () => {
                  if (xhr.readyState !== 4) return;
                  if (xhr.status < 200 || xhr.status >= 300) {
                    done(null);
                    return;
                  }
                  try {
                    const json = JSON.parse(xhr.responseText);
                    done(
                      json && json.statusCode === 200 && json.data
                        ? json.data
                        : null
                    );
                  } catch {
                    done(null);
                  }
                };
                xhr.onerror = () => done(null);
                xhr.send();
              };
              const ensurePlayer = (done: () => void) => {
                const w = window as Window & { VodPlayer?: unknown };
                if (w.VodPlayer) {
                  done();
                  return;
                }
                const existing = document.querySelector(
                  'script[data-cp-vod-player="1"]'
                );
                if (existing) {
                  existing.addEventListener('load', () => done());
                  return;
                }
                const script = document.createElement('script');
                script.src = playerScriptUrl;
                script.async = true;
                script.setAttribute('data-cp-vod-player', '1');
                script.onload = () => done();
                document.head.appendChild(script);
              };
              ensurePlayer(() => {
                fetchDetail((detail) => mount(detail));
              });
            }

            function render(at: number) {
              videos = parseVideos();
              const totalForLabels = resolvedTotalForLabels();
              if (!videos.length || at < 0 || at >= videos.length) {
                setAllTotalLabels(totalForLabels);
                if (indexEl) indexEl.textContent = videos.length ? '1' : '0';
                return;
              }
              idx = at;
              root.setAttribute('data-current-index', String(idx));
              const v = videos[idx];
              const res = v.resolution || '1920x1080';
              if (videoEl) {
                videoEl.setAttribute('data-vid', v.vid);
                videoEl.setAttribute('data-resolution', res);
                loadColumnVodPlayer(videoEl, v.vid, res);
              }
              if (titleEl) {
                titleEl.textContent = (v.title || '').trim() || '暂无标题';
              }
              if (descEl) {
                descEl.textContent = (v.desc || '').trim() || '暂无简介';
              }
              if (indexEl) indexEl.textContent = String(idx + 1);
              setAllTotalLabels(totalForLabels);
              if (preEl) {
                (preEl as HTMLElement).style.opacity = idx <= 0 ? '0.45' : '1';
              }
              if (nextEl) {
                // 画布内不切分页，仅按已加载列表判断是否还能下一集
                (nextEl as HTMLElement).style.opacity =
                  idx >= videos.length - 1 ? '0.45' : '1';
              }
            }

            preEl?.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              videos = parseVideos();
              if (idx > 0) render(idx - 1);
            });
            nextEl?.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              videos = parseVideos();
              if (idx < videos.length - 1) render(idx + 1);
            });

            if (videos.length) {
              idx = Math.min(Math.max(0, idx), Math.max(0, videos.length - 1));
              render(idx);
            }
          }
        };
      }
    }
  });
}
