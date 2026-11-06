import {
  getColumnPlayerApiDomain,
  getColumnPlayerScriptUrl
} from './column-vod-player.ts';

export const videoStyle = {
  width: '100%',
  'max-width': '100%',
  height: 'auto',
  display: 'block',
  'box-sizing': 'border-box',
  'margin-bottom': '24px'
};

/** 聚合页视频统一铺满版式容器，画面按 16:9 展示，竖屏素材两侧留黑。 */
export function buildVideoInsertionStyle(
  _resolution?: string
): Record<string, string> {
  return videoStyle;
}

export function polyvVideoPlugin(editor: any) {
  const findAncestorPolyvColumn = (component: any): any | null => {
    let current = component;
    while (current) {
      if (typeof current.is === 'function' && current.is('polyv-column')) {
        return current;
      }
      if (typeof current.parent === 'function') {
        current = current.parent();
      } else {
        break;
      }
    }
    return null;
  };

  // 定义视频组件
  editor.DomComponents.addType('polyv-video', {
    // 从 HTML 加载时识别自定义视频组件（setComponents(html) 解析用）
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === 'polyv-video') return true;
      return (
        el.tagName === 'DIV' &&
        el.classList &&
        el.classList.contains('polyv-video-wrapper')
      );
    },
    view: {
      events: {
        dblclick: 'onDblclick'
      },
      onDblclick(this: any, e?: MouseEvent) {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        const component = this?.model || null;
        const columnAncestor = findAncestorPolyvColumn(
          typeof component?.parent === 'function' ? component.parent() : null
        );
        if (columnAncestor) {
          editor.runCommand('open-column-dialog', {
            component: columnAncestor
          });
          return;
        }
        editor.runCommand('open-material-dialog', {
          type: 'video',
          component
        });
      }
    },
    model: {
      defaults(this: any) {
        return {
          tagName: 'div',
          droppable: false,
          attributes: {
            class: 'polyv-video-wrapper',
            'data-gjs-type': 'polyv-video'
          },
          style: videoStyle,
          'script-props': ['playerScriptUrl', 'apiDomain'],
          playerScriptUrl: getColumnPlayerScriptUrl(),
          apiDomain: getColumnPlayerApiDomain(),
          script: function (props: {
            playerScriptUrl?: string;
            apiDomain?: string;
          }) {
            const el = this as any;
            let vid = el.getAttribute('data-vid');
            const resolution =
              el.getAttribute('data-resolution') || '1920x1080';
            const displayRatio =
              el.getAttribute('data-cp-display-ratio') || resolution;
            if (!vid) {
              return;
            }
            const playerScriptUrl = (props && props.playerScriptUrl) || '';
            const apiDomain = (props && props.apiDomain) || '';
            if (vid && !vid.includes('_')) {
              vid = `${vid}_${vid[0]}`;
            }
            const parent = document.createElement('div');
            parent.style.width = '100%';
            parent.style.height = '0';
            parent.style.position = 'relative';
            parent.style.backgroundColor = '#000';
            const columnParts = String(displayRatio).split(',')[0].split('x');
            const columnWidth = Number(columnParts[0]) || 1920;
            const columnHeight = Number(columnParts[1]) || 1080;
            parent.style.paddingTop = `${((columnHeight / columnWidth) * 100).toFixed(2)}%`;
            el.innerHTML = '';
            el.style.backgroundColor = '#000';
            el.appendChild(parent);
            const columnContainerId =
              'cp-col-pl-' + Math.random().toString(36).slice(2, 11);
            const columnPlayer = document.createElement('div');
            columnPlayer.id = columnContainerId;
            columnPlayer.style.cssText =
              'width:100%;height:100%;position:absolute;inset:0;background:#000;';
            parent.appendChild(columnPlayer);
            const fitVideoContain = () => {
              node
                .querySelectorAll<HTMLElement>('video, canvas')
                .forEach((media) => {
                  media.style.width = '100%';
                  media.style.height = '100%';
                  media.style.objectFit = 'contain';
                  media.style.backgroundColor = '#000';
                });
            };
            const mountColumn = (detail?: Record<string, unknown> | null) => {
              const w = window as Window & {
                VodPlayer?: new (...args: unknown[]) => unknown;
              };
              if (!w.VodPlayer) return;
              const node = document.getElementById(columnContainerId);
              if (!node) return;
              const options: Record<string, unknown> = {
                vid,
                width: '100%',
                height: '100%',
                apiDomain,
                disableDataReport: true,
                autoplay: false
              };
              if (detail) options.videoDetail = detail;
              new w.VodPlayer(node, options);
              fitVideoContain();
              const observer = new MutationObserver(fitVideoContain);
              observer.observe(node, { childList: true, subtree: true });
              window.setTimeout(() => observer.disconnect(), 3000);
            };
            const fetchColumnDetail = (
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
            const ensureColumnPlayer = (done: () => void) => {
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
              const playerScript = document.createElement('script');
              playerScript.src = playerScriptUrl;
              playerScript.async = true;
              playerScript.setAttribute('data-cp-vod-player', '1');
              playerScript.onload = () => done();
              document.head.appendChild(playerScript);
            };
            ensureColumnPlayer(() => {
              fetchColumnDetail((detail) => mountColumn(detail));
            });
          }
        };
      }
    }
    // 点击由画布 iframe 注入的 editorCanvasOnlyStyles 透传到包装器；
    // .cp-route-actions 工具条保持可点，播放器内层不抢点击
  });
}
