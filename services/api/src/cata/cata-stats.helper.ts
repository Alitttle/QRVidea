import { CataEntityFactory } from './entity/cata.entity';

/**
 * 彻底删除回收站视频时，仅递减分类 size（articles 在软删除时已减过）
 */
export async function decreaseCataStatsSizeByVideos(
  userid: string,
  videos: { catatree?: string; size?: string | number }[],
): Promise<void> {
  if (!videos.length) {
    return;
  }

  const cataStatsMap: Record<string, number> = {};
  for (const video of videos) {
    const catatree = video.catatree;
    const size = Number(video.size) || 0;
    if (!catatree) {
      continue;
    }
    const cataIds = catatree.split(',').filter(Boolean);
    for (const cataid of cataIds) {
      cataStatsMap[cataid] = (cataStatsMap[cataid] || 0) - size;
    }
  }

  const cataRepository = CataEntityFactory.getRepository(userid);
  for (const cataid of Object.keys(cataStatsMap)) {
    const sizeDelta = cataStatsMap[cataid];
    await cataRepository
      .createQueryBuilder()
      .update()
      .set({
        size: () => `size + (${sizeDelta})`,
      })
      .where('cataid = :cataid', { cataid: Number(cataid) })
      .execute();
  }
}
