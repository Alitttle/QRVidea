/**
 * WS3 验收契约测试 —— 观看链接下发（ViewUrlService，T13 / D8 / **D14**）
 *
 * 对应 docs/execution-plan.md §3.3 验收点 1~3 + 主代理硬规则 ⑨：
 *   1. 无自定义域名 + prod 配置 → `https://go.plvideo.cn/front/video/view?vid=xxx_x`；
 *      有 enabled alias → `https://{alias}/front/video/view?vid=xxx_x`；
 *   2. vid 补首字符：`abc123` → `abc123_a`；`abc123_a` → 原样不变；
 *   3. viewUrl **不含** `entry=`。
 *
 * **D14（本轮新增）**：独立的 `GET /video/view-url` 路由已砍掉 —— 对外只有
 * `GET /video/get-video-list` 返回项里的 `viewUrl`（见 video.service.view-url.spec.ts），
 * `ViewUrlService` 作为**内部服务**保留。本文件末尾锁这条。
 *
 * 规则真源是 PC 管理后台 `cuplayer-admin/src/tools/common.ts:128-138` 的 getViewLink
 * （vid 规则见同文件 getVideoId:23-32），两端必须指向同一个 URL（D8）。
 */
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import config from '../config';
import { ViewUrlService } from './view-url.service';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { CustomDomainStatus } from '../custom-domain/enum/custom-domain-status.enum';

const CC_USER_ID = 'cc-user-1';
const ALIAS = 'play.customer.com';

describe('ViewUrlService（WS3：观看链接规则与 PC 完全一致）', () => {
  let service: ViewUrlService;
  let customDomainRepository: { findOne: jest.Mock };

  beforeEach(async () => {
    customDomainRepository = { findOne: jest.fn().mockResolvedValue(null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewUrlService,
        {
          provide: getRepositoryToken(CustomDomain, 'polyv'),
          useValue: customDomainRepository,
        },
      ],
    }).compile();

    service = module.get(ViewUrlService);
  });

  describe('验收点 2 / 硬规则 ⑨：vid 补首字符', () => {
    it('video_pool_id 不含下划线 → 补首字符（abc123 → abc123_a）', async () => {
      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123');

      expect(viewUrl).toContain('vid=abc123_a');
    });

    it('已含下划线 → 原样不重复补（abc123_a → abc123_a）', async () => {
      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123_a');

      expect(viewUrl).toContain('vid=abc123_a');
      expect(viewUrl).not.toContain('abc123_a_a');
    });

    it('传入完整 vid（v1234567890_a）也能得到同一个链接', async () => {
      const byPoolId = await service.getViewUrl(CC_USER_ID, 'v1234567890');
      const byVid = await service.getViewUrl(CC_USER_ID, 'v1234567890_v');

      expect(byPoolId).toBe(byVid);
      expect(byPoolId).toContain('vid=v1234567890_v');
    });

    it('空 vid → 返回空串（不拼出 /front/video/view?vid= 这种坏链接）', async () => {
      await expect(service.getViewUrl(CC_USER_ID, '')).resolves.toBe('');
      await expect(service.getViewUrl(CC_USER_ID, '   ')).resolves.toBe('');
    });
  });

  describe('验收点 1：域名 = 自定义域名 enabled ? alias : 平台默认观看域', () => {
    it('没有自定义域名 → 用 config.playerWatchDomain（对齐 PC 的 VITE_PLAYER_WATCH_DOMAIN）', async () => {
      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123');

      expect(viewUrl).toBe(
        `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a`,
      );
    });

    it('prod 配置（go.plvideo.cn）下 → https://go.plvideo.cn/front/video/view?vid=xxx_x', async () => {
      jest
        .spyOn(service, 'getDefaultWatchOrigin')
        .mockReturnValue('https://go.plvideo.cn');

      const viewUrl = await service.getViewUrl(CC_USER_ID, 'xxx');

      expect(viewUrl).toBe('https://go.plvideo.cn/front/video/view?vid=xxx_x');
    });

    it('自定义域名 enabled + 有 aliasName → 用 alias，不用平台默认域', async () => {
      customDomainRepository.findOne.mockResolvedValue({ aliasName: ALIAS });

      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123');

      expect(viewUrl).toBe(
        `https://${ALIAS}/front/video/view?vid=abc123_a`,
      );
      expect(customDomainRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: CC_USER_ID, status: CustomDomainStatus.ENABLED },
        }),
      );
    });

    it('自定义域名记录存在但 status 不是 enabled → 回落平台默认域（查询条件就带 enabled）', async () => {
      customDomainRepository.findOne.mockResolvedValue(null);

      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123');

      expect(viewUrl).toBe(
        `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a`,
      );
      expect(customDomainRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: CustomDomainStatus.ENABLED }),
        }),
      );
    });

    it('aliasName 为空白 → 回落平台默认域', async () => {
      customDomainRepository.findOne.mockResolvedValue({ aliasName: '   ' });

      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123');

      expect(viewUrl).toBe(
        `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a`,
      );
    });

    it('缺少账户ID时不查自定义域名，直接使用默认域', async () => {
      const viewUrl = await service.getViewUrl('', 'abc123');
      expect(customDomainRepository.findOne).not.toHaveBeenCalled();
      expect(viewUrl).toBe(
        `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a`,
      );
    });
  });

  describe('验收点 3：不带 entry= 参数', () => {
    it('viewUrl 不含 entry=（PC 二维码弹窗用的就是裸 getViewLink，两端必须同一个 URL）', async () => {
      customDomainRepository.findOne.mockResolvedValue({ aliasName: ALIAS });

      const viewUrl = await service.getViewUrl(CC_USER_ID, 'abc123');

      expect(viewUrl).not.toContain('entry=');
      expect(viewUrl).not.toContain('entry');
      expect(viewUrl.split('?')[1]).toBe('vid=abc123_a');
    });
  });

  describe('视频列表批量补 viewUrl（get-video-list 的暴露方式，D8/§3.1）', () => {
    it('域名查询失败时保留列表和默认观看地址', async () => {
      customDomainRepository.findOne.mockRejectedValue(new Error('lookup unavailable'));
      await expect(service.attachViewUrls(CC_USER_ID, [{ video_pool_id: 'abc123', title: 'Guía' }])).resolves.toEqual([
        { video_pool_id: 'abc123', title: 'Guía', viewUrl: `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a` },
      ]);
    });
    it('每一项都补上 viewUrl，且不改既有字段', async () => {
      const list = [
        { video_pool_id: 'abc123', title: '视频1' },
        { video_pool_id: 'def456_d', title: '视频2' },
      ];

      const result = await service.attachViewUrls(CC_USER_ID, list);

      expect(result).toEqual([
        {
          video_pool_id: 'abc123',
          title: '视频1',
          viewUrl: `https://${config.playerWatchDomain}/front/video/view?vid=abc123_a`,
        },
        {
          video_pool_id: 'def456_d',
          title: '视频2',
          viewUrl: `https://${config.playerWatchDomain}/front/video/view?vid=def456_d`,
        },
      ]);
    });

    it('一次请求只解析一次 origin（不把 N 个视频变成 N 次自定义域名查询）', async () => {
      const list = Array.from({ length: 5 }, (_, i) => ({
        video_pool_id: `vid${i}`,
      }));

      await service.attachViewUrls(CC_USER_ID, list);

      expect(customDomainRepository.findOne).toHaveBeenCalledTimes(1);
    });

    it('空列表原样返回，不查库', async () => {
      await expect(service.attachViewUrls(CC_USER_ID, [])).resolves.toEqual([]);
      expect(customDomainRepository.findOne).not.toHaveBeenCalled();
    });
  });

  describe('私有观看地址与后台分享入口一致', () => {
    const original = { deployMode: config.deployMode, watchDomain: config.watchDomain, playerWatchDomain: config.playerWatchDomain };
    afterEach(() => Object.assign(config, original));
    it.each(['http://127.0.0.1:30112/watch', 'https://videa.qrveo.com/watch'])('保留 %s 的协议、端口和子路径', async base => {
      config.deployMode = 'private';
      config.watchDomain = `${base}/`;
      config.playerWatchDomain = base.replace(/^https?:\/\//, '');
      expect(await service.getViewUrl(CC_USER_ID, 'abc123')).toBe(`${base}/front/video/view?vid=abc123_a`);
    });
    it('显式独立视频域不被其他观看域的HTTP配置覆盖', () => {
      config.deployMode = 'private';
      config.watchDomain = 'http://127.0.0.1:30112/watch';
      config.playerWatchDomain = 'video.customer.test';
      expect(service.getDefaultWatchOrigin()).toBe('https://video.customer.test');
    });
  });

  describe('D14：独立 `GET /video/view-url` 路由已删除（少一个对外端点 = 少一处要测/要审/要维护）', () => {
    const videoDir = __dirname;
    const srcDir = join(__dirname, '..');

    const allControllerFiles = (): string[] =>
      (readdirSync(srcDir, { recursive: true }) as string[])
        .map((relative) => String(relative))
        .filter((relative) => relative.endsWith('.controller.ts'))
        .map((relative) => join(srcDir, relative));

    it('view-url.controller.ts 与其对外 DTO 都不存在了', () => {
      expect(existsSync(join(videoDir, 'view-url.controller.ts'))).toBe(false);
      expect(existsSync(join(videoDir, 'dto', 'view-url.dto.ts'))).toBe(false);
    });

    it('VideoModule 不注册任何 ViewUrl 控制器，但 ViewUrlService 作为内部服务保留', () => {
      const moduleSource = readFileSync(join(videoDir, 'video.module.ts'), 'utf8');

      expect(moduleSource).not.toMatch(/ViewUrlController/);
      expect(moduleSource).toMatch(/ViewUrlService/);
    });

    it('全仓 controller 里没有任何路由把 view-url 暴露出去', () => {
      const controllers = allControllerFiles();

      expect(controllers.length).toBeGreaterThan(0);
      for (const file of controllers) {
        const source = readFileSync(file, 'utf8');
        expect({
          file,
          exposed: /@(?:Get|Post|Put|Delete|All|RequestMapping)\(\s*['"`][^'"`]*view-url/.test(
            source,
          ),
        }).toEqual({ file, exposed: false });
      }
    });

    it('小程序拿 viewUrl 的唯一出口是 get-video-list 的列表项', () => {
      const videoServiceSource = readFileSync(join(videoDir, 'video.service.ts'), 'utf8');

      expect(videoServiceSource).toMatch(/attachViewUrls\(/);
      expect(videoServiceSource).toMatch(/viewUrl/i);
    });
  });
});
