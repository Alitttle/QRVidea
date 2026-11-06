import type { VideoColumnVideoItem } from '@/apis/video-column';
import { resolveApiHost } from '@/utils/vod-private-runtime';

export function buildColumnVideosAttrJson(
  videos: VideoColumnVideoItem[]
): string {
  return JSON.stringify(
    videos.map((v) => ({
      vid: v.videoPoolId,
      title: v.title,
      desc: (v.describ || '').trim(),
      resolution: '1920x1080'
    }))
  );
}

function walkComponents(root: any, visit: (c: any) => void): void {
  if (!root) return;
  visit(root);
  const coll = root.components?.();
  if (!coll || typeof coll.forEach !== 'function') return;
  coll.forEach((child: any) => walkComponents(child, visit));
}

function findFirstPolyvVideo(root: any): any | null {
  let found: any = null;
  walkComponents(root, (c) => {
    if (found) return;
    if (typeof c.is === 'function' && c.is('polyv-video')) {
      found = c;
    }
  });
  return found;
}

function setTextByClass(rootEl: HTMLElement | null, cls: string, text: string) {
  if (!rootEl) return;
  rootEl.querySelectorAll('.' + cls).forEach((node) => {
    node.textContent = text;
  });
}

/**
 * 将专栏视频数据写入 GrapesJS 的 polyv-column 根组件（含子树文案与内嵌 polyv-video 首条视频）。
 */
export function applyColumnSelectionToPolyvColumn(
  columnComp: any,
  opts: {
    rid: string;
    columnName: string;
    videos: VideoColumnVideoItem[];
    total: number;
  }
): void {
  const json = buildColumnVideosAttrJson(opts.videos);
  const pageSize = 10;
  const page = 1;
  columnComp.addAttributes({
    'data-column-id': opts.rid,
    'data-videos': json,
    'data-current-index': '0',
    'data-total': String(opts.total),
    'data-page': String(page),
    'data-page-size': String(pageSize),
    'data-api-host': resolveApiHost()
  });
  // 同步外层预设容器上的专栏 rid，保障导出/回填时可直接读取。
  const sectionComp = columnComp.parent?.();
  if (sectionComp?.addAttributes) {
    sectionComp.addAttributes({
      'data-column-rid': opts.rid
    });
  }

  const first = opts.videos[0];
  const videoComp = findFirstPolyvVideo(columnComp);
  if (videoComp && first?.videoPoolId) {
    videoComp.addAttributes({
      'data-vid': first.videoPoolId,
      'data-resolution': '1920x1080'
    });
    videoComp.view?.render?.();
  }

  const rootEl = columnComp.getEl?.() as HTMLElement | null;
  const sectionEl = rootEl?.closest('[data-column-rid]');
  if (sectionEl) {
    sectionEl.setAttribute('data-column-rid', opts.rid);
  }
  const descText = (first?.describ || '').trim() || '暂无简介';
  const titleText = (first?.title || '').trim() || '暂无标题';
  setTextByClass(rootEl, 'polyv-column-video-title', titleText);
  setTextByClass(rootEl, 'polyv-column-video-desc', descText);
  setTextByClass(rootEl, 'polyv-column-index', opts.videos.length ? '1' : '0');
  const totalDisplay = String(opts.total || opts.videos.length);
  setTextByClass(rootEl, 'polyv-column-total', totalDisplay);
  setTextByClass(rootEl, 'polyv-column-name', opts.columnName || '');

  const preEl = rootEl?.querySelector(
    '.polyv-column-pre'
  ) as HTMLElement | null;
  const nextEl = rootEl?.querySelector(
    '.polyv-column-next'
  ) as HTMLElement | null;
  const loaded = opts.videos.length;
  if (preEl) preEl.style.opacity = '0.45';
  // 编辑器内仅能在已加载列表中切换；无第二条已加载视频时下一节视觉置灰（与内联 script 行为一致）
  if (nextEl) nextEl.style.opacity = loaded <= 1 ? '0.45' : '1';

  const titleEl = rootEl?.querySelector('.title-edit.title1');
  if (titleEl) {
    titleEl.textContent = first?.title || opts.columnName || '';
  }
}

export function findPolyvColumnInTree(root: any): any | null {
  let found: any = null;
  walkComponents(root, (c) => {
    if (found) return;
    if (typeof c.is === 'function' && c.is('polyv-column')) {
      found = c;
    }
  });
  return found;
}
