/**
 * WS7 验收契约测试 —— `CosService.getMaterialPostPolicy` 的 HTML / hasDate（D40–D41 / §13.1 / §13.6 点 1–2）
 *
 * 对应 docs/execution-plan.md §13.6：
 *   1. type=html（及 hasDate=N）返回 host/dir/policy/securityToken；
 *      hasDate=N → dir === '{ccUserId}/uploadmaterial/'（无日期段）；
 *      hasDate=Y（默认）→ dir 含 YYYYMMDD；
 *      maxFileSize 为 html 上限（计划建议 2MB = 2097152）；
 *      type=video 由 DTO 拦截（见 get-material-post-policy-query.dto.spec.ts）；
 *   2. image/audio/pdf 的 post-policy 单测仍绿（本文件不弱化旧断言；既有
 *      cos.service.material-post-policy.spec.ts 必须保持绿）。
 *
 * 实现约定（与计划 §13.1 对齐；与 CodingAgent 并行写出，落地前本文件预期为红）：
 *   - 在现有 getMaterialPostPolicy 上增加 type=html，仍禁止 video；
 *   - 第三参 hasDate 默认 true，对齐 getMeterialCredential / getMaterialDir(userId, hasDate)；
 *   - dir 必须调用现有 getMaterialDir(userId, hasDate === 'Y' 的布尔值)；
 *   - host 仍是 cuplayer-material 桶；STS 仍走 MATERIAL_STS_CREDENTIAL。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { createHmac } from 'crypto';
import { CosService } from './cos.service';
import * as TencentSts from '../common/tencent-cos-credential';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { MATERIAL_STS_CREDENTIAL } from '../common/redisStaticVal';
import { MATERIAL_POST_POLICY_TYPES } from './dto/get-material-post-policy-query.dto';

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

const STS_AK = 'sts-material-access-key-id';
const STS_SK = 'sts-material-access-key-secret-must-not-leak';
const STS_TOKEN = 'sts-material-security-token';

const MATERIAL_HOST =
  'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com';
const CC_USER_ID = 'cc-user-xyz';

/** §13.1 / §13.6 点 1：html 上限建议 2MB */
const HTML_MAX_FILE_SIZE = 2 * 1024 * 1024; // 2097152

const MAX_BY_TYPE: Record<string, number> = {
  image: 50 * 1024 * 1024,
  audio: 200 * 1024 * 1024,
  pdf: 100 * 1024 * 1024,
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

describe('CosService.getMaterialPostPolicy（WS7：type=html + hasDate）', () => {
  let service: CosService;
  let redisMock: { get: jest.Mock; set: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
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

  describe('验收点 1：type=html + hasDate dir + html 上限；video 由 DTO 禁', () => {
    it('DTO 白名单含 html，仍禁止 video', () => {
      expect(MATERIAL_POST_POLICY_TYPES).toEqual(
        expect.arrayContaining(['html']),
      );
      expect(MATERIAL_POST_POLICY_TYPES).toEqual(
        expect.arrayContaining(['image', 'audio', 'pdf']),
      );
      expect(MATERIAL_POST_POLICY_TYPES).not.toEqual(
        expect.arrayContaining(['video']),
      );
    });

    it('type=html → 返回 host/dir/policy/securityToken，maxFileSize === 2097152', async () => {
      expect(typeof (service as any).getMaterialPostPolicy).toBe('function');

      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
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
      expect(data.maxFileSize).toBe(HTML_MAX_FILE_SIZE);
      expect(
        findCondition(decodePolicy(data.policy).conditions, 'content-length-range'),
      ).toEqual(['content-length-range', 0, HTML_MAX_FILE_SIZE]);
    });

    it('hasDate=N（第三参 false）→ dir === "{ccUserId}/uploadmaterial/"（无日期段）', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
        false,
      );
      const data = result.data as any;

      expect(result.success).toBe(true);
      expect(data.dir).toBe(`${CC_USER_ID}/uploadmaterial/`);
      expect(String(data.dir)).not.toMatch(/\d{8}/);
      expect(
        findCondition(decodePolicy(data.policy).conditions, 'starts-with'),
      ).toEqual(['starts-with', '$key', `${CC_USER_ID}/uploadmaterial/`]);
    });

    it('hasDate=Y（第三参 true）→ dir 含 YYYYMMDD', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
        true,
      );
      const data = result.data as any;

      expect(result.success).toBe(true);
      expect(data.dir).toMatch(
        new RegExp(`^${CC_USER_ID}/uploadmaterial/\\d{8}/$`),
      );
    });

    it('省略 hasDate（默认 Y / 草稿）→ dir 含 YYYYMMDD，且走 getMaterialDir', async () => {
      const dirSpy = jest.spyOn(service, 'getMaterialDir');

      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
      );
      const data = result.data as any;

      expect(result.success).toBe(true);
      expect(data.dir).toMatch(
        new RegExp(`^${CC_USER_ID}/uploadmaterial/\\d{8}/$`),
      );
      expect(dirSpy).toHaveBeenCalledWith(CC_USER_ID, true);
    });

    it('hasDate=N 必须调用 getMaterialDir(userId, false)', async () => {
      const dirSpy = jest.spyOn(service, 'getMaterialDir');

      await (service as any).getMaterialPostPolicy(CC_USER_ID, 'html', false);

      expect(dirSpy).toHaveBeenCalledWith(CC_USER_ID, false);
    });

    it('html 的 host 仍指向 cuplayer-material，不得签到视频桶', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
        false,
      );
      const data = result.data as any;

      expect(data.host).toBe(MATERIAL_HOST);
      expect(String(data.host)).toContain('cuplayer-material');
      expect(String(data.host)).not.toContain('polyvupload');
    });

    it('html signature = base64(HMAC-SHA1(policy, STS accessKeySecret))', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
      );
      const data = result.data as any;
      const expected = createHmac('sha1', STS_SK)
        .update(data.policy)
        .digest('base64');

      expect(data.signature).toBe(expected);
    });

    it('STS accessKeySecret 不出现在 html 响应体', async () => {
      const result = await (service as any).getMaterialPostPolicy(
        CC_USER_ID,
        'html',
        false,
      );

      expect(JSON.stringify(result)).not.toContain(STS_SK);
      expect((result.data as any).accessKeySecret).toBeUndefined();
    });

    it('html 复用 Redis MATERIAL_STS_CREDENTIAL', async () => {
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
        'html',
      );

      expect(redisMock.get).toHaveBeenCalledWith(MATERIAL_STS_CREDENTIAL);
      expect(getCredentialSpy).not.toHaveBeenCalled();
      expect((result.data as any).accessKeyId).toBe(STS_AK);
    });
  });

  describe('验收点 2：image/audio/pdf 上限与默认带日期 dir 不回归', () => {
    it.each([
      ['image', MAX_BY_TYPE.image],
      ['audio', MAX_BY_TYPE.audio],
      ['pdf', MAX_BY_TYPE.pdf],
    ] as const)(
      'type=%s 默认（不传 hasDate）仍是带日期 dir + 原上限 %s',
      async (type, maxBytes) => {
        const result = await (service as any).getMaterialPostPolicy(
          CC_USER_ID,
          type,
        );
        const data = result.data as any;

        expect(result.success).toBe(true);
        expect(data.maxFileSize).toBe(maxBytes);
        expect(data.dir).toMatch(
          new RegExp(`^${CC_USER_ID}/uploadmaterial/\\d{8}/$`),
        );
        expect(
          findCondition(decodePolicy(data.policy).conditions, 'content-length-range'),
        ).toEqual(['content-length-range', 0, maxBytes]);
      },
    );
  });
});
