/**
 * 图文页音频组件：用包装器承接选中 / 删除，避免原生 <audio controls> 抢点击。
 *
 * 历史页面是裸 <audio>，加载后会 wrap 成 polyv-audio。
 * 画布里对内部 audio 关闭 pointer-events（仅编辑器 CSS，不影响观看页）。
 */

export const audioStyle = {
  width: '90%',
  display: 'block',
  margin: '0 auto'
};

export const audioWrapperStyle = {
  width: '90%',
  display: 'block',
  margin: '0 auto 24px'
};

export const audioInnerDefaults = {
  tagName: 'audio',
  attributes: { controls: true },
  style: { width: '100%', display: 'block' },
  selectable: false,
  hoverable: false,
  draggable: false,
  layerable: false
};

const AUDIO_DELETE_CLASS = 'polyv-audio-delete';

const SVG_DELETE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';

/** 仅注入画布 iframe，禁止写进 richTextCanvasStyles / 发布 HTML。 */
export const canvasAudioSelectCss = `
.polyv-audio-wrapper {
  position: relative;
  box-sizing: border-box;
}
.polyv-audio-wrapper audio {
  pointer-events: none;
  width: 100%;
  display: block;
}
.polyv-audio-wrapper .${AUDIO_DELETE_CLASS} {
  pointer-events: auto;
  position: absolute;
  top: -10px;
  right: -10px;
  z-index: 6;
  display: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #ffd7d7;
  border-radius: 8px;
  background: #fff;
  color: #f04438;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  align-items: center;
  justify-content: center;
}
.polyv-audio-wrapper:hover .${AUDIO_DELETE_CLASS},
.polyv-audio-wrapper.gjs-selected .${AUDIO_DELETE_CLASS} {
  display: inline-flex;
}
.polyv-audio-wrapper .${AUDIO_DELETE_CLASS}:hover {
  border-color: #f04438;
  background: #fff5f5;
}
.polyv-audio-wrapper .${AUDIO_DELETE_CLASS} svg {
  width: 14px;
  height: 14px;
  stroke: currentColor;
  fill: none;
}
`;

export function createInnerAudioDef(src = '') {
  return {
    tagName: 'audio',
    void: false,
    selectable: false,
    hoverable: false,
    highlightable: false,
    droppable: false,
    draggable: false,
    copyable: false,
    removable: false,
    attributes: {
      controls: true,
      ...(src ? { src } : {})
    },
    style: {
      width: '100%',
      display: 'block'
    }
  };
}

function getClasses(comp: any): string[] {
  const raw = typeof comp?.getClasses === 'function' ? comp.getClasses() : [];
  return Array.isArray(raw) ? raw : [];
}

export function isPolyvAudioComponent(cmp: any): boolean {
  if (!cmp) return false;
  if (typeof cmp.is === 'function' && cmp.is('polyv-audio')) return true;
  const attrs =
    typeof cmp.getAttributes === 'function' ? cmp.getAttributes() : {};
  if (attrs?.['data-gjs-type'] === 'polyv-audio') return true;
  if (getClasses(cmp).includes('polyv-audio-wrapper')) return true;
  // getEl/getView 在 loadProjectData 期间可能尚未挂上 views，不能同步读 DOM
  try {
    const el =
      typeof cmp.getEl === 'function'
        ? (cmp.getEl() as HTMLElement | null)
        : null;
    if (el) {
      if (el.getAttribute('data-gjs-type') === 'polyv-audio') return true;
      if (el.classList?.contains('polyv-audio-wrapper')) return true;
    }
  } catch {
    /* view not mounted */
  }
  return false;
}

export function isBareAudioComponent(comp: any): boolean {
  if (!comp || typeof comp.get !== 'function') return false;
  if (isPolyvAudioComponent(comp)) return false;
  if (comp.get('tagName') !== 'audio') return false;
  const parent = typeof comp.parent === 'function' ? comp.parent() : null;
  if (isPolyvAudioComponent(parent)) return false;
  return true;
}

export function findInnerAudio(comp: any): any | null {
  if (!comp) return null;
  if (comp.get?.('tagName') === 'audio') return comp;
  const kids = typeof comp.components === 'function' ? comp.components() : null;
  const list = kids?.models || [];
  for (const child of list) {
    if (child?.get?.('tagName') === 'audio') return child;
  }
  return null;
}

export function setPolyvAudioSrc(comp: any, src: string): void {
  if (!comp || !src) return;
  if (isPolyvAudioComponent(comp)) {
    const inner = findInnerAudio(comp);
    if (inner) {
      inner.addAttributes?.({ src });
      const el = inner.getEl?.() as HTMLAudioElement | null;
      if (el) el.setAttribute('src', src);
      return;
    }
    comp.components?.().add?.(createInnerAudioDef(src));
    return;
  }
  if (comp.get?.('tagName') === 'audio') {
    comp.addAttributes?.({ src });
  }
}

function collectComponents(root: any): any[] {
  const out: any[] = [];
  const visit = (c: any) => {
    if (!c) return;
    out.push(c);
    const kids = typeof c.components === 'function' ? c.components() : null;
    const list = kids?.models || [];
    for (const child of list) visit(child);
  };
  visit(root);
  return out;
}

export function wrapBareAudioComponent(comp: any): any | null {
  if (!isBareAudioComponent(comp)) return null;
  const parent = typeof comp.parent === 'function' ? comp.parent() : null;
  if (!parent || typeof parent.components !== 'function') return null;
  const src = (comp.getAttributes?.() || {}).src || '';
  const collection = parent.components();
  const index =
    typeof collection.indexOf === 'function' ? collection.indexOf(comp) : 0;
  comp.remove();
  const added = collection.add(
    {
      type: 'polyv-audio',
      style: audioStyle,
      components: [createInnerAudioDef(src)]
    },
    { at: Math.max(0, index) }
  );
  return Array.isArray(added) ? added[0] : added;
}

export function wrapBareAudioInEditor(editor: any): void {
  const root = editor?.getWrapper?.();
  if (!root) return;
  collectComponents(root)
    .filter(isBareAudioComponent)
    .forEach(wrapBareAudioComponent);
}

function ensureDeleteButton(el: HTMLElement): HTMLButtonElement {
  let btn = el.querySelector(
    `.${AUDIO_DELETE_CLASS}`
  ) as HTMLButtonElement | null;
  if (!btn) {
    btn = el.ownerDocument.createElement('button');
    btn.type = 'button';
    btn.className = AUDIO_DELETE_CLASS;
    btn.setAttribute('aria-label', 'Delete');
    btn.innerHTML = SVG_DELETE;
    el.appendChild(btn);
  }
  return btn;
}

export function polyvAudioPlugin(editor: any) {
  editor.DomComponents.addType('polyv-audio', {
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === 'polyv-audio') return true;
      return (
        el.tagName === 'DIV' &&
        el.classList &&
        el.classList.contains('polyv-audio-wrapper')
      );
    },
    view: {
      events: {
        dblclick: 'onDblclick',
        [`click .${AUDIO_DELETE_CLASS}`]: 'onDeleteClick'
      },
      onDblclick(this: any, e?: MouseEvent) {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        editor.runCommand('open-material-dialog', {
          type: 'audio',
          component: this?.model || null
        });
      },
      onDeleteClick(this: any, e?: MouseEvent) {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        this?.model?.remove?.();
      },
      onRender(this: any) {
        const el = this?.el as HTMLElement | undefined;
        if (!el) return;
        ensureDeleteButton(el);
      }
    },
    model: {
      defaults(this: any) {
        return {
          tagName: 'div',
          droppable: false,
          attributes: {
            class: 'polyv-audio-wrapper',
            'data-gjs-type': 'polyv-audio'
          },
          style: audioStyle,
          components: [createInnerAudioDef()]
        };
      }
    }
  });

  editor.on('component:add', (component: any) => {
    if (!isBareAudioComponent(component)) return;
    setTimeout(() => wrapBareAudioComponent(component), 0);
  });

  editor.on('load', () => {
    wrapBareAudioInEditor(editor);
  });
}
