/**
 * WS6 验收契约测试 —— `CosService.getMaterialPostPolicy`（D22–D24 / §12.1 / §12.7 点 1–3）
 *
 * 对应 docs/execution-plan.md §12.7：
 *   1. type=image → maxFileSize === 52428800（50MB）；返回 host/dir/policy/signature/securityToken；
 *      type=video 或非法 type → DTO 拦截（见 get-material-post-policy-query.dto.spec.ts）；
 *   2. dir 以 `{ccUserId}/uploadmaterial/` 开头；host 指向 cuplayer-material 桶；
 *   3. 既有 get-post-policy（视频桶）行为不回归。
 *
 * 实现约定（与计划 §12.1 对齐；与 CodingAgent 并行写出，落地后应保持绿）：
 *   - STS 复用 MATERIAL_STS_CREDENTIAL（与 getMeterialCredential 同源）；
 *   - dir = getMaterialDir(ccUserId) → `{ccUserId}/uploadmaterial/YYYYMMDD/`；
 *   - host = `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com`；
 *   - 上限：image 50MB / audio 200MB / pdf 100MB（硬编码，对齐 PC / D24）。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { createHmac } from 'crypto';
import { CosService } from './cos.service';
import * as TencentSts from '../common/tencent-cos-credential';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import {
  MATERIAL_STS_CREDENTIAL,
  STS_CREDENTIAL,
} from '../common/redisStaticVal';

jest.mock('../common/tencent-cos-credential', () => ({ getTencentCosStsCredential: jest.fn() }));

jest.mock('../config/runtime-settings', () => ({
  getAliyunSetting: jest.fn().mockReturnValue({
    accessKeyId: 'config-ak',
    accessKeySecret: 'config-sk',
    roleArn: 'acs:ram::123:role/cuplayer',
    bucket: 'polyvupload',
    endpoint: 'oss-cn-shenzhen.aliyuncs.com',
    definedDomain: 'polyvupload.oss-cn-shenzhen.aliyuncs.com',
  }),
  getUploadSetting: jest.fn(),
  getAppletUploadMaxFileSize: jest.fn(),
  getPrimaryMysqlDatabase: jest.fn().mockReturnValue('polyv'),
  getLiveMysqlDatabase: jest.fn().mockReturnValue('livedb'),
  getCuplayerMysqlDatabase: jest.fn().mockReturnValue('cuplayer'),
}));

const apolloMock = jest.requireMock('../config/runtime-settings') as {
  getUploadSetting: jest.Mock;
};

const STS_AK = 'sts-material-access-key-id';
const STS_SK = 'sts-material-access-key-secret-must-not-leak';
const STS_TOKEN = 'sts-material-security-token';

const MATERIAL_HOST =
  'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com';
const CC_USER_ID = 'cc-user-xyz';

/** D24 / §12.1 类型上限（byte） */
const MAX_BY_TYPE: Record<string, number> = {
  image: 50 * 1024 * 1024, // 52428800
  audio: 200 * 1024 * 1024, // 209715200
  pdf: 100 * 1024 * 1024, // 104857600
};

const buildStsCredential = (expiration: string) => ({
  credentials: {
    tmpSecretId: STS_AK,
    tmpSecretKey: STS_SK,
    sessionToken: STS_TOKEN,
  },
  startTime: Math.floor(Date.now() / 1000),
  expiredTime: Math.floor(new Date(expiration).getTime() / 1000),
});

const decodePolicy = (policy: string) =>
  JSON.parse(Buffer.from(policy, 'base64').toString('utf8')) as {
    expiration: string;
    conditions: unknown[][];
  };

const findCondition = (conditions: unknown[][], head: string) =>
  conditions.find((c) => Array.isArray(c) && c[0] === head);

describe('CosService.getMaterialPostPolicy（WS6：素材桶 PostObject 签名）', () => {
  let service: CosService;
  let redisMock: { get: jest.Mock; set: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
    apolloMock.getUploadSetting.mockReturnValue(undefined);
    redisMock = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CosService,
        { provide: 'default_IORedisModuleConnectionToken', useValue: redisMock },
        { provide: StorageProviderFactory, useValue: { getProvider: jest.fn() } },
      ],
    }).compile();

    service = module.get(CosService);

    jest.spyOn(TencentSts, 'getTencentCosStsCredential').mockResolvedValue(
      buildStsCredential(
        new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      ) as any,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('验收点 1：返回字段 + 按 type 上限 + 非法 type 拒绝', () => {
    it('type=image → maxFileSize === 52428800，且含 host/dir/policy/signature/securityToken', async () => {
      expect(typeof (service as any).getMaterialPostPolicy).toBe('function');

      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'image',
      );

      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.host).toBe(MATERIAL_HOST);
      expect(typeof data.dir).toBe('string');
      expect(typeof data.policy).toBe('string');
      expect(typeof data.signature).toBe('string');
      expect(data.accessKeyId).toBe(STS_AK);
      expect(data.securityToken).toBe(STS_TOKEN);
      expect(typeof data.expiration).toBe('string');
      expect(data.maxFileSize).toBe(52428800);
      expect(data.maxFileSize).toBe(MAX_BY_TYPE.image);
    });

    it.each([
      ['image', MAX_BY_TYPE.image],
      ['audio', MAX_BY_TYPE.audio],
      ['pdf', MAX_BY_TYPE.pdf],
    ] as const)(
      'type=%s → content-length-range 上限 = %s',
      async (type, maxBytes) => {
        const result = await (service as any).getMaterialPostPolicy(
          CC_USER_ID,
          type,
        );
        const data = result.data as any;

        expect(result.success).toBe(true);
        expect(data.maxFileSize).toBe(maxBytes);
        expect(
          findCondition(decodePolicy(data.policy).conditions, 'content-length-range'),
        ).toEqual(['content-length-range', 0, maxBytes]);
      },
    );

    it('signature = base64(HMAC-SHA1(policy, STS accessKeySecret))', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'pdf',
      );
      const data = result.data as any;
      const expected = createHmac('sha1', STS_SK)
        .update(data.policy)
        .digest('base64');

      expect(data.signature).toBe(expected);
    });

    it('STS accessKeySecret 不出现在响应体任何字段', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'audio',
      );

      expect(JSON.stringify(result)).not.toContain(STS_SK);
      expect((result.data as any).accessKeySecret).toBeUndefined();
    });

    it('复用 Redis MATERIAL_STS_CREDENTIAL，不重复 AssumeRole', async () => {
      redisMock.get.mockResolvedValue(
        JSON.stringify(
          buildStsCredential(
            new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          ),
        ),
      );
      const getCredentialSpy = jest.spyOn(TencentSts, 'getTencentCosStsCredential');

      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'image',
      );

      expect(redisMock.get).toHaveBeenCalledWith(MATERIAL_STS_CREDENTIAL);
      expect(getCredentialSpy).not.toHaveBeenCalled();
      expect((result.data as any).accessKeyId).toBe(STS_AK);
    });

    it('拿不到 STS 凭证时返回失败，不签发 policy', async () => {
      jest.spyOn(TencentSts, 'getTencentCosStsCredential').mockResolvedValue(undefined as any);

      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'image',
      );

      expect(result.success).toBe(false);
      expect(result.data).toBeUndefined();
    });
  });

  describe('验收点 2：dir 前缀与 cuplayer-material host', () => {
    it('dir 以 `{ccUserId}/uploadmaterial/` 开头，且含日期段', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'image',
      );
      const data = result.data as any;

      expect(data.dir).toMatch(
        new RegExp(`^${CC_USER_ID}/uploadmaterial/\\d{8}/$`),
      );
      expect(String(data.dir).startsWith(`${CC_USER_ID}/uploadmaterial/`)).toBe(
        true,
      );
    });

    it('policy conditions 的 starts-with 与返回 dir 一致', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'audio',
      );
      const data = result.data as any;
      const startsWith = findCondition(
        decodePolicy(data.policy).conditions,
        'starts-with',
      );

      expect(startsWith).toEqual(['starts-with', '$key', data.dir]);
      expect(String(startsWith?.[2])).toMatch(
        new RegExp(`^${CC_USER_ID}/uploadmaterial/`),
      );
    });

    it('host 指向 cuplayer-material 桶（深圳）', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'pdf',
      );
      const data = result.data as any;

      expect(data.host).toBe(MATERIAL_HOST);
      expect(String(data.host)).toContain('cuplayer-material');
      expect(String(data.host)).toContain('oss-cn-shenzhen');
      // 不得误签到视频桶
      expect(String(data.host)).not.toContain('polyvupload');
    });

    it('dir 使用调用方传入的 ccUserId，不串号', async () => {
      const other = 'other-cc-user';
      const result = await (service as any).getMaterialPostPolicy(other, 'image');
      const data = result.data as any;

      expect(data.dir.startsWith(`${other}/uploadmaterial/`)).toBe(true);
      expect(data.dir.includes(CC_USER_ID)).toBe(false);
    });
  });

  describe('验收点 3：既有 get-post-policy（视频）不回归', () => {
    it('getPostPolicy 仍签视频桶：dir=uploadvideo/、host=polyvupload、上限默认 500MB', async () => {
      const result = await service.getPostPolicy();

      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.dir).toMatch(/^uploadvideo\/\d{8}\/$/);
      expect(data.host).toBe(
        'https://polyvupload.oss-cn-shenzhen.aliyuncs.com',
      );
      expect(data.maxFileSize).toBe(524288000);
      expect(
        findCondition(decodePolicy(data.policy).conditions, 'content-length-range'),
      ).toEqual(['content-length-range', 0, 524288000]);
      expect(String(data.dir)).not.toContain('uploadmaterial');
      expect(String(data.host)).not.toContain('cuplayer-material');
    });

    it('getPostPolicy 读的是 STS_CREDENTIAL（视频），不是 MATERIAL_STS_CREDENTIAL', async () => {
      redisMock.get.mockImplementation(async (key: string) => {
        if (key === STS_CREDENTIAL) {
          return JSON.stringify(
            buildStsCredential(
              new Date(Date.now() + 30 * 60 * 1000).toISOString(),
            ),
          );
        }
        return null;
      });
      const getCredentialSpy = jest.spyOn(TencentSts, 'getTencentCosStsCredential');

      const result = await service.getPostPolicy();

      expect(redisMock.get).toHaveBeenCalledWith(STS_CREDENTIAL);
      expect(getCredentialSpy).not.toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect((result.data as any).accessKeyId).toBe(STS_AK);
    });
  });
});
