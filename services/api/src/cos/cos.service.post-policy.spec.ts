/**
 * WS2 验收契约测试 —— `GET /cos/get-post-policy`（D3 / D7 / T9 PostObject 直传）
 *
 * 对应 docs/execution-plan.md §2.3 验收点 2、3 + 主代理硬规则 ⑧：
 *   - 解出的 policy JSON 里 conditions 必须含 `["content-length-range", 0, 524288000]`
 *     与 `["starts-with", "$key", "uploadvideo/…"]`（= 返回的 dir）；
 *   - `expiration` 合理（不超过 STS 凭证过期时间）；
 *   - Apollo `upload.applet.maxFileSize` 覆盖后上限随之变化；**未配置时走代码默认值 500MB**
 *     （D7：测试环境不配 Apollo 也能跑通）；
 *   - signature = base64(HMAC-SHA1(policy, STS accessKeySecret))；
 *   - 返回 securityToken（小程序 formData 的 `x-oss-security-token` 必传，验收点 5 的服务端前提）；
 *   - **STS accessKeySecret 只用于签名，绝不能出现在响应体里**。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { createHmac } from 'crypto';
import { CosService } from './cos.service';
import * as TencentSts from '../common/tencent-cos-credential';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { STS_CREDENTIAL } from '../common/redisStaticVal';

/**
 * 与 cos.service.ts 模块加载期读取的 aliyunSetting 对齐（jest.setup.ts 的全局 mock 里是空串）。
 * 注意：jest.mock 的 factory 会被提到文件最前面，里面不能引用外部变量，所以均就地字面量；
 * 需要逐用例控制的 getUploadSetting 用 jest.requireMock 拿到 mock 后再设返回值。
 */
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
  getAppletUploadMaxFileSize: jest.Mock;
};

const STS_AK = 'sts-access-key-id';
const STS_SK = 'sts-access-key-secret-must-not-leak';
const STS_TOKEN = 'sts-security-token';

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

describe('CosService.getPostPolicy（WS2：小程序 PostObject 直传签名）', () => {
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

  describe('验收点 2：policy 的 conditions 与 expiration', () => {
    it('返回 host / dir / policy / signature / accessKeyId / securityToken / expiration / maxFileSize', async () => {
      const result = await service.getPostPolicy();

      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.host).toBe('https://polyvupload.oss-cn-shenzhen.aliyuncs.com');
      expect(data.dir).toMatch(/^uploadvideo\/\d{8}\/$/);
      expect(typeof data.policy).toBe('string');
      expect(typeof data.signature).toBe('string');
      expect(data.accessKeyId).toBe(STS_AK);
      expect(data.securityToken).toBe(STS_TOKEN);
      expect(typeof data.expiration).toBe('string');
      expect(data.maxFileSize).toBe(524288000);
    });

    it('conditions 含 ["content-length-range", 0, 524288000]（唯一不可绕过的大小强制，D7）', async () => {
      const result = await service.getPostPolicy();
      const policy = decodePolicy((result.data as any).policy);

      expect(findCondition(policy.conditions, 'content-length-range')).toEqual([
        'content-length-range',
        0,
        524288000,
      ]);
    });

    it('conditions 含 ["starts-with", "$key", dir] 且 dir 在 uploadvideo/ 下', async () => {
      const result = await service.getPostPolicy();
      const data = result.data as any;
      const policy = decodePolicy(data.policy);
      const startsWith = findCondition(policy.conditions, 'starts-with');

      expect(startsWith).toEqual(['starts-with', '$key', data.dir]);
      expect(String(startsWith?.[2])).toMatch(/^uploadvideo\//);
    });

    it('signature = base64(HMAC-SHA1(policy, STS accessKeySecret))', async () => {
      const result = await service.getPostPolicy();
      const data = result.data as any;
      const expected = createHmac('sha1', STS_SK)
        .update(data.policy)
        .digest('base64');

      expect(data.signature).toBe(expected);
    });

    it('expiration 不超过 STS 凭证的过期时间，且在未来', async () => {
      const stsExpiration = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      jest
        .spyOn(TencentSts, 'getTencentCosStsCredential')
        .mockResolvedValue(buildStsCredential(stsExpiration) as any);

      const result = await service.getPostPolicy();
      const data = result.data as any;

      expect(new Date(data.expiration).getTime()).toBeLessThanOrEqual(
        new Date(stsExpiration).getTime(),
      );
      expect(new Date(data.expiration).getTime()).toBeGreaterThan(Date.now());
      // policy JSON 内部的 expiration 与返回字段一致
      expect(decodePolicy(data.policy).expiration).toBe(data.expiration);
    });

    it('STS accessKeySecret 不出现在响应体任何字段（只用于服务端签名）', async () => {
      const result = await service.getPostPolicy();

      expect(JSON.stringify(result)).not.toContain(STS_SK);
      expect((result.data as any).accessKeySecret).toBeUndefined();
    });

    it('复用 Redis 里缓存的 STS_CREDENTIAL，不重复 AssumeRole', async () => {
      redisMock.get.mockResolvedValue(
        JSON.stringify(
          buildStsCredential(
            new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          ),
        ),
      );
      const getCredentialSpy = jest.spyOn(TencentSts, 'getTencentCosStsCredential');

      const result = await service.getPostPolicy();

      expect(redisMock.get).toHaveBeenCalledWith(STS_CREDENTIAL);
      expect(getCredentialSpy).not.toHaveBeenCalled();
      expect((result.data as any).accessKeyId).toBe(STS_AK);
    });

    it('拿不到 STS 凭证时返回失败文案，不签发 policy', async () => {
      jest.spyOn(TencentSts, 'getTencentCosStsCredential').mockResolvedValue(undefined as any);

      const result = await service.getPostPolicy();

      expect(result.success).toBe(false);
      expect(result.data).toBeUndefined();
    });
  });

  describe('验收点 3：大小上限 = 代码默认值 + Apollo 可覆盖（D7）', () => {
    it('Apollo 未配置 → 默认 500MB = 524288000', async () => {
      apolloMock.getUploadSetting.mockReturnValue(undefined);

      const result = await service.getPostPolicy();
      const data = result.data as any;

      expect(data.maxFileSize).toBe(524288000);
      expect(findCondition(decodePolicy(data.policy).conditions, 'content-length-range')).toEqual([
        'content-length-range',
        0,
        524288000,
      ]);
    });

    it('Apollo 配置了 maxFileSize → policy 上限随之变化', async () => {
      apolloMock.getUploadSetting.mockReturnValue({ maxFileSize: 104857600 });

      const result = await service.getPostPolicy();
      const data = result.data as any;

      expect(data.maxFileSize).toBe(104857600);
      expect(findCondition(decodePolicy(data.policy).conditions, 'content-length-range')).toEqual([
        'content-length-range',
        0,
        104857600,
      ]);
    });

    it('Apollo 配了非法值（0 / 负数 / NaN）→ 回落默认值，不签出「不限大小」的 policy', async () => {
      for (const bad of [0, -1, Number.NaN]) {
        apolloMock.getUploadSetting.mockReturnValue({ maxFileSize: bad });

        const result = await service.getPostPolicy();
        const data = result.data as any;

        expect(data.maxFileSize).toBe(524288000);
        expect(
          findCondition(decodePolicy(data.policy).conditions, 'content-length-range'),
        ).toEqual(['content-length-range', 0, 524288000]);
      }
    });
  });
});
