import { CataEntityFactory } from './entity/cata.entity';

/** 根分类或无效 cataid 时的 catatree */
export function fallbackCatatree(cataid?: string | number | null): string {
  const id = Number(cataid) || 1;
  return id === 1 ? '1' : `1,${id}`;
}

/**
 * 按分类表解析视频应写入的 catatree。
 * 上传队列只带 cataid，video_pool 必须同步 catatree，目录计数 / 含子分类查询才准确。
 */
export async function resolveCatatreeForCataid(
  userid: string,
  cataid?: string | number | null,
): Promise<string> {
  const id = Number(cataid) || 1;
  if (id === 1) {
    return '1';
  }
  const cata = await CataEntityFactory.getRepository(userid).findOne({
    select: { catatree: true },
    where: { cataid: id },
  });
  return cata?.catatree || fallbackCatatree(id);
}
