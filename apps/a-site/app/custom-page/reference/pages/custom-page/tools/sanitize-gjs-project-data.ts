/**
 * GrapesJS 把 HTML 注释存成 type:comment，画布渲染时会创建
 * document.createComment()，随后 cash-dom 对注释节点执行 classList.add，
 * 抛出 Cannot read properties of undefined (reading 'add')。
 * 进入编辑器 / 保存前去掉这些节点。
 */

export function isGjsProjectData(
  data: unknown
): data is Record<string, unknown> {
  return (
    !!data &&
    typeof data === 'object' &&
    Array.isArray((data as { pages?: unknown }).pages)
  );
}

function stripCommentNodes(node: unknown): unknown {
  if (node == null || typeof node !== 'object') return node;
  const item = node as Record<string, unknown>;
  if (item.type === 'comment') return null;

  if (Array.isArray(item.components)) {
    const next = item.components
      .map(stripCommentNodes)
      .filter((child) => child != null);
    return { ...item, components: next };
  }

  return item;
}

export function sanitizeGjsProjectData<T>(data: T): T {
  if (!isGjsProjectData(data)) return data;

  const pages = (data.pages as unknown[]).map((page) => {
    if (!page || typeof page !== 'object') return page;
    const pageObj = page as Record<string, unknown>;
    if (!Array.isArray(pageObj.frames)) return page;
    return {
      ...pageObj,
      frames: pageObj.frames.map((frame) => {
        if (!frame || typeof frame !== 'object') return frame;
        const frameObj = frame as Record<string, unknown>;
        return {
          ...frameObj,
          component: stripCommentNodes(frameObj.component)
        };
      })
    };
  });

  return { ...data, pages } as T;
}
