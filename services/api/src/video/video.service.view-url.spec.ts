/**
 * WS3 验收契约测试 —— `GET /video/get-video-list` 的返回项带 `viewUrl`（D8 / §3.1 优先暴露方式）
 *
 * 对应 docs/execution-plan.md §3.1「暴露方式（二选一，优先前者）：在 GET /video/get-video-list
 * 返回项里加 viewUrl 字段」+ §3.3 验收点 1~3。
 *
 * 说明：VideoService 的构造依赖有 30+ 个（见 video.service.spec.ts 的 provider 清单），
 * 本文件只关心「列表项是否带 viewUrl」这一件事，所以用 `Object.create(VideoService.prototype)`
 * 只装配这条路径真正用到的字段，避免因新增/调整依赖而假红。
 */
import { VideoService } from './video.service';
import { VideoPoolEntityFactory } from './entity/video_pool.entity';
import { ViewUrlService } from './view-url.service';
import { GetVideoListDto } from './dto/video.dto';
import config from '../config';

jest.mock('./entity/video_pool.entity', () => {
  const originalModule = jest.requireActual('./entity/video_pool.entity');
  return {
    ...originalModule,
    VideoPoolEntityFactory: {
      getRepository: jest.fn(),
    },
  };
});

const buildQueryMock = (rows: unknown[], total = rows.length) => {
  const qb: any = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([rows, total]),
  };
  return { createQueryBuilder: jest.fn().mockReturnValue(qb), qb };
};

const buildService = (viewUrlService: unknown) => {
  const service = Object.create(VideoService.prototype) as VideoService;
  (service as any).viewUrlService = viewUrlService;
  (service as any).ccUserChildrenRepository = { findOne: jest.fn().mockResolvedValue(null) };
  return service;
};

describe('VideoService.getVideoList 下发 viewUrl（WS3）', () => {
  const query = { page: 1, size: 10 } as GetVideoListDto;

  it('列表每一项都带服务端拼好的 viewUrl（小程序不自己拼域名，T13）', async () => {
    const repoMock = buildQueryMock([
      { video_pool_id: 'abc123', title: '视频1', ext: null },
      { video_pool_id: 'def456_d', title: '视频2', ext: null },
    ]);
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(repoMock);

    const attachViewUrls = jest.fn(async (_ccUserId: string, list: any[]) =>
      list.map((item) => ({
        ...item,
        viewUrl: `https://${config.playerWatchDomain}/front/video/view?vid=${item.video_pool_id}${
          item.video_pool_id.includes('_') ? '' : `_${item.video_pool_id.charAt(0)}`
        }`,
      })),
    );
    const service = buildService({ attachViewUrls } as unknown as ViewUrlService);

    const result = await service.getVideoList('cc-user-1', query);

    expect(result.success).toBe(true);
    const list = (result.data as any).list as any[];
    expect(list).toHaveLength(2);
    expect(list[0].viewUrl).toBe(
      `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a`,
    );
    expect(list[1].viewUrl).toBe(
      `https://${config.playerWatchDomain}/front/video/view?vid=def456_d`,
    );
    // 既有字段不受影响
    expect(list[0].title).toBe('视频1');
    expect(list[0].video_pool_id).toBe('abc123');
    expect((result.data as any).total).toBe(2);
  });

  it('viewUrl 不含 entry= 参数（硬规则 ⑨）', async () => {
    const repoMock = buildQueryMock([{ video_pool_id: 'abc123', ext: null }]);
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(repoMock);

    const attachViewUrls = jest.fn(async (_ccUserId: string, list: any[]) =>
      list.map((item) => ({
        ...item,
        viewUrl: `https://go.plvideo.cn/front/video/view?vid=${item.video_pool_id}_a`,
      })),
    );
    const service = buildService({ attachViewUrls } as unknown as ViewUrlService);

    const result = await service.getVideoList('cc-user-1', query);
    const list = (result.data as any).list as any[];

    expect(list[0].viewUrl).not.toContain('entry=');
    expect(list[0].viewUrl).toBe('https://go.plvideo.cn/front/video/view?vid=abc123_a');
  });

  it('一次列表请求只解析一次观看域名（按列表批量补，不逐条查自定义域名）', async () => {
    const repoMock = buildQueryMock(
      Array.from({ length: 5 }, (_, i) => ({ video_pool_id: `vid${i}`, ext: null })),
    );
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(repoMock);

    const attachViewUrls = jest.fn(async (_ccUserId: string, list: any[]) => list);
    const service = buildService({ attachViewUrls } as unknown as ViewUrlService);

    await service.getVideoList('cc-user-1', query);

    expect(attachViewUrls).toHaveBeenCalledTimes(1);
    expect(attachViewUrls.mock.calls[0][1]).toHaveLength(5);
  });

  it('viewUrl 解析失败时列表照常返回（不能因为观看域名把列表接口搞挂）', async () => {
    const repoMock = buildQueryMock([{ video_pool_id: 'abc123', ext: null }]);
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(repoMock);

    const service = buildService({
      attachViewUrls: jest.fn().mockRejectedValue(new Error('custom domain db down')),
    } as unknown as ViewUrlService);

    const result = await service.getVideoList('cc-user-1', query);

    expect(result.success).toBe(true);
    expect((result.data as any).list).toHaveLength(1);
    expect((result.data as any).list[0].video_pool_id).toBe('abc123');
  });

  it('未注入 ViewUrlService（老单测/降级场景）时列表照常返回，只是没有 viewUrl', async () => {
    const repoMock = buildQueryMock([{ video_pool_id: 'abc123', ext: null }]);
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(repoMock);

    const service = buildService(undefined);

    const result = await service.getVideoList('cc-user-1', query);

    expect(result.success).toBe(true);
    expect((result.data as any).list[0].viewUrl).toBeUndefined();
  });
});
