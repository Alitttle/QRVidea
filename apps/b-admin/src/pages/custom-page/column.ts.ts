/**
 * 专栏预设：data-gjs-type="polyv-column"，内含 polyv-video（.polyv-column-video）与
 * polyv-column-pre / polyv-column-next / polyv-column-video-desc / polyv-column-index / polyv-column-total。
 * 发布页由 script 根据 data-videos（JSON）与 data-current-index 驱动切换；编辑器内双击打开专栏选择。
 */

export const POLYV_COLUMN_ROOT_CLASS = 'polyv-column-root';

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
            'data-current-index': '0'
          },
          script: function () {
            const root = this as unknown as HTMLElement;
            if (!root || !root.querySelector) return;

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
            const descEl = root.querySelector('.polyv-column-video-desc');
            const preEl = root.querySelector('.polyv-column-pre');
            const nextEl = root.querySelector('.polyv-column-next');
            const indexEl = root.querySelector('.polyv-column-index');
            const totalEl = root.querySelector('.polyv-column-total');

            function loadPolyvPlayer(
              wrap: HTMLElement,
              vidRaw: string,
              resolution: string
            ) {
              let vid = vidRaw;
              if (vid && !vid.includes('_')) {
                vid = `${vid}_${vid[0]}`;
              }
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

              function loadPlayer() {
                const w = window as any;
                if (w.polyvVideoPlayer) {
                  w.polyvVideoPlayer({
                    wrap: '#' + containerId,
                    width: '100%',
                    height: '100%',
                    vid,
                    autoplay: false
                  });
                } else {
                  const script = document.createElement('script');
                  script.src =
                    'https://player.polyv.net/resp/vod-player-mobile/latest/player.js';
                  script.onload = loadPlayer;
                  document.head.appendChild(script);
                }
              }
              loadPlayer();
            }

            function render(at: number) {
              videos = parseVideos();
              if (!videos.length || at < 0 || at >= videos.length) {
                if (totalEl) totalEl.textContent = String(videos.length);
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
                loadPolyvPlayer(videoEl, v.vid, res);
              }
              if (descEl) {
                descEl.textContent = (v.desc || v.title || '').trim() || ' ';
              }
              if (indexEl) indexEl.textContent = String(idx + 1);
              if (totalEl) totalEl.textContent = String(videos.length);
              if (preEl) {
                (preEl as HTMLElement).style.opacity = idx <= 0 ? '0.45' : '1';
              }
              if (nextEl) {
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
