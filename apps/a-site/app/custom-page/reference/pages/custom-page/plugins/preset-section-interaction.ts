/**
 * 预设区块（.custom-page-preset-section）交互：
 * - 默认只能选中整块根节点，子节点不可选
 * - 双击预设区域进入「编辑子组件」模式
 * - 选中其它组件或空白区域时退出编辑模式
 */

import { nextTick } from 'vue';

const PRESET_SECTION_ROOT_CLASS = 'custom-page-preset-section';

export const componentHasPresetSectionClass = (comp: {
  getClasses?: () => string[];
  getAttributes?: () => Record<string, string>;
}): boolean => {
  if (comp.getClasses?.().includes(PRESET_SECTION_ROOT_CLASS)) {
    return true;
  }
  const cls = comp.getAttributes?.().class;
  return (
    typeof cls === 'string' &&
    cls.split(/\s+/).filter(Boolean).includes(PRESET_SECTION_ROOT_CLASS)
  );
};

/** 从当前节点向上找到最近的预设块根 */
export function findNearestPresetSectionBlock(
  start: any,
  root: any
): any | null {
  let current = start;
  while (current && current !== root) {
    if (componentHasPresetSectionClass(current)) {
      return current;
    }
    current = current.parent?.() ?? null;
  }
  return null;
}

function isUnderPresetRoot(
  component: any,
  presetRoot: any,
  wrapper: any
): boolean {
  if (!component || !presetRoot) return false;
  if (component === presetRoot) return true;
  return findNearestPresetSectionBlock(component, wrapper) === presetRoot;
}

/** 判断 DOM 元素是否在 preset section 根节点内部（不含根本身） */
function isDomChildOfPresetSection(el: HTMLElement): boolean {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    if (node.classList?.contains(PRESET_SECTION_ROOT_CLASS)) return true;
    if (node.tagName === 'BODY') return false;
    node = node.parentElement;
  }
  return false;
}

/** 递归锁定：子节点不可选、不可 hover */
export function lockPresetChildren(root: any): void {
  const walk = (comp: any) => {
    comp.components().forEach((child: any) => {
      child.set({ selectable: false, hoverable: false, draggable: false });
      child.addAttributes?.({ draggable: 'false' });
      const el = child.getEl?.();
      if (el) el.draggable = false;
      walk(child);
    });
  };
  walk(root);
}

/** 递归解锁子节点 */
export function unlockPresetChildren(root: any): void {
  const walk = (comp: any) => {
    comp.components().forEach((child: any) => {
      child.set({ selectable: true, hoverable: true, draggable: true });
      child.addAttributes?.({ draggable: 'false' });
      walk(child);
    });
  };
  walk(root);
}

/** 遍历画布上所有预设根，非编辑中的锁定子树 */
export function lockAllPresetSections(editor: any): void {
  const wrapper = editor.getWrapper?.();
  if (!wrapper) return;

  const walk = (comp: any) => {
    if (componentHasPresetSectionClass(comp)) {
      lockPresetChildren(comp);
    }
    comp.components().forEach((c: any) => walk(c));
  };
  walk(wrapper);
}

let presetEditRoot: any = null;
let selectionGuard = false;

function exitPresetEditMode(editor: any): void {
  if (!presetEditRoot) return;
  lockPresetChildren(presetEditRoot);
  presetEditRoot = null;
}

function enterPresetEditMode(editor: any, root: any): void {
  if (presetEditRoot && presetEditRoot !== root) {
    exitPresetEditMode(editor);
  }
  presetEditRoot = root;
  unlockPresetChildren(root);
}

/**
 * 在 iframe 内安装 MutationObserver，拦截 GrapesJS 对预设子节点
 * draggable 属性的意外修改。
 *
 * 背景：GrapesJS ComponentTextView.toggleEvents(false)（文本退出编辑
 * 时触发）会沿 DOM 祖先链向上把每个元素的 el.draggable 设为 true
 * （GrapesJS #2210 fix），且该操作在 async disableEditing() 末尾执行，
 * 时机无法通过 setTimeout / nextTick 可靠覆盖。
 *
 * 这里用 MutationObserver（微任务级回调）在属性被改动后立即修正，
 * 彻底消除时序竞争。
 */
function attachDraggableGuard(editor: any): void {
  const frame = editor.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frame?.contentDocument;
  if (!doc?.body || (doc as any).__presetDraggableGuardBound) return;
  (doc as any).__presetDraggableGuardBound = true;

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.attributeName !== 'draggable') continue;
      const el = m.target as HTMLElement;
      if (el.getAttribute('draggable') !== 'true') continue;

      // 正在编辑的预设块内部的子节点不干预
      if (presetEditRoot) {
        const rootEl = presetEditRoot.getEl?.() as HTMLElement | undefined;
        if (rootEl?.contains(el)) continue;
      }

      if (isDomChildOfPresetSection(el)) {
        el.draggable = false;
      }
    }
  });

  observer.observe(doc.body, {
    attributes: true,
    attributeFilter: ['draggable'],
    subtree: true
  });
}

function attachIframePointerRedirect(editor: any): void {
  const frame = editor.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frame?.contentDocument;
  if (!doc || (doc as any).__presetPointerRedirectBound) return;
  (doc as any).__presetPointerRedirectBound = true;

  doc.addEventListener(
    'mousedown',
    (e: MouseEvent) => {
      // 子编辑模式下不拦截，允许正常操作子组件
      if (presetEditRoot) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;
      // 跳转设置按钮属于编辑器外挂 DOM，不应被预设选择重定向拦截
      if (target.closest('.cp-route-link-entry')) return;
      const model = editor.Utils?.getComponentModel?.(target);
      if (!model) return;
      const wrapper = editor.getWrapper?.();
      if (!wrapper) return;

      const presetRoot = findNearestPresetSectionBlock(model, wrapper);
      if (!presetRoot || model === presetRoot) return;

      // 锁定态下点到子节点，强制聚焦父预设块，拖拽起点也归父块
      editor.select(presetRoot);
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );

  // 关键：屏蔽预设子节点（尤其是 image）的原生 dragstart，
  // 否则从图片上按下会触发浏览器拖图，父预设块无法开始拖拽。
  doc.addEventListener(
    'dragstart',
    (e: DragEvent) => {
      if (presetEditRoot) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.cp-route-link-entry')) return;
      const model = editor.Utils?.getComponentModel?.(target);
      if (!model) return;
      const wrapper = editor.getWrapper?.();
      if (!wrapper) return;
      const presetRoot = findNearestPresetSectionBlock(model, wrapper);
      if (!presetRoot || model === presetRoot) return;
      e.preventDefault();
      e.stopPropagation();
      editor.select(presetRoot);
    },
    true
  );
}

function attachIframeDblclick(editor: any): void {
  const frame = editor.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frame?.contentDocument;
  if (!doc || (doc as any).__presetDblclickBound) return;
  (doc as any).__presetDblclickBound = true;

  doc.addEventListener(
    'dblclick',
    (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const model = editor.Utils?.getComponentModel?.(target);
      if (!model) return;

      const wrapper = editor.getWrapper?.();
      if (!wrapper) return;

      const presetRoot = findNearestPresetSectionBlock(model, wrapper);
      if (!presetRoot) {
        if (presetEditRoot) exitPresetEditMode(editor);
        return;
      }

      if (!presetEditRoot) {
        enterPresetEditMode(editor, presetRoot);
        editor.select(model);
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if (presetEditRoot === presetRoot) return;

      exitPresetEditMode(editor);
      enterPresetEditMode(editor, presetRoot);
      editor.select(model);
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true
  );
}

/**
 * iframe 重建后（如 loadProjectData）需重新锁定预设子树并绑定双击。
 * 会退出「编辑子组件」状态。
 */
export function refreshPresetSectionAfterCanvasReload(editor: any): void {
  if (!editor) return;
  presetEditRoot = null;
  lockAllPresetSections(editor);
  attachIframePointerRedirect(editor);
  attachIframeDblclick(editor);
  attachDraggableGuard(editor);
}

/**
 * 在 GrapesJS 初始化后调用，注册预设区块交互。
 */
export function setupPresetSectionInteraction(editor: any): void {
  const onSelected = (component: any) => {
    if (selectionGuard) return;

    const wrapper = editor.getWrapper?.();
    if (!wrapper) return;

    // 选区离开当前编辑中的预设 -> 退出编辑模式
    if (presetEditRoot) {
      if (
        !component ||
        component === wrapper ||
        !isUnderPresetRoot(component, presetEditRoot, wrapper)
      ) {
        exitPresetEditMode(editor);
      }
    }

    // 锁定态：只能选中预设根，子组件选中时提升到根
    if (!presetEditRoot && component && component !== wrapper) {
      const presetRoot = findNearestPresetSectionBlock(component, wrapper);
      if (presetRoot && component !== presetRoot) {
        selectionGuard = true;
        editor.select(presetRoot);
        nextTick(() => {
          selectionGuard = false;
        });
      }
    }
  };

  editor.on('component:selected', onSelected);

  editor.on('component:add', (component: any) => {
    const wrapper = editor.getWrapper?.();
    if (!wrapper || !component) return;
    const presetRoot = findNearestPresetSectionBlock(component, wrapper);
    if (!presetRoot || component === presetRoot) return;
    if (presetEditRoot === presetRoot) return;
    component.set({ selectable: false, hoverable: false, draggable: false });
  });

  editor.on('load', () => {
    nextTick(() => refreshPresetSectionAfterCanvasReload(editor));
  });

  editor.on('canvas:frame:load', () => {
    nextTick(() => refreshPresetSectionAfterCanvasReload(editor));
  });

  nextTick(() => {
    attachIframePointerRedirect(editor);
    attachIframeDblclick(editor);
    attachDraggableGuard(editor);
  });
}

/** 插入预设 HTML 后调用，确保新块默认锁定子树 */
export function applyPresetLockAfterInsert(
  editor: any,
  insertedRoot: any
): void {
  if (!editor || !insertedRoot) return;
  if (presetEditRoot === insertedRoot) return;
  lockPresetChildren(insertedRoot);
}
