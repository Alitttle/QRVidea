/**
 * #23525 验收契约测试 —— 素材分享链接（预览页）下发：ViewUrlService.attachMaterialShareUrls
 *
 * 契约来源：docs/execution-plan.md §4.1（唯一真源）+ CONTEXT.md D2/D4（已确认决策）
 *   - shareUrl = `{origin}/material/{materialId}`，origin 由
 *     `resolveMaterialShareOriginByCcUserId(ccUserId)` 解析（自定义域名 enabled 用 alias，否则**观看应用**
 *     平台默认域 `config.watchDomain`）；
 *   - **平台默认域必须是 `config.watchDomain`（test-watch.cuplayer.com / watch.52player.net），不是
 *     `config.playerWatchDomain`（develop-3-my.polyv.net / go.plvideo.cn）**——后者是旧视频观看页
 *     `/front/video/view` 的域，不承载 `/material/:id`，拼错会 404（回归用例见「平台默认域」describe）；
 *   - **只对非 video 类型**下发；video 项 shareUrl 必须是空串（D1：视频走安全视频观看链接）；
 *   - 复制链接 = 预览页链接，**不带 `entry=qrcode`**（D4；entry 由二维码侧拼）；
 *   - 一次请求只解析一次 origin（对齐 attachViewUrls）；
 *   - 解析异常/空列表不得影响列表接口（降级为 shareUrl 空串，对齐 withViewUrls 口径）。
 *
 * 说明：本文件与 CodingAgent 并行写出——方法名（`buildMaterialShareUrl` /
 * `attachMaterialShareUrls`）即本轮约定的可测性接口，见计划 §4.1「实现建议」。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import config from '../config';
import development from '../config/development';
import local from '../config/local';
import preRelease from '../config/preRelease';
import production from '../config/production';
import { ViewUrlService } from './view-url.service';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { CustomDomainStatus } from '../custom-domain/enum/custom-domain-status.enum';
import { UnionUserManager } from '../resource-check/union-user-manager.service';

const CC_USER_ID = 'cc-user-1';
const UNION_ID = 'union-1';
const ALIAS = 'play.customer.com';
/** 素材预览页默认域 = config.watchDomain（保留协议，去尾斜杠） */
const WATCH_DOMAIN = String(config.watchDomain).replace(/\/+$/, '');
const DEFAULT_ORIGIN = WATCH_DOMAIN;

describe('ViewUrlService.attachMaterialShareUrls（#23525 素材预览页链接下发）', () => {
  let service: ViewUrlService;
  let customDomainRepository: { findOne: jest.Mock };
  let unionUserManager: { getUnionIdByVodUserId: jest.Mock };

  beforeEach(async () => {
    customDomainRepository = { findOne: jest.fn().mockResolvedValue(null) };
    unionUserManager = {
      getUnionIdByVodUserId: jest.fn().mockResolvedValue(UNION_ID),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewUrlService,
        {
          provide: getRepositoryToken(CustomDomain, 'polyv'),
          useValue: customDomainRepository,
        },
        { provide: UnionUserManager, useValue: unionUserManager },
      ],
    }).compile();

    service = module.get(ViewUrlService);
  });

  const attach = (ccUserId: string, list: unknown[]) =>
    (service as any).attachMaterialShareUrls(ccUserId, list) as Promise<
      Array<Record<string, unknown>>
    >;

  describe('平台默认域：必须是观看应用域 watchDomain（不是视频观看页域 playerWatchDomain）', () => {
    it('各环境都配了 watchDomain（漏配会拼出 /material/... 这种相对坏链接）', () => {
      for (const envConfig of [
        development,
        local,
        preRelease,
        production,
      ]) {
        expect(String((envConfig as { watchDomain: string }).watchDomain).trim())
          .toBeTruthy();
      }
    });

    it('未配自定义域名 → shareUrl 落在 watchDomain 上，且**不等于** playerWatchDomain 拼出的链接', async () => {
      const result = await attach(CC_USER_ID, [
        { materialId: 'mid-1', type: 'pdf' },
      ]);

      expect(result[0].shareUrl).toBe(`${DEFAULT_ORIGIN}/material/mid-1`);
      // 回归护栏：修复前用 playerWatchDomain，拼出的链接在观看应用上 404
      expect(result[0].shareUrl).not.toBe(
        `https://${config.playerWatchDomain}/material/mid-1`,
      );
      expect(String(result[0].shareUrl)).not.toContain(
        `//${config.playerWatchDomain}`,
      );
    });
  });

  describe('buildMaterialShareUrl：{origin}/material/{materialId}', () => {
    it('拼出预览页链接，且不带 entry=（复制链接/二维码同页，entry 由二维码侧加）', () => {
      const url = (service as any).buildMaterialShareUrl(
        'https://watch.example.com',
        'mid-1',
      );

      expect(url).toBe('https://watch.example.com/material/mid-1');
      expect(url).not.toContain('entry=');
      expect(url).not.toContain('?');
    });

    it('materialId 为空 → 空串（不拼出 /material/ 这种坏链接）', async () => {
      expect((service as any).buildMaterialShareUrl('https://x.com', '')).toBe(
        '',
      );
      expect(
        (service as any).buildMaterialShareUrl('https://x.com', '   '),
      ).toBe('');
    });
  });

  describe('attachMaterialShareUrls：只给非 video 项下发 shareUrl', () => {
    it('pdf/audio/image 都有 shareUrl；video 项为空串（D1）', async () => {
      const list = [
        { materialId: 'mid-pdf', type: 'pdf', title: 'a' },
        { materialId: 'mid-audio', type: 'audio', title: 'b' },
        { materialId: 'mid-image', type: 'image', title: 'c' },
        { materialId: 'mid-video', type: 'video', title: 'd' },
      ];

      const result = await attach(CC_USER_ID, list);

      expect(result).toEqual([
        { materialId: 'mid-pdf', type: 'pdf', title: 'a', shareUrl: `${DEFAULT_ORIGIN}/material/mid-pdf` },
        { materialId: 'mid-audio', type: 'audio', title: 'b', shareUrl: `${DEFAULT_ORIGIN}/material/mid-audio` },
        { materialId: 'mid-image', type: 'image', title: 'c', shareUrl: `${DEFAULT_ORIGIN}/material/mid-image` },
        { materialId: 'mid-video', type: 'video', title: 'd', shareUrl: '' },
      ]);
    });

    it('每一项 shareUrl 都不含 entry=（D4：复制链接与二维码指向同一页面）', async () => {
      const result = await attach(CC_USER_ID, [
        { materialId: 'mid-1', type: 'pdf' },
      ]);

      expect(String(result[0].shareUrl)).not.toContain('entry');
    });

    it('自定义域名 enabled + 有 aliasName → 用 alias origin，不用平台默认域', async () => {
      customDomainRepository.findOne.mockResolvedValue({ aliasName: ALIAS });

      const result = await attach(CC_USER_ID, [
        { materialId: 'mid-1', type: 'pdf' },
      ]);

      expect(result[0].shareUrl).toBe(`https://${ALIAS}/material/mid-1`);
      expect(customDomainRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: UNION_ID, status: CustomDomainStatus.ENABLED },
        }),
      );
    });

    it('解析不到 unionId → 直接用平台默认观看域，不查自定义域名', async () => {
      unionUserManager.getUnionIdByVodUserId.mockResolvedValue(null);

      const result = await attach(CC_USER_ID, [
        { materialId: 'mid-1', type: 'audio' },
      ]);

      expect(unionUserManager.getUnionIdByVodUserId).toHaveBeenCalledWith(
        CC_USER_ID,
      );
      expect(customDomainRepository.findOne).not.toHaveBeenCalled();
      expect(result[0].shareUrl).toBe(`${DEFAULT_ORIGIN}/material/mid-1`);
    });

    it('一次请求只解析一次 origin（N 个素材不等于 N 次自定义域名查询）', async () => {
      const list = Array.from({ length: 5 }, (_, i) => ({
        materialId: `mid-${i}`,
        type: 'pdf',
      }));

      await attach(CC_USER_ID, list);

      expect(unionUserManager.getUnionIdByVodUserId).toHaveBeenCalledTimes(1);
      expect(customDomainRepository.findOne).toHaveBeenCalledTimes(1);
    });

    it('空列表原样返回且不查库（不影响列表接口）', async () => {
      await expect(attach(CC_USER_ID, [])).resolves.toEqual([]);
      expect(customDomainRepository.findOne).not.toHaveBeenCalled();
      expect(unionUserManager.getUnionIdByVodUserId).not.toHaveBeenCalled();
    });

    it('origin 解析抛错 → 降级为空 shareUrl，不把异常抛给列表接口', async () => {
      // 对齐 withViewUrls：列表接口不能因为分享链接解析失败而 500
      jest
        .spyOn(service, 'resolveMaterialShareOriginByCcUserId')
        .mockRejectedValue(new Error('union lookup boom'));

      const result = await attach(CC_USER_ID, [
        { materialId: 'mid-1', type: 'pdf', title: 't' },
      ]);

      expect(result).toEqual([
        { materialId: 'mid-1', type: 'pdf', title: 't', shareUrl: '' },
      ]);
    });
  });
});
