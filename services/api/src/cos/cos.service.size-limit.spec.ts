/**
 * R-F2 验收契约测试 —— 素材大小上限的「单一真源」与凭证下发。
 *
 * 契约来源：docs/execution-plan.md 末尾「## 评审修复（R-F2，2026-10-08，Operator 圈定）」（唯一真源）。
 *
 * 锁住的契约：
 *   ① `MATERIAL_MAX_FILE_SIZE` 是唯一阈值来源：`resolveMaterialMaxFileSize(type)` 必须**实时**读它
 *      （改常量 → 返回值和所有下发路径同步变），不得出现第二份阈值常量；
 *   ② 替换凭证 `getMaterialReplaceUpload(...).maxFileSize` 与「上传凭证带 type」都来自同一真源；
 *   ③ `GET /cos/get-meterial-credential` 传可选 `type`（image/audio/pdf）时响应带 `maxFileSize`；
 *      不传 `type` 时响应形状与既有保持一致（向后兼容）。
 */
import { Test, TestingModule } from '@nestjs/testing';
import {
  CosService,
  MATERIAL_MAX_FILE_SIZE,
  resolveMaterialMaxFileSize,
  materialSizeLimitMessage,
} from './cos.service';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import config from '../config';

const USER = 'cc-user-1';
const STS = {
  accessKeyId: 'ak-1',
  accessKeySecret: 'sk-1',
  securityToken: 'tok-1',
  expiration: new Date(Date.now() + 3600_000).toISOString(),
};
const TARGET_KEY = `${USER}/uploadmaterial/20260101/material-1.pdf`;

describe('素材大小上限单一真源（R-F2）', () => {
  const originalMode = config.deployMode;
  let service: CosService;
  let mockRedis: { get: jest.Mock; set: jest.Mock };

  beforeEach(async () => {
    config.deployMode = 'cloud';
    mockRedis = {
      get: jest.fn().mockResolvedValue(JSON.stringify({ credentials: {
        tmpSecretId: STS.accessKeyId,
        tmpSecretKey: STS.accessKeySecret,
        sessionToken: STS.securityToken,
      }, expiredTime: Math.floor(Date.parse(STS.expiration) / 1000) })),
      set: jest.fn().mockResolvedValue('OK'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CosService,
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        { provide: StorageProviderFactory, useValue: { getProvider: jest.fn() } },
      ],
    }).compile();

    service = module.get(CosService);
  });

  afterEach(() => { config.deployMode = originalMode; jest.useRealTimers(); });

  // ------------------------------------------------------------------
  // ① 单一真源
  // ------------------------------------------------------------------
  describe('resolveMaterialMaxFileSize：唯一阈值来源是 MATERIAL_MAX_FILE_SIZE', () => {
    it.each(['image', 'audio', 'pdf', 'html'] as const)(
      '%s：返回值等于 MATERIAL_MAX_FILE_SIZE[type]',
      (type) => {
        expect(resolveMaterialMaxFileSize(type)).toBe(
          MATERIAL_MAX_FILE_SIZE[type],
        );
      },
    );

    it('改常量后返回值同步变（证明是实时读常量，不是第二份硬编码）', () => {
      const original = { ...MATERIAL_MAX_FILE_SIZE };
      try {
        (MATERIAL_MAX_FILE_SIZE as Record<string, number>).pdf = 123_456_789;
        expect(resolveMaterialMaxFileSize('pdf')).toBe(123_456_789);
      } finally {
        Object.assign(MATERIAL_MAX_FILE_SIZE, original);
      }
    });

    it('materialSizeLimitMessage(type) 返回非空的超限说明（同一真源派生）', () => {
      for (const type of ['image', 'audio', 'pdf'] as const) {
        const message = materialSizeLimitMessage(type);
        expect(typeof message).toBe('string');
        expect(message.length).toBeGreaterThan(0);
        expect(message).toContain('限制');
      }
    });
  });

  // ------------------------------------------------------------------
  // ② 替换凭证：maxFileSize 来自同一真源
  // ------------------------------------------------------------------
  describe('getMaterialReplaceUpload：maxFileSize 取自同一真源', () => {
    const getReplaceUpload = (type: 'image' | 'audio' | 'pdf') =>
      service.getMaterialReplaceUpload({
        userId: USER,
        materialId: 'material-1',
        targetKey: TARGET_KEY,
        type,
      });

    it.each(['image', 'audio', 'pdf'] as const)(
      '%s：凭证 maxFileSize 等于 resolveMaterialMaxFileSize(type)',
      async (type) => {
        const result = await getReplaceUpload(type);

        expect(result.success).toBe(true);
        expect((result.data as Record<string, unknown>).maxFileSize).toBe(
          resolveMaterialMaxFileSize(type),
        );
      },
    );

    it('改常量后替换凭证下发的上限同步变（无第二份镜像）', async () => {
      const original = { ...MATERIAL_MAX_FILE_SIZE };
      try {
        (MATERIAL_MAX_FILE_SIZE as Record<string, number>).audio = 999_001;
        const result = await getReplaceUpload('audio');
        expect((result.data as Record<string, unknown>).maxFileSize).toBe(
          999_001,
        );
      } finally {
        Object.assign(MATERIAL_MAX_FILE_SIZE, original);
      }
    });
  });

  // ------------------------------------------------------------------
  // ③ get-meterial-credential 的 type → maxFileSize（向后兼容）
  // ------------------------------------------------------------------
  describe('getMeterialCredential：可选 type 下发 maxFileSize', () => {
    it.each(['image', 'audio', 'pdf'] as const)(
      '传 type=%s → 响应带 maxFileSize（来自同一真源）',
      async (type) => {
        const result = await service.getMeterialCredential(USER, true, type);

        expect(result.success).toBe(true);
        const data = result.data as Record<string, unknown>;
        expect(data.maxFileSize).toBe(resolveMaterialMaxFileSize(type));
      },
    );

    it('不传 type → 响应不带 maxFileSize，既有字段形状不变（向后兼容）', async () => {
      jest.useFakeTimers({ now: new Date(2026, 0, 2, 12, 0, 0) });
      const result = await service.getMeterialCredential(USER, true);

      expect(result.success).toBe(true);
      const data = result.data as Record<string, unknown>;

      expect(data.maxFileSize).toBeUndefined();
      expect('maxFileSize' in data).toBe(false);

      // 既有响应字段一个都不能少（老前端不传 type 时行为不变）
      for (const key of [
        'dir',
        'bucket',
        'endpoint',
        'domain',
        'accessKeyId',
        'accessKeySecret',
        'securityToken',
      ]) {
        expect(data[key]).toBeDefined();
      }
      expect(String(data.dir)).toBe(`${USER}/uploadmaterial/20260102/`);
    });

    it('hasDate=N 的既有路径也保持兼容（不含日期目录、不带 maxFileSize）', async () => {
      const result = await service.getMeterialCredential(USER, false);

      expect(result.success).toBe(true);
      const data = result.data as Record<string, unknown>;
      expect(data.dir).toBe(`${USER}/uploadmaterial/`);
      expect('maxFileSize' in data).toBe(false);
    });
  });
});
