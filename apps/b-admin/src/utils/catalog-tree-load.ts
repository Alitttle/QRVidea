import { getSecureVideoCataListApi } from '@/apis/secure-category';
import { getUserVideoCategoryTreeApi } from '@/apis/user-video-category';
import { flattenCatalogTree, flattenVideoCataTree } from '@/utils/catalog-tree';

export function loadCatalogTreeFlat() {
  return flattenCatalogTree(async (parentId) =>
    getUserVideoCategoryTreeApi(parentId == null ? undefined : { parentId })
  );
}

export async function loadVideoCataTreeFlat() {
  const root = await getSecureVideoCataListApi();
  return flattenVideoCataTree(root);
}

/** 点播分类优先；内容分类名称作回显兜底（历史误选过内容分类 ID）。 */
export async function loadSubAccountCatalogLookup() {
  const [video, content] = await Promise.all([
    loadVideoCataTreeFlat().catch(() => ({
      nodes: [] as { id: number; name: string; level: number }[],
      names: {} as Record<number, string>
    })),
    loadCatalogTreeFlat().catch(() => ({
      nodes: [] as { id: number; name: string; level: number }[],
      names: {} as Record<number, string>
    }))
  ]);
  return {
    nodes: video.nodes.length ? video.nodes : content.nodes,
    names: { ...content.names, ...video.names }
  };
}
