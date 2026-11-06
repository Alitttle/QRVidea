jest.mock('../common/decorators/redisCache', () => {
  const actual = jest.requireActual('../common/decorators/redisCache');
  return {
    ...actual,
    deleteRedisCache: jest.fn().mockResolvedValue(1),
  };
});

/**
 * PQYO-23196：白名单导入姓名行为（D5/D10/D11/D15/D19）。
 *
 * F1 回归：导入预检查重必须排除「本行手机号对应的 viewer」（D5 覆盖语义）——
 * 同手机号自身已有同名属幂等 no-op，不算冲突；排除后与「其它用户」重名仍整批失败（D8/D10）。
 * 否则「导出 CSV 原样回导 / 只改标签不改姓名回导」会被误判成自身重名而整批失败。
 *
 * F2 回归：严禁词校验不得逐名串行 await 外部 HTTP，而是按批次（≤200 个姓名）
 * 逗号拼接后一次调用、批次间受限并发（≤5）；库查重也改为一次批量 find。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { WhitelistService } from './whitelist.service';
import { ViewerService } from '../viewer/viewer.service';
import { VTagService } from '../viewer/vtag.service';
import { CensorService } from '../censor/censor.service';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { REAL_NAME_ONLY_MAIN_ACCOUNT_MSG } from '../viewer/viewer-real-name.helper';
import { UserForToken } from '../types/request';
import { WhitelistController } from './whitelist.controller';

function mainOp(): UserForToken {
  return {
    userid: 'u1',
    ccUserId: 'cc',
    username: 'm',
    email: 'm@t.com',
    name: 'm',
    isAdministrator: true,
    webDomain: '',
    jwtType: 'manage',
  };
}

function childOp(): UserForToken {
  return { ...mainOp(), childuserid: 'c1', childEmail: 'c@t.com' };
}

/** 库内 `viewer_to_user` 行（用内存表忠实执行查重/探号） */
type VtuRow = {
  id?: string;
  viewerId: string;
  userId: string;
  realName: string;
  nameIndex?: number;
};

const idOf = (row: VtuRow) => row.id ?? `link-${row.viewerId}`;

let viewers: Viewer[] = [];
let vtuRows: VtuRow[] = [];
let saveSeq = 0;

function viewer(id: string, phone: string, nickname = ''): Viewer {
  return { id, phone, nickname } as Viewer;
}

/** 兼容 TypeORM `In([...])` / 数组 / 单值 三种条件形态 */
function extractInValues(cond: unknown): string[] | null {
  if (Array.isArray(cond)) {
    return cond as string[];
  }
  if (typeof cond === 'string') {
    return [cond];
  }
  const value = (cond as { _value?: unknown } | null)?._value;
  if (Array.isArray(value)) {
    return value as string[];
  }
  return null;
}

describe('WhitelistService realName behavioral', () => {
  let service: WhitelistService;
  let mockManager: any;
  let mockCensor: { checkDefaultBadword: jest.Mock };
  let mockViewerService: { associateViewerToUser: jest.Mock };
  let mockVTag: { addTagToViewer: jest.Mock };

  beforeEach(async () => {
    viewers = [];
    vtuRows = [];
    saveSeq = 0;

    mockManager = {
      // 逐行按手机号取 viewer（CodingAgent 若在预检里逐行解析 viewerId 走这条）
      findOne: jest.fn(async (entity: unknown, options?: any) => {
        if (entity === Viewer) {
          const phone = options?.where?.phone;
          if (typeof phone === 'string') {
            return viewers.find((v) => v.phone === phone) ?? null;
          }
          return null;
        }
        return null;
      }),
      // 批量按手机号取 viewer（计划 §4.1.2 `find(Viewer, { phone: In(phones) })`）
      // 批量按姓名取 viewer_to_user（F2：一次查重替代逐行 findDuplicateRealName）
      find: jest.fn(async (entity: unknown, options?: any) => {
        if (entity === Viewer) {
          const phones = extractInValues(options?.where?.phone);
          if (!phones) {
            return [...viewers];
          }
          return viewers.filter((v) => phones.includes(v.phone));
        }
        if (entity === ViewerToUser) {
          const names = extractInValues(options?.where?.realName);
          const whereUserId = options?.where?.userId;
          return vtuRows
            .filter(
              (row) => whereUserId === undefined || row.userId === whereUserId,
            )
            .filter((row) => !names || names.includes(row.realName))
            .map((row) => ({ ...row }));
        }
        return [];
      }),
      create: jest.fn((_e: any, row: any) => row),
      save: jest.fn(async (_e: any, row: any) => ({
        ...row,
        id: row.id || `v-${++saveSeq}`,
      })),
      update: jest.fn(async (entity: any, criteria: any, patch: any) => {
        if (entity !== ViewerToUser) {
          return;
        }
        let row = vtuRows.find(
          (r) =>
            (criteria.id === undefined || idOf(r) === criteria.id) &&
            (criteria.viewerId === undefined ||
              r.viewerId === criteria.viewerId) &&
            (criteria.userId === undefined || r.userId === criteria.userId),
        );
        if (!row) {
          row = {
            id: criteria.id ?? `link-${criteria.viewerId}`,
            viewerId: criteria.viewerId ?? '',
            userId: criteria.userId ?? '',
            realName: '',
            nameIndex: 1,
          };
          vtuRows.push(row);
        }
        Object.assign(row, patch);
      }),
      // resolveUniqueRealName 用的 QueryBuilder：base 行查询 / 探空号
      createQueryBuilder: jest.fn(() => {
        const params: Record<string, unknown> = {};
        const qb: any = {
          select: jest.fn(() => qb),
          where: jest.fn((_sql: string, p: Record<string, unknown>) => {
            Object.assign(params, p);
            return qb;
          }),
          andWhere: jest.fn((_sql: string, p: Record<string, unknown>) => {
            Object.assign(params, p);
            return qb;
          }),
          getOne: jest.fn(async () => {
            const userId = params.userId as string | undefined;
            const name = (params.desired ?? params.candidate) as
              | string
              | undefined;
            const exclude = params.excludeViewerId as string | undefined;
            const row = vtuRows.find(
              (r) =>
                r.userId === userId &&
                r.realName === name &&
                r.viewerId !== exclude,
            );
            return row ? { ...row, id: idOf(row) } : null;
          }),
        };
        return qb;
      }),
    };
    mockCensor = {
      checkDefaultBadword: jest.fn().mockResolvedValue({ ok: true }),
    };
    mockViewerService = {
      associateViewerToUser: jest.fn().mockResolvedValue({}),
    };
    mockVTag = {
      addTagToViewer: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WhitelistService,
        {
          provide: getDataSourceToken('default'),
          useValue: { manager: mockManager },
        },
        { provide: ViewerService, useValue: mockViewerService },
        { provide: VTagService, useValue: mockVTag },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: { set: jest.fn(), get: jest.fn() },
        },
        { provide: JwtService, useValue: { sign: jest.fn() } },
        { provide: CensorService, useValue: mockCensor },
      ],
    }).compile();

    service = module.get(WhitelistService);
  });

  it('D19：子账号导入含姓名 → 整批失败，零写入', async () => {
    const result = await service.importWhitelist(
      {
        items: [
          { phone: '13800138001', nickname: 'a', realName: '张三' },
          { phone: '13800138002', nickname: 'b' },
        ],
      },
      'u1',
      childOp(),
    );
    expect(result.status).toBe('fail');
    expect(result.message).toBe(REAL_NAME_ONLY_MAIN_ACCOUNT_MSG);
    expect(result.data?.successCount).toBe(0);
    expect(mockManager.findOne).not.toHaveBeenCalled();
  });

  it('D10：表内互重姓名 → 自动加数字（同名、同名1）', async () => {
    const result = await service.importWhitelist(
      {
        items: [
          { phone: '13800138001', realName: '同名' },
          { phone: '13800138002', realName: '同名' },
        ],
      },
      'u1',
      mainOp(),
    );
    expect(result.status).toBe('success');
    expect(result.data?.successCount).toBe(2);
    expect(mockManager.update).toHaveBeenCalledWith(
      ViewerToUser,
      { viewerId: expect.any(String), userId: 'u1' },
      { realName: '同名' },
    );
    expect(mockManager.update).toHaveBeenCalledWith(
      ViewerToUser,
      { viewerId: expect.any(String), userId: 'u1' },
      { realName: '同名2' },
    );
  });

  it('D10：严禁词 → 整批失败', async () => {
    mockCensor.checkDefaultBadword.mockResolvedValue({
      ok: false,
      message: '内容命中系统严禁词：坏',
      badwords: ['坏'],
    });
    const result = await service.importWhitelist(
      { items: [{ phone: '13800138001', realName: '坏名' }] },
      'u1',
      mainOp(),
    );
    expect(result.status).toBe('fail');
    expect(result.data?.successCount).toBe(0);
  });

  it('D5：已有关联且姓名有值 → update realName；留空不 update', async () => {
    mockManager.findOne.mockResolvedValue({
      id: 'v1',
      phone: '13800138001',
      nickname: 'n',
    } as Viewer);

    await service.importWhitelist(
      { items: [{ phone: '13800138001', realName: '覆盖名' }] },
      'u1',
      mainOp(),
    );
    expect(mockManager.update).toHaveBeenCalledWith(
      ViewerToUser,
      { viewerId: 'v1', userId: 'u1' },
      { realName: '覆盖名' },
    );

    mockManager.update.mockClear();
    await service.importWhitelist(
      { items: [{ phone: '13800138001', realName: '' }] },
      'u1',
      mainOp(),
    );
    expect(mockManager.update).not.toHaveBeenCalled();
  });

  describe('F1：预检查重排除本行手机号对应的 viewer', () => {
    it('F1-1 原样回导幂等：同手机号 + 姓名与该 viewer 已有的 real_name 相同 → success 且 update（D5 覆盖）', async () => {
      viewers = [viewer('v1', '13800138001', 'n')];
      vtuRows = [{ viewerId: 'v1', userId: 'u1', realName: '张三' }];

      const result = await service.importWhitelist(
        {
          items: [{ phone: '13800138001', nickname: 'n', realName: '张三' }],
        },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(result.data?.successCount).toBe(1);
      expect(result.data?.failedCount).toBe(0);
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: 'v1', userId: 'u1' },
        { realName: '张三' },
      );
    });

    it('F1-2 改标签不改姓名回导：同手机号 + 姓名不变、只带标签 → success（D15 回导闭环）', async () => {
      viewers = [viewer('v1', '13800138001', '旧昵称')];
      vtuRows = [{ viewerId: 'v1', userId: 'u1', realName: '张三' }];

      const result = await service.importWhitelist(
        {
          items: [
            {
              phone: '13800138001',
              nickname: '新昵称',
              realName: '张三',
              tags: '标签A,标签B',
            },
          ],
        },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(result.data?.successCount).toBe(1);
      expect(mockVTag.addTagToViewer).toHaveBeenCalled();
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: 'v1', userId: 'u1' },
        { realName: '张三' },
      );
    });

    it('F1-3 与其它 viewer 重名 → 自动加数字（张三 → 张三1）', async () => {
      // 本行手机号对应 v1（姓名「李四」）；v2（不同手机号）已有「张三」
      viewers = [
        viewer('v1', '13800138001', 'n1'),
        viewer('v2', '13800138002', 'n2'),
      ];
      vtuRows = [
        { viewerId: 'v1', userId: 'u1', realName: '李四' },
        { viewerId: 'v2', userId: 'u1', realName: '张三' },
      ];

      const result = await service.importWhitelist(
        { items: [{ phone: '13800138001', realName: '张三' }] },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(result.data?.successCount).toBe(1);
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: 'v1', userId: 'u1' },
        { realName: '张三2' },
      );
    });

    it('F1-4 新手机号 + 姓名与库中其它用户重复 → 自动加数字', async () => {
      // 库中只有 v9 持有「张三」；导入行手机号 13800138099 在 viewer 表不存在
      viewers = [viewer('v9', '13900139000', 'other')];
      vtuRows = [{ viewerId: 'v9', userId: 'u1', realName: '张三' }];

      const result = await service.importWhitelist(
        { items: [{ phone: '13800138099', realName: '张三' }] },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(result.data?.successCount).toBe(1);
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: expect.any(String), userId: 'u1' },
        { realName: '张三2' },
      );
    });

    it('F1-5 重名自动加数字并回写 base 行计数器（D8 唯一性）', async () => {
      // v2 已有「张三」（水位 1）
      viewers = [viewer('v2', '13800138002', 'n')];
      vtuRows = [
        { viewerId: 'v2', userId: 'u1', realName: '张三', nameIndex: 1 },
      ];

      const result = await service.importWhitelist(
        { items: [{ phone: '13800138099', realName: '张三' }] },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: expect.any(String), userId: 'u1' },
        { realName: '张三2' },
      );
      // base 行计数器回写为 2
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { id: 'link-v2' },
        { nameIndex: 2 },
      );
    });
  });

  describe('F2：严禁词按批拼接 + 批次受限并发', () => {
    /** 生成长度合法、彼此不同的测试行 */
    function uniqueItems(count: number) {
      return Array.from({ length: count }, (_, i) => ({
        phone: `138${String(i).padStart(8, '0')}`,
        realName: `姓名${i}`,
      }));
    }

    it('F2-1 450 个姓名 → 3 批（200/200/50），批次间并发 >1 且 ≤5', async () => {
      let inFlight = 0;
      let maxInFlight = 0;
      mockCensor.checkDefaultBadword.mockImplementation(async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        return { ok: true };
      });

      const result = await service.importWhitelist(
        { items: uniqueItems(450) },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(mockCensor.checkDefaultBadword).toHaveBeenCalledTimes(3);
      for (const call of mockCensor.checkDefaultBadword.mock.calls) {
        const names = String(call[0]).split(',');
        expect(names.length).toBeLessThanOrEqual(200);
      }
      // 串行实现 maxInFlight 恒为 1
      expect(maxInFlight).toBeGreaterThan(1);
      expect(maxInFlight).toBeLessThanOrEqual(5);
    });

    it('F2-2 姓名逗号拼接后一次外呼；命中即整批失败且 message 含命中词、零写入', async () => {
      mockCensor.checkDefaultBadword.mockResolvedValue({
        ok: false,
        message: '内容命中系统严禁词：坏',
        badwords: ['坏'],
      });

      const result = await service.importWhitelist(
        {
          items: [
            { phone: '13800138001', realName: '张三' },
            { phone: '13800138002', realName: '李四' },
          ],
        },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('fail');
      expect(result.message).toContain('坏');
      expect(result.data?.successCount).toBe(0);
      expect(mockCensor.checkDefaultBadword).toHaveBeenCalledTimes(1);
      expect(mockCensor.checkDefaultBadword).toHaveBeenCalledWith('张三,李四');
      expect(mockManager.save).not.toHaveBeenCalled();
      expect(mockManager.update).not.toHaveBeenCalled();
    });

    it('F2-3 表内重复姓名只外呼一次（去重后校验），且自动加数字', async () => {
      const result = await service.importWhitelist(
        {
          items: [
            { phone: '13800138001', realName: '同名' },
            { phone: '13800138002', realName: '同名' },
          ],
        },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(mockCensor.checkDefaultBadword).toHaveBeenCalledTimes(1);
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: expect.any(String), userId: 'u1' },
        { realName: '同名2' },
      );
    });

    it('F2-4 库内重名也照常做严禁词校验（随后自动加数字）', async () => {
      viewers = [viewer('v9', '13900139000', 'other')];
      vtuRows = [{ viewerId: 'v9', userId: 'u1', realName: '张三' }];

      const result = await service.importWhitelist(
        { items: [{ phone: '13800138099', realName: '张三' }] },
        'u1',
        mainOp(),
      );

      expect(result.status).toBe('success');
      expect(mockCensor.checkDefaultBadword).toHaveBeenCalledTimes(1);
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { viewerId: expect.any(String), userId: 'u1' },
        { realName: '张三2' },
      );
    });
  });
});

describe('WhitelistController downloadFailed headers (D11)', () => {
  it('导出失败表含 用户姓名 列且写入 realName 值', async () => {
    const XLSX = await import('xlsx');
    const { WhitelistController } = await import('./whitelist.controller');
    const redis = {
      get: jest.fn().mockResolvedValue(
        JSON.stringify([
          {
            phone: '13800138000',
            nickname: '昵',
            realName: '姓名甲',
            tags: 't1',
          },
        ]),
      ),
    };
    const ctrl = new WhitelistController({} as any, redis as any);
    let sent: Buffer | undefined;
    const res = {
      setHeader: jest.fn(),
      send: jest.fn((buf: Buffer) => {
        sent = buf;
      }),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as any;

    await ctrl.downloadFailedWhitelist('download-id-12345678', res);

    expect(sent).toBeDefined();
    const wb = XLSX.read(sent, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as string[][];
    expect(rows[0]).toEqual(['手机号码', '昵称', '用户姓名', '标签']);
    expect(rows[1][2]).toBe('姓名甲');
  });
});
