/**
 * #23526 验收契约测试 —— 素材替换（覆盖同一 OSS 对象，链接与二维码不变）
 * 以及 #23525 §4.2 公开预览信息 `getMaterialPreviewInfo`。
 *
 * 契约来源：docs/execution-plan.md §4.2 / §4.3 / §8 + CONTEXT.md D3/D5（唯一真源）
 *
 * 关键验收不变量（缺一不可）：
 *   ① 校验不通过的输入一律 fail，且**绝不覆盖目标对象**；
 *   ② image 鉴黄不通过 → 删临时对象、不覆盖、不更新素材、不写审计；
 *   ③ 成功路径：覆盖目标 key → 删临时对象 → 更新 file_size/original_filename/mime_type/lmodify
 *      （**不动** title / file_url）→ 空间差值 = 新-旧 → CDN 入队 → 审计字段完整（含操作人/IP）。
 *
 * 说明：服务方法名以本轮实现为准（plan §4.3 只固定了 HTTP 路由，未固定内部方法名）；
 * 覆盖对象由 `CosService.replaceMaterialObject(sourceKey, targetKey)` 完成。
 */
jest.mock('../common/initLogger', () => ({
  outputLogger: {
    error: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
  },
}));

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import config from '../config';
import { MaterialService } from './material.service';
import { Material, MaterialType } from './entity/material.entity';
import { MaterialGroup } from './entity/material-group.entity';
import { MaterialReplaceLog } from './entity/material-replace-log.entity';
import { CcUser } from '../user/entity/cc-user.entity';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { SpaceStatService } from '../java-service/space-stat/space-stat.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { CensorService } from '../censor/censor.service';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { BUCKETS } from '../ali-oss/ali-oss-bucket';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { CosService, resolveMaterialMaxFileSize } from '../cos/cos.service';
import { ViewUrlService } from '../video/view-url.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';

const USER = 'cc-user-1';
const OTHER_USER = 'cc-user-2';
const OPERATOR = 'sub-user-9';
const IP = '203.0.113.7';
const MID = '11111111-1111-4111-8111-111111111111';
const OBJECT_KEY = `${USER}/uploadmaterial/20260101/${MID}.pdf`;
const FILE_URL = `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${OBJECT_KEY}`;
const TEMP_KEY = `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-abc123.pdf`;
const IMAGE_OBJECT_KEY = `${USER}/uploadmaterial/20260101/${MID}.png`;
const IMAGE_FILE_URL = `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${IMAGE_OBJECT_KEY}`;
const IMAGE_TEMP_KEY = `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-img1.png`;

const MATERIAL_BUCKET = BUCKETS.CUPLAYER_MATERIAL;

/** 字段名大小写兼容（plan §4.3 写 AccessKeyId，cos 既有 PostObject 用小写 accessKeyId） */
const pick = (obj: Record<string, unknown>, ...names: string[]) => {
  for (const name of names) {
    if (obj?.[name] !== undefined) return obj[name];
  }
  return undefined;
};

const buildMaterial = (over: Partial<Material> = {}): Material =>
  ({
    materialId: MID,
    userid: USER,
    type: MaterialType.PDF,
    title: '原标题',
    originalFilename: 'old.pdf',
    fileSize: 100,
    fileUrl: FILE_URL,
    mimeType: 'application/pdf',
    status: 'success',
    group_id: 3,
    videoPoolId: null,
    ptime: new Date('2026-01-01T00:00:00Z'),
    lmodify: new Date('2026-01-01T00:00:00Z'),
    ...over,
  }) as Material;

interface MaterialTitleRow {
  materialId: string;
  userid: string;
  type: string;
  status: string;
  title: string;
}

const titleRow = (
  materialId: string,
  userid: string,
  type: MaterialType,
  status: string,
  title: string,
): MaterialTitleRow => ({ materialId, userid, type, status, title });

/**
 * 忠实模拟 `materialRepository.find({ where })`（含 TypeORM 的 Not / Like FindOperator），
 * 让「同账号 + 同类型 + status != deleted + title Like(base%) + 排除自身 materialId」的契约
 * 由**行为**验证：实现若漏下某个条件，数据集里的同名行就会被算进唯一化，断言立刻失败。
 */
const createTitleStore = (rows: MaterialTitleRow[]) => {
  const matchCondition = (value: unknown, cond: unknown): boolean => {
    if (cond && typeof cond === 'object' && '_type' in cond) {
      const op = (cond as { _type: string })._type;
      const expected = (cond as { _value: unknown })._value;
      if (op === 'not') return String(value) !== String(expected);
      if (op === 'like') {
        const core = String(expected).replace(/^%/, '').replace(/%$/, '');
        return String(value ?? '').includes(core);
      }
      if (op === 'in') return (expected as unknown[]).includes(value);
      if (op === 'isNull') return value === null || value === undefined;
      return value === expected;
    }
    return value === cond;
  };

  return (options?: { where?: Record<string, unknown>; select?: string[] }) => {
    const where = options?.where ?? {};
    const keys = Object.keys(where);
    return rows
      .filter((row) =>
        keys.every((key) =>
          matchCondition(
            (row as unknown as Record<string, unknown>)[key],
            where[key],
          ),
        ),
      )
      .map((row) => {
        if (Array.isArray(options?.select)) {
          return options!.select!.reduce<Record<string, unknown>>(
            (acc, key) => ({ ...acc, [key]: (row as Record<string, unknown>)[key] }),
            {},
          );
        }
        return { ...row };
      });
  };
};

describe('MaterialService 素材替换（#23526）与公开预览信息（#23525 §4.2）', () => {
  let service: MaterialService;
  let materialRepository: Record<string, jest.Mock>;
  let replaceLogRepository: Record<string, jest.Mock>;
  let aliOssService: Record<string, jest.Mock>;
  let censorService: Record<string, jest.Mock>;
  let spaceStatService: Record<string, jest.Mock>;
  let materialCdnService: Record<string, jest.Mock>;
  let cacheManagerService: Record<string, jest.Mock>;
  let viewUrlService: { attachMaterialShareUrls: jest.Mock };
  let watchCdnPurgeService: { purgeMaterialPages: jest.Mock };
  let cosMaterialOps: {
    replaceMaterialObject: jest.Mock;
    deleteMaterialObject: jest.Mock;
  };

  const STS_CRED = {
    accessKeyId: 'ak-1',
    accessKeySecret: 'sk-1',
    securityToken: 'tok-1',
    expiration: new Date(Date.now() + 3600_000).toISOString(),
  };

  beforeEach(async () => {
    materialRepository = {
      findOne: jest.fn().mockResolvedValue(buildMaterial()),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      save: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((x: unknown) => x),
      createQueryBuilder: jest.fn(),
    };
    replaceLogRepository = {
      save: jest.fn().mockResolvedValue(undefined),
      insert: jest.fn().mockResolvedValue(undefined),
    };
    aliOssService = {
      replaceObject: jest.fn().mockResolvedValue('copy'),
      copyObject: jest.fn().mockResolvedValue(undefined),
      downloadObjectToFile: jest.fn().mockResolvedValue(undefined),
      uploadFile: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(true),
      // R-F2：替换以 OSS 对象真实大小为准；默认与既有用例的 body.fileSize 对齐
      headObjectSize: jest.fn().mockResolvedValue(250),
    };
    censorService = { pornIdentify: jest.fn().mockResolvedValue(true) };
    spaceStatService = { updateDiskspace: jest.fn().mockResolvedValue(null) };
    materialCdnService = { enqueue: jest.fn().mockResolvedValue(undefined) };
    cacheManagerService = {
      clearResourceItemStateCache: jest.fn().mockResolvedValue(undefined),
    };
    viewUrlService = {
      attachMaterialShareUrls: jest.fn(async (_cc: string, list: any[]) =>
        list.map((item) => ({
          ...item,
          shareUrl:
            item.type === 'video'
              ? ''
              : `https://watch.52player.net/material/${item.materialId}`,
        })),
      ),
    };

    watchCdnPurgeService = {
      purgeMaterialPages: jest.fn().mockResolvedValue(undefined),
    };

    cosMaterialOps = {
      replaceMaterialObject: jest.fn().mockResolvedValue(undefined),
      deleteMaterialObject: jest.fn().mockResolvedValue(undefined),
    };

    const cosService = {
      ...cosMaterialOps,
      getMaterialReplaceUpload: jest.fn().mockImplementation(
        async (options: {
          userId: string;
          materialId: string;
          targetKey: string;
          type: string;
        }) => {
          const ext = options.targetKey.slice(
            options.targetKey.lastIndexOf('.') + 1,
          );
          return {
            status: 'success',
            statusCode: 200,
            success: true,
            message: '',
            data: {
              targetKey: options.targetKey,
              tempKey: `${options.userId}/uploadmaterial/20260101/replace-tmp/${options.materialId}-${'a'.repeat(8)}.${ext}`,
              maxFileSize: 100 * 1024 * 1024,
              upload: {
                AccessKeyId: STS_CRED.accessKeyId,
                AccessKeySecret: STS_CRED.accessKeySecret,
                SecurityToken: STS_CRED.securityToken,
                bucket: 'cuplayer-material',
                endpoint: 'oss-cn-shenzhen.aliyuncs.com',
                domain: 'cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
                cdnDomain: config.materialCdnDomain,
              },
            },
          };
        },
      ),
      getMaterialObjectUrl: jest.fn((key: string) => `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${key}`),
      resolveMaterialStsCredential: jest.fn().mockResolvedValue(STS_CRED),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialService,
        { provide: getRepositoryToken(Material, 'polyv'), useValue: materialRepository },
        { provide: getRepositoryToken(MaterialGroup, 'polyv'), useValue: { findOne: jest.fn(), find: jest.fn() } },
        { provide: getRepositoryToken(MaterialReplaceLog, 'polyv'), useValue: replaceLogRepository },
        { provide: getRepositoryToken(CcUser, 'polyv'), useValue: { findOne: jest.fn(), find: jest.fn() } },
        { provide: 'default_IORedisModuleConnectionToken', useValue: { get: jest.fn(), set: jest.fn(), zrem: jest.fn(), zadd: jest.fn() } },
        { provide: UserResourceAvailableService, useValue: { getSpaceItemState: jest.fn() } },
        { provide: SpaceStatService, useValue: spaceStatService },
        { provide: MaterialCdnService, useValue: materialCdnService },
        { provide: CensorService, useValue: censorService },
        { provide: AliOssService, useValue: aliOssService },
        { provide: CacheManagerService, useValue: cacheManagerService },
        { provide: CosService, useValue: cosService },
        { provide: ViewUrlService, useValue: viewUrlService },
        { provide: WatchCdnPurgeService, useValue: watchCdnPurgeService },
      ],
    }).compile();

    service = module.get(MaterialService);
  });

  const overwriteCalls = () => [
    ...cosMaterialOps.replaceMaterialObject.mock.calls,
  ];
  const wasOverwritten = () => overwriteCalls().length > 0;

  const auditWrites = (): Record<string, unknown>[] =>
    [
      ...replaceLogRepository.save.mock.calls.map((c) => c[0]),
      ...replaceLogRepository.insert.mock.calls.map((c) => c[0]),
    ].filter((x) => x && typeof x === 'object');

  const getMaterialUpdatePayload = (): Record<string, unknown> | undefined => {
    const call = materialRepository.update.mock.calls[0];
    if (call) {
      const payload = call.length >= 2 ? call[1] : call[0];
      if (payload && typeof payload === 'object') {
        return payload as Record<string, unknown>;
      }
    }
    const saveCall = materialRepository.save.mock.calls[0];
    if (saveCall?.[0] && typeof saveCall[0] === 'object') {
      return saveCall[0] as Record<string, unknown>;
    }
    return undefined;
  };

  const flushImmediate = () => new Promise((resolve) => setImmediate(resolve));

  // ------------------------------------------------------------------
  // §4.3-1 取替换凭证
  // ------------------------------------------------------------------
  describe('getMaterialReplaceCredential：目标 key 必须复用素材原 key', () => {
    it('成功：targetKey = 素材原 object key；tempKey 落在该素材的 replace-tmp 目录且扩展名相同', async () => {
      const result = await service.getMaterialReplaceCredential(MID, USER);

      expect(result.success).toBe(true);
      const data = result.data as Record<string, any>;

      expect(data.targetKey).toBe(OBJECT_KEY);
      expect(data.tempKey).toMatch(
        new RegExp(
          `^${USER}/uploadmaterial/\\d{8}/replace-tmp/${MID}-[A-Za-z0-9-]+\\.pdf$`,
        ),
      );
      expect(String(data.tempKey).endsWith('.pdf')).toBe(true);
      expect(typeof data.maxFileSize).toBe('number');
      expect(data.maxFileSize).toBeGreaterThan(0);
    });

    it('成功：返回可直接直传的 upload 凭证（必须含 STS token，且落在素材桶）', async () => {
      const result = await service.getMaterialReplaceCredential(MID, USER);
      const upload = (result.data as Record<string, any>).upload;
      const creds = (upload?.credentials ?? upload) as Record<string, unknown>;

      expect(pick(creds, 'AccessKeyId', 'accessKeyId')).toBe('ak-1');
      expect(pick(creds, 'AccessKeySecret', 'accessKeySecret')).toBe('sk-1');
      expect(pick(creds, 'SecurityToken', 'securityToken')).toBe('tok-1');
      expect(upload.bucket).toBe('cuplayer-material');
      expect(upload.endpoint).toBe('oss-cn-shenzhen.aliyuncs.com');
      expect(upload.cdnDomain).toBe(config.materialCdnDomain);
    });

    it.each([
      ['素材不存在', null],
      ['素材不属于当前用户', buildMaterial({ userid: OTHER_USER })],
      ['状态非 success', buildMaterial({ status: 'preuploading' })],
      ['video 类型（走安全视频替换）', buildMaterial({ type: MaterialType.VIDEO })],
    ])('校验失败：%s → fail 且不产生任何覆盖', async (_name, material) => {
      materialRepository.findOne.mockResolvedValue(material);

      const result = await service.getMaterialReplaceCredential(MID, USER);

      expect(result.success).toBe(false);
      expect(wasOverwritten()).toBe(false);
      expect(cosMaterialOps.deleteMaterialObject).not.toHaveBeenCalled();
    });

    it('按 materialId + userid 查询，防止越权拿别人素材的凭证', async () => {
      await service.getMaterialReplaceCredential(MID, USER);

      expect(materialRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ materialId: MID, userid: USER }),
        }),
      );
    });
  });

  // ------------------------------------------------------------------
  // §4.3-2 替换成功确认：校验分支
  // ------------------------------------------------------------------
  describe('replaceMaterialSuccess：不合法输入不得覆盖对象/更新素材/写审计', () => {
    const callSuccess = (body: Record<string, unknown>, material?: unknown) => {
      if (material !== undefined) {
        materialRepository.findOne.mockResolvedValue(material);
      }
      return service.replaceMaterialSuccess(MID, USER, body as any, {
        operator: OPERATOR,
        ip: IP,
      });
    };

    const validBody = { tempKey: TEMP_KEY, fileName: 'new.pdf', fileSize: 250 };

    it.each([
      ['素材不存在', undefined, null],
      ['素材不属于当前用户', validBody, buildMaterial({ userid: OTHER_USER })],
      ['状态非 success', validBody, buildMaterial({ status: 'error' })],
      ['video 类型', validBody, buildMaterial({ type: MaterialType.VIDEO })],
      [
        '扩展名不一致（tempKey 是 .png，目标 key 是 .pdf）',
        { ...validBody, tempKey: `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-x.png` },
        undefined,
      ],
      [
        'tempKey 不在该素材的临时目录内',
        { ...validBody, tempKey: `${USER}/uploadmaterial/20260101/${MID}.pdf` },
        undefined,
      ],
      [
        'tempKey 属于别的素材/用户',
        { ...validBody, tempKey: `${OTHER_USER}/uploadmaterial/20260101/replace-tmp/${MID}-x.pdf` },
        undefined,
      ],
    ] as const)('%s → fail 且不覆盖', async (_name, body, material) => {
      const result = await callSuccess(
        (body ?? validBody) as Record<string, unknown>,
        material,
      );

      expect(result.success).toBe(false);
      expect(wasOverwritten()).toBe(false);
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(auditWrites()).toHaveLength(0);
    });

    it('tempKey 校验用服务端解析出的目标 key 比对，不信任客户端传 targetKey', async () => {
      await callSuccess({
        ...validBody,
        targetKey: 'attacker/whatever.pdf',
      });

      expect(overwriteCalls()[0]).toEqual([TEMP_KEY, OBJECT_KEY]);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(TEMP_KEY);
    });
  });

  // ------------------------------------------------------------------
  // §4.3-4 image 鉴黄
  // ------------------------------------------------------------------
  describe('replaceMaterialSuccess：image 先鉴黄，审不过什么都不改', () => {
    const callImage = () =>
      service.replaceMaterialSuccess(
        MID,
        USER,
        { tempKey: IMAGE_TEMP_KEY, fileName: 'new.png', fileSize: 999 } as any,
        { operator: OPERATOR, ip: IP },
      );

    beforeEach(() => {
      materialRepository.findOne.mockResolvedValue(
        buildMaterial({
          type: MaterialType.IMAGE,
          fileUrl: IMAGE_FILE_URL,
          mimeType: 'image/png',
        }),
      );
    });

    it('鉴黄不通过 → fail(图片未通过内容安全审核)，删临时对象、不覆盖、不更新、不写审计', async () => {
      censorService.pornIdentify.mockResolvedValue(false);

      const result = await callImage();

      expect(result.success).toBe(false);
      expect(String(result.message)).toContain('内容安全');
      expect(censorService.pornIdentify).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('replace-tmp'),
        }),
      );
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        IMAGE_TEMP_KEY,
      );
      expect(wasOverwritten()).toBe(false);
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(auditWrites()).toHaveLength(0);
    });

    it('鉴黄通过 → 才进入覆盖流程', async () => {
      censorService.pornIdentify.mockResolvedValue(true);

      const result = await callImage();

      expect(result.success).toBe(true);
      expect(censorService.pornIdentify).toHaveBeenCalled();
      expect(overwriteCalls()[0]).toEqual([
        IMAGE_TEMP_KEY,
        IMAGE_OBJECT_KEY,
      ]);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        IMAGE_TEMP_KEY,
      );
    });

    it('非图片类型不调鉴黄（pdf/audio 无内容安全）', async () => {
      materialRepository.findOne.mockResolvedValue(buildMaterial());

      await service.replaceMaterialSuccess(
        MID,
        USER,
        { tempKey: TEMP_KEY, fileName: 'new.pdf', fileSize: 250 } as any,
        { operator: OPERATOR, ip: IP },
      );

      expect(censorService.pornIdentify).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------------------------
  // §4.3-3 ~ 8 成功路径副作用
  // ------------------------------------------------------------------
  describe('replaceMaterialSuccess：成功路径副作用', () => {
    const body = { tempKey: TEMP_KEY, fileName: 'new.pdf', fileSize: 250 };

    const runSuccess = () =>
      service.replaceMaterialSuccess(MID, USER, body as any, {
        operator: OPERATOR,
        ip: IP,
      });

    it('把临时对象覆盖到原 key，然后删除临时对象', async () => {
      const result = await runSuccess();

      expect(result.success).toBe(true);
      expect(overwriteCalls()[0]).toEqual([TEMP_KEY, OBJECT_KEY]);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        TEMP_KEY,
      );
    });

    it('更新 file_size/original_filename/mime_type/title/lmodify，且不动 file_url', async () => {
      await runSuccess();

      expect(materialRepository.update).toHaveBeenCalled();
      const payload = getMaterialUpdatePayload();
      expect(payload).toBeDefined();

      expect(payload!.fileSize).toBe(250);
      expect(payload!.originalFilename).toBe('new.pdf');
      expect(payload!.lmodify).toBeInstanceOf(Date);
      // D7：替换后素材名称同步为新文件名去扩展名（无冲突时就是基名）
      expect(payload!.title).toBe('new');
      // 关键：链接/分组/视频池不能变（二维码指向的链接保持不变）
      expect(payload!.fileUrl).toBeUndefined();
      expect(payload!.group_id).toBeUndefined();
      expect(payload!.videoPoolId).toBeUndefined();
    });

    it('空间差值为 新-旧（250 - 100 = 150），并对齐上传/删除路径清空间缓存', async () => {
      await runSuccess();

      expect(spaceStatService.updateDiskspace).toHaveBeenCalledWith(
        expect.objectContaining({ userid: USER, changeSpace: 150 }),
      );

      await flushImmediate();
      expect(cacheManagerService.clearResourceItemStateCache).toHaveBeenCalled();
    });

    it('CDN 入队被调用，且入队 URL 指向被覆盖的 object key', async () => {
      await runSuccess();

      expect(materialCdnService.enqueue).toHaveBeenCalled();
      const urls = materialCdnService.enqueue.mock.calls.flat(1).flat() as string[];
      expect(urls.some((u) => typeof u === 'string' && u.includes(OBJECT_KEY))).toBe(
        true,
      );
    });

    it('清除 cuplayer-watch 素材预览页缓存（页面上的文件名/大小不能停在替换前）', async () => {
      await runSuccess();

      expect(watchCdnPurgeService.purgeMaterialPages).toHaveBeenCalledTimes(1);
      expect(
        watchCdnPurgeService.purgeMaterialPages.mock.calls[0][0],
      ).toEqual([{ materialId: MID, ccUserId: USER }]);
    });

    it('观看页缓存清除失败不影响替换结果（文件已就位）', async () => {
      watchCdnPurgeService.purgeMaterialPages.mockRejectedValue(
        new Error('purge boom'),
      );

      const result = await runSuccess();

      expect(result.success).toBe(true);
    });

    it('写审计：谁在何时替换了哪份素材（含操作人/IP/新旧文件名与大小/mime/key）', async () => {
      await runSuccess();

      const audits = auditWrites();
      const audit = audits.find((a) => a.materialId === MID);
      expect(audit).toBeDefined();

      expect(audit!.userid).toBe(USER);
      expect(audit!.operator).toBe(OPERATOR);
      expect(audit!.oldFilename).toBe('old.pdf');
      expect(audit!.newFilename).toBe('new.pdf');
      expect(Number(audit!.oldFileSize)).toBe(100);
      expect(Number(audit!.newFileSize)).toBe(250);
      expect(audit!.objectKey).toBe(OBJECT_KEY);
      expect(audit!.mimeType).toBe('application/pdf');
      expect(audit!.clientIp).toBe(IP);
      expect(audit!.ptime).toBeInstanceOf(Date);
    });

    it('覆盖失败 → fail 且清理临时对象、不更新素材、不写审计、不刷观看页缓存', async () => {
      cosMaterialOps.replaceMaterialObject.mockRejectedValue(
        new Error('AccessDenied'),
      );

      const result = await runSuccess();

      expect(result.success).toBe(false);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        TEMP_KEY,
      );
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(auditWrites()).toHaveLength(0);
      expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
    });

    it('删临时对象失败不影响替换成功（用户侧内容已就位）', async () => {
      cosMaterialOps.deleteMaterialObject.mockRejectedValue(
        new Error('delete boom'),
      );

      const result = await runSuccess();

      expect(result.success).toBe(true);
    });
  });

  // ------------------------------------------------------------------
  // D7：替换后同步素材名称（新文件名去扩展名 + 同账号同类型唯一化，排除自身）
  // ------------------------------------------------------------------
  describe('replaceMaterialSuccess：title 同步与唯一化（D7）', () => {
    const OTHER = '22222222-2222-4222-8222-222222222222';
    const THIRD = '33333333-3333-4333-8333-333333333333';

    const replaceWith = async (options: {
      fileName: string;
      title?: string;
      originalFilename?: string;
      rows?: MaterialTitleRow[];
    }) => {
      const self = buildMaterial({
        title: options.title ?? '原标题',
        originalFilename: options.originalFilename ?? 'old.pdf',
      });
      materialRepository.findOne.mockResolvedValue(self);
      materialRepository.find.mockImplementation(
        createTitleStore([
          titleRow(MID, USER, MaterialType.PDF, 'success', String(self.title)),
          ...(options.rows ?? []),
        ]),
      );

      return service.replaceMaterialSuccess(
        MID,
        USER,
        {
          tempKey: TEMP_KEY,
          fileName: options.fileName,
          fileSize: 250,
        } as any,
        { operator: OPERATOR, ip: IP },
      );
    };

    it('a.pdf → b.pdf：title = b（新文件名去扩展名，与上传口径一致）', async () => {
      await replaceWith({ fileName: 'b.pdf' });

      expect(getMaterialUpdatePayload()!.title).toBe('b');
    });

    it('同账号同类型已存在 b → b(1)', async () => {
      await replaceWith({
        fileName: 'b.pdf',
        rows: [titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b')],
      });

      expect(getMaterialUpdatePayload()!.title).toBe('b(1)');
    });

    it('同账号同类型已存在 b 与 b(1) → b(2)', async () => {
      await replaceWith({
        fileName: 'b.pdf',
        rows: [
          titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b'),
          titleRow(THIRD, USER, MaterialType.PDF, 'success', 'b(1)'),
        ],
      });

      expect(getMaterialUpdatePayload()!.title).toBe('b(2)');
    });

    it('新文件名与当前 title 相同（b.pdf 替换 title 已是 b）→ 仍是 b，不得变 b(1)（排除自身 materialId）', async () => {
      await replaceWith({ fileName: 'b.pdf', title: 'b' });

      // D7：替换始终写 title；「新名 == 旧名」时必须原样写回 b
      expect(getMaterialUpdatePayload()!.title).toBe('b');
    });

    it('当前 title 是 b(1)、新文件名是 b.pdf → title 回到 b（自身不计入候选）', async () => {
      await replaceWith({ fileName: 'b.pdf', title: 'b(1)' });

      expect(getMaterialUpdatePayload()!.title).toBe('b');
    });

    it('多段文件名只去最后一段扩展名：Q1.report.final.pdf → Q1.report.final', async () => {
      await replaceWith({ fileName: 'Q1.report.final.pdf' });

      expect(getMaterialUpdatePayload()!.title).toBe('Q1.report.final');
    });

    it('无扩展名（去扩展名后为空）→ 回落 originalFilename 去扩展名（old.pdf → old）', async () => {
      await replaceWith({ fileName: 'noext', originalFilename: 'old.pdf' });

      expect(getMaterialUpdatePayload()!.title).toBe('old');
    });

    it('只有扩展名 / 空文件名 → 同样回落 originalFilename', async () => {
      await replaceWith({ fileName: '.pdf', originalFilename: 'old.pdf' });
      expect(getMaterialUpdatePayload()!.title).toBe('old');

      materialRepository.update.mockClear();
      await replaceWith({ fileName: '', originalFilename: 'old.pdf' });
      expect(getMaterialUpdatePayload()!.title).toBe('old');
    });

    it('唯一化只算同账号 + 同类型 + 未删除：别人 / 别类型 / 已删除的同名都不参与', async () => {
      await replaceWith({
        fileName: 'b.pdf',
        rows: [
          titleRow(OTHER, OTHER_USER, MaterialType.PDF, 'success', 'b'),
          titleRow(THIRD, USER, MaterialType.IMAGE, 'success', 'b'),
          titleRow(
            '44444444-4444-4444-8444-444444444444',
            USER,
            MaterialType.PDF,
            'deleted',
            'b',
          ),
        ],
      });

      expect(getMaterialUpdatePayload()!.title).toBe('b');
    });
  });

  // ------------------------------------------------------------------
  // M1（评审必须修）：最终落库 title 必须 ≤ varchar(200)
  //   - 把 fileName 的 DTO 上限收到 200 只堵住「有扩展名」的路径；
  //   - 无扩展名的 200 字基名在唯一化追加 `(1)` 后 = 203 → 超列长（严格模式 update 1406
  //     / 非严格模式静默截断，且替换路径此前已覆盖 OSS 对象 → 元数据与文件不一致）；
  //   - 正常短名 / 未触上限的长名不得被提前截断。
  // ------------------------------------------------------------------
  describe('M1：replaceMaterialSuccess 落库 title 长度 ≤ 200（唯一化后仍成立）', () => {
    const LONG_BASE = 'a'.repeat(200);
    const NEAR_LIMIT = 'b'.repeat(180);
    const OTHER = '22222222-2222-4222-8222-222222222222';

    const replaceWith = async (options: {
      fileName: string;
      originalFilename?: string;
      rows?: MaterialTitleRow[];
    }) => {
      // originalFilename 取无扩展名，使「无扩展名 fileName」分支不会提前回落到旧名，
      // 从而真实走到 `newFilename.trim()` = 200 字基名（M1 的暴露面）。
      const self = buildMaterial({
        title: '原标题',
        originalFilename: options.originalFilename ?? '旧名',
      });
      materialRepository.findOne.mockResolvedValue(self);
      materialRepository.find.mockImplementation(
        createTitleStore([
          titleRow(MID, USER, MaterialType.PDF, 'success', String(self.title)),
          ...(options.rows ?? []),
        ]),
      );

      return service.replaceMaterialSuccess(
        MID,
        USER,
        {
          tempKey: TEMP_KEY,
          fileName: options.fileName,
          fileSize: 250,
        } as any,
        { operator: OPERATOR, ip: IP },
      );
    };

    it('200 字无扩展名文件名 + 同账号同类型已有同名 → 唯一化后仍 ≤ 200（不得是 203 的 base(1)）', async () => {
      const result = await replaceWith({
        fileName: LONG_BASE,
        rows: [
          titleRow(OTHER, USER, MaterialType.PDF, 'success', LONG_BASE),
        ],
      });

      expect(result.success).toBe(true);
      const title = String(getMaterialUpdatePayload()!.title);
      expect(title.length).toBeLessThanOrEqual(200);
      // 仍必须唯一化（不能直接写回被占用的 200 字原名）
      expect(title).not.toBe(LONG_BASE);
      expect(title.endsWith('(1)')).toBe(true);
    });

    it('200 字无扩展名文件名、无同名 → 落库 title ≤ 200', async () => {
      await replaceWith({ fileName: LONG_BASE });

      const title = String(getMaterialUpdatePayload()!.title);
      expect(title.length).toBeLessThanOrEqual(200);
    });

    it('带扩展名但基名 250 字（旧 fileName 上限 255 时可达）+ 同名 → 唯一化后 ≤ 200', async () => {
      const LONG_EXT_BASE = 'a'.repeat(250);
      await replaceWith({
        fileName: `${LONG_EXT_BASE}.pdf`,
        originalFilename: 'old.pdf',
        rows: [
          titleRow(OTHER, USER, MaterialType.PDF, 'success', LONG_EXT_BASE),
        ],
      });

      const title = String(getMaterialUpdatePayload()!.title);
      expect(title.length).toBeLessThanOrEqual(200);
      // 夹取后的名称不得与既有同名行碰撞（此处既有行是 250 字原文，夹取后天然不同）
      expect(title).not.toBe(LONG_EXT_BASE);
    });

    it('正常短名不受影响：同名冲突仍是 base(1)，不截断', async () => {
      await replaceWith({
        fileName: 'short.pdf',
        rows: [titleRow(OTHER, USER, MaterialType.PDF, 'success', 'short')],
      });

      expect(getMaterialUpdatePayload()!.title).toBe('short(1)');
    });

    it('未触上限的长名（180 字）+ 同名冲突 → 完整基名 + (1)，不得提前截断', async () => {
      await replaceWith({
        fileName: `${NEAR_LIMIT}.pdf`,
        rows: [titleRow(OTHER, USER, MaterialType.PDF, 'success', NEAR_LIMIT)],
      });

      expect(getMaterialUpdatePayload()!.title).toBe(`${NEAR_LIMIT}(1)`);
    });
  });

  // ------------------------------------------------------------------
  // R-F2：以 OSS 对象真实大小强制上限（唯一真源 resolveMaterialMaxFileSize）
  // ------------------------------------------------------------------
  describe('replaceMaterialSuccess：以对象真实大小强制上限（R-F2）', () => {
    const body = { tempKey: TEMP_KEY, fileName: 'new.pdf', fileSize: 250 };
    const pdfLimit = resolveMaterialMaxFileSize('pdf');

    const runSuccess = (over: Partial<typeof body> = {}) =>
      service.replaceMaterialSuccess(
        MID,
        USER,
        { ...body, ...over } as any,
        { operator: OPERATOR, ip: IP },
      );

    it('真实大小 > 上限 → fail（含「大小限制」）+ 删临时对象 + 不覆盖/不更新/不写审计/不刷缓存', async () => {
      aliOssService.headObjectSize.mockResolvedValue(pdfLimit + 1);

      const result = await runSuccess();

      expect(aliOssService.headObjectSize).toHaveBeenCalledWith(
        MATERIAL_BUCKET,
        TEMP_KEY,
      );
      expect(result.success).toBe(false);
      expect(String(result.message)).toContain('大小限制');
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        TEMP_KEY,
      );
      expect(wasOverwritten()).toBe(false);
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(auditWrites()).toHaveLength(0);
      expect(spaceStatService.updateDiskspace).not.toHaveBeenCalled();
      expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
    });

    it('真实大小正好等于上限 → 允许（只拒绝 > 上限）', async () => {
      aliOssService.headObjectSize.mockResolvedValue(pdfLimit);

      const result = await runSuccess();

      expect(result.success).toBe(true);
      expect(getMaterialUpdatePayload()!.fileSize).toBe(pdfLimit);
    });

    it('正常 → newFileSize 取真实大小（body.fileSize 撒谎也不采信），空间差值/审计同用真实值', async () => {
      aliOssService.headObjectSize.mockResolvedValue(500);

      const result = await runSuccess({ fileSize: 1 });

      expect(result.success).toBe(true);
      expect(getMaterialUpdatePayload()!.fileSize).toBe(500);
      expect(spaceStatService.updateDiskspace).toHaveBeenCalledWith(
        expect.objectContaining({ userid: USER, changeSpace: 400 }),
      );

      const audit = auditWrites().find((a) => a.materialId === MID);
      expect(Number(audit!.newFileSize)).toBe(500);
    });

    it('head 抛异常 → 不阻塞：按 body.fileSize 继续，替换仍成功', async () => {
      aliOssService.headObjectSize.mockRejectedValue(new Error('head boom'));

      const result = await runSuccess();

      expect(result.success).toBe(true);
      expect(getMaterialUpdatePayload()!.fileSize).toBe(250);
      expect(spaceStatService.updateDiskspace).toHaveBeenCalledWith(
        expect.objectContaining({ userid: USER, changeSpace: 150 }),
      );
    });

    it('head 返回 null → 不阻塞：按 body.fileSize 继续，替换仍成功', async () => {
      aliOssService.headObjectSize.mockResolvedValue(null);

      const result = await runSuccess();

      expect(result.success).toBe(true);
      expect(getMaterialUpdatePayload()!.fileSize).toBe(250);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        TEMP_KEY,
      );
    });

    it('真实大小超限但 head 失败降级后不误判：仅当拿到真实值才比上限', async () => {
      // head 失败 → 按 body 继续，不被当成超限（降级不是拒绝）
      aliOssService.headObjectSize.mockRejectedValue(new Error('flaky'));

      const result = await runSuccess({ fileSize: pdfLimit + 1024 });

      expect(result.success).toBe(true);
      expect(wasOverwritten()).toBe(true);
    });
  });

  // ------------------------------------------------------------------
  // §4.3-3 replace-cancel
  // ------------------------------------------------------------------
  describe('replaceMaterialCancel：只清理该素材的替换临时对象', () => {
    it('tempKey 合法（该素材 replace-tmp 目录、同扩展名）→ 删除一次', async () => {
      const result = await service.replaceMaterialCancel(MID, USER, {
        tempKey: TEMP_KEY,
      } as any);

      expect(result.success).toBe(true);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledTimes(1);
      expect(cosMaterialOps.deleteMaterialObject).toHaveBeenCalledWith(
        TEMP_KEY,
      );
      expect(wasOverwritten()).toBe(false);
    });

    // 防恶意传任意 OSS key：tempKey 必须落在 `{userid}/uploadmaterial/.../replace-tmp/{materialId}-*`
    it.each([
      ['不是临时目录（就是原素材 key）', OBJECT_KEY],
      ['裸 OSS key（尝试删任意对象）', 'evil/secret.txt'],
      [
        '属于别的用户',
        `${OTHER_USER}/uploadmaterial/20260101/replace-tmp/${MID}-x.pdf`,
      ],
      [
        '属于别的素材',
        `${USER}/uploadmaterial/20260101/replace-tmp/22222222-2222-4222-8222-222222222222-x.pdf`,
      ],
      [
        '扩展名不一致（.png vs 目标 .pdf）',
        `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-x.png`,
      ],
      ['路径穿越', `${USER}/uploadmaterial/20260101/replace-tmp/../${MID}.pdf`],
    ])('%s → fail 且不删除任何对象', async (_name, tempKey) => {
      const result = await service.replaceMaterialCancel(MID, USER, {
        tempKey,
      } as any);

      expect(result.success).toBe(false);
      expect(cosMaterialOps.deleteMaterialObject).not.toHaveBeenCalled();
    });

    it('素材不属于当前用户 → fail 且不删除（不泄露越权删除能力）', async () => {
      materialRepository.findOne.mockResolvedValue(
        buildMaterial({ userid: OTHER_USER }),
      );

      const result = await service.replaceMaterialCancel(MID, USER, {
        tempKey: TEMP_KEY,
      } as any);

      expect(result.success).toBe(false);
      expect(cosMaterialOps.deleteMaterialObject).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------------------------
  // §4.1 GET /material/list 下发 shareUrl
  // ------------------------------------------------------------------
  describe('getMaterialList：列表项带 shareUrl（非 video），解析失败降级', () => {
    const buildQueryBuilder = (rows: Material[]) => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([rows, rows.length]),
      };
      materialRepository.createQueryBuilder.mockReturnValue(qb);
      return qb;
    };

    it('非 video 项 shareUrl = {origin}/material/{id}；video 项为空串（D1）', async () => {
      buildQueryBuilder([
        buildMaterial(),
        buildMaterial({
          materialId: '22222222-2222-4222-8222-222222222222',
          type: MaterialType.VIDEO,
          fileUrl: '',
        }),
      ]);

      const result = await service.getMaterialList(USER, {
        type: MaterialType.PDF,
      } as any);

      expect(viewUrlService.attachMaterialShareUrls).toHaveBeenCalledTimes(1);
      expect(viewUrlService.attachMaterialShareUrls.mock.calls[0][0]).toBe(USER);
      expect(result.list[0].shareUrl).toBe(
        `https://watch.52player.net/material/${MID}`,
      );
      expect(result.list[1].shareUrl).toBe('');
    });

    it('origin 解析异常不影响列表接口：shareUrl 降级为空串，列表仍返回', async () => {
      buildQueryBuilder([buildMaterial()]);
      viewUrlService.attachMaterialShareUrls.mockRejectedValue(
        new Error('origin boom'),
      );

      const result = await service.getMaterialList(USER, {
        type: MaterialType.PDF,
      } as any);

      expect(result.list).toHaveLength(1);
      expect(result.list[0].shareUrl).toBe('');
    });
  });

  // ------------------------------------------------------------------
  // §4.2 公开预览信息
  // ------------------------------------------------------------------
  describe('getMaterialPreviewInfo（免登录公开接口的数据源）', () => {
    it('返回预览页所需字段，fileUrl 用素材 CDN 域（下载按钮直指源文件）', async () => {
      const result = await service.getMaterialPreviewInfo(MID);

      expect(result.success).toBe(true);
      const data = result.data as Record<string, any>;

      expect(data.materialId).toBe(MID);
      expect(data.type).toBe(MaterialType.PDF);
      expect(data.title).toBe('原标题');
      expect(data.originalFilename).toBe('old.pdf');
      expect(data.fileSize).toBe(100);
      expect(data.mimeType).toBe('application/pdf');
      expect(data.userid).toBe(USER);
      expect(data.fileUrl).toBe(
        `https://${config.materialCdnDomain}/${OBJECT_KEY}`,
      );
      expect(data.fileUrl).not.toContain('cuplayer-material.oss-cn-shenzhen');
      // 页面本身就是 shareUrl，不再下发 shareUrl
      expect(data.shareUrl).toBeUndefined();
    });

    it.each([
      ['素材不存在', null],
      ['素材已删除', buildMaterial({ status: 'deleted' })],
      ['video 类型（预览页只服务 pdf/audio/image）', buildMaterial({ type: MaterialType.VIDEO })],
      ['未上传完成 preuploading（仅 status === success 可预览）', buildMaterial({ status: 'preuploading' })],
      ['上传失败 error（仅 status === success 可预览）', buildMaterial({ status: 'error' })],
    ])('%s → fail 且不下发素材数据（HTTP 层据此 404）', async (_name, material) => {
      materialRepository.findOne.mockResolvedValue(material);

      const result = await service.getMaterialPreviewInfo(MID);

      expect(result.success).toBe(false);
      expect(result.data ?? null).toBeNull();
    });
  });
});
