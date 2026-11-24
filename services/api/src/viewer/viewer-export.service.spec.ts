/**
 * PQYO-23196：导出 ACL + pipeline CSV 行为（D15/D16）。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { PassThrough, Readable } from 'stream';
import { ViewerController } from './viewer.controller';
import { ViewerService } from './viewer.service';
import { ViewerVideoLikeService } from './viewer-video-like.service';
import { VTagService } from './vtag.service';
import { WhitelistService } from '../video-column/whitelist.service';
import {
  REAL_NAME_ONLY_MAIN_ACCOUNT_MSG,
  REAL_NAME_ONLY_MAIN_EXPORT_MSG,
} from './viewer-real-name.helper';
import { RequestWithUser } from '../types/request';

function mainReq(): RequestWithUser {
  return {
    user: {
      userid: 'u1',
      ccUserId: 'cc',
      username: 'm',
      email: 'm@t.com',
      name: 'm',
      isAdministrator: true,
      webDomain: '',
      jwtType: 'manage',
    },
    token: 't',
  } as RequestWithUser;
}

function childReq(): RequestWithUser {
  const r = mainReq();
  (r.user as any).childuserid = 'child-1';
  return r;
}

async function collectPassThrough(
  write: (out: PassThrough) => Promise<void>,
): Promise<string> {
  const out = new PassThrough();
  const chunks: Buffer[] = [];
  out.on('data', (c) => chunks.push(Buffer.from(c)));
  const done = new Promise<string>((resolve, reject) => {
    out.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    out.on('error', reject);
  });
  try {
    await write(out);
  } catch (err) {
    // 避免 pipeline 失败时 out 'error' 再产生未处理的 done rejection
    void done.catch(() => undefined);
    throw err;
  }
  return done;
}

describe('Viewer export / ACL behavioral (D15/D16/D12)', () => {
  let controller: ViewerController;
  let viewerService: {
    createViewer: jest.Mock;
    updateViewerRealName: jest.Mock;
    exportViewerListCsv: jest.Mock;
    getViewerListExportFilename: jest.Mock;
  };

  beforeEach(async () => {
    viewerService = {
      createViewer: jest.fn(),
      updateViewerRealName: jest.fn(),
      exportViewerListCsv: jest.fn().mockResolvedValue(undefined),
      getViewerListExportFilename: jest
        .fn()
        .mockReturnValue('QRVidea_usuarios_20260101.csv'),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ViewerController],
      providers: [
        { provide: ViewerService, useValue: viewerService },
        {
          provide: ViewerVideoLikeService,
          useValue: { like: jest.fn(), getLikedVideos: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get(ViewerController);
  });

  it('D16：子账号 exportViewers → fail 文案，不调 export', async () => {
    const json = jest.fn();
    const res = { json, setHeader: jest.fn(), headersSent: false } as any;
    const req = { ...childReq() } as any;

    await controller.exportViewers({ page: 1, pageSize: 20 }, req, res);

    expect(json).toHaveBeenCalled();
    const body = json.mock.calls[0][0];
    expect(body.status).toBe('fail');
    expect(body.message).toBe(REAL_NAME_ONLY_MAIN_EXPORT_MSG);
    expect(viewerService.exportViewerListCsv).not.toHaveBeenCalled();
  });

  it('D12：子账号 updateViewer → fail 文案', async () => {
    const result = await controller.updateViewer(
      { viewerId: 'v1', realName: '张三' },
      childReq(),
    );
    expect(result.status).toBe('fail');
    expect(result.message).toBe(REAL_NAME_ONLY_MAIN_ACCOUNT_MSG);
    expect(viewerService.updateViewerRealName).not.toHaveBeenCalled();
  });

  it('D12：子账号 createViewer 带非空 realName → fail', async () => {
    const result = await controller.createViewer(
      { phone: '13800138000', realName: '张三' },
      childReq(),
    );
    expect(result.status).toBe('fail');
    expect(result.message).toBe(REAL_NAME_ONLY_MAIN_ACCOUNT_MSG);
    expect(viewerService.createViewer).not.toHaveBeenCalled();
  });

  it('D16：主账号 export 设 CSV 头并调用 exportViewerListCsv', async () => {
    const setHeader = jest.fn();
    const res = {
      setHeader,
      json: jest.fn(),
      headersSent: false,
      destroy: jest.fn(),
    } as any;
    const req = { ...mainReq() } as any;

    viewerService.exportViewerListCsv.mockImplementation(
      async (_q, _u, _out, onReady?: () => void) => {
        onReady?.();
      },
    );

    await controller.exportViewers({ page: 1, pageSize: 20 }, req, res);

    expect(viewerService.getViewerListExportFilename).toHaveBeenCalled();
    expect(viewerService.exportViewerListCsv).toHaveBeenCalledWith(
      { page: 1, pageSize: 20 }, 'u1', res, expect.any(Function),
    );
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/csv; charset=utf-8',
    );
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      "attachment; filename*=UTF-8''QRVidea_usuarios_20260101.csv",
    );
  });

  it('export 在写头前失败 → 500 JSON', async () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const res = {
      setHeader: jest.fn(),
      status,
      json,
      headersSent: false,
      destroy: jest.fn(),
    } as any;
    const req = { ...mainReq() } as any;

    viewerService.exportViewerListCsv.mockRejectedValue(
      new Error('db stream open failed'),
    );

    await controller.exportViewers({ page: 1, pageSize: 20 }, req, res);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalled();
    expect(json.mock.calls[0][0].message).toContain('db stream open failed');
    expect(res.setHeader).not.toHaveBeenCalled();
  });

  it('客户端断开 ERR_STREAM_PREMATURE_CLOSE → 静默返回', async () => {
    const res = {
      setHeader: jest.fn(),
      status: jest.fn(),
      json: jest.fn(),
      headersSent: true,
      destroy: jest.fn(),
    } as any;
    const req = { ...mainReq() } as any;
    const err = new Error('premature') as NodeJS.ErrnoException;
    err.code = 'ERR_STREAM_PREMATURE_CLOSE';
    viewerService.exportViewerListCsv.mockRejectedValue(err);

    await controller.exportViewers({ page: 1, pageSize: 20 }, req, res);

    expect(res.status).not.toHaveBeenCalled();
    expect(res.destroy).not.toHaveBeenCalled();
  });
});

describe('exportViewerListCsv CSV content (D15)', () => {
  let service: ViewerService;
  let mockQueryBuilder: any;
  let mockManager: any;

  beforeEach(async () => {
    mockQueryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      stream: jest.fn(),
    };
    mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };
    const mockDataSource = {
      manager: mockManager,
      transaction: jest.fn(),
    } as unknown as DataSource;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewerService,
        { provide: getDataSourceToken('default'), useValue: mockDataSource },
        { provide: JwtService, useValue: { sign: jest.fn() } },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: { set: jest.fn(), get: jest.fn() },
        },
        { provide: VTagService, useValue: { getViewerTags: jest.fn() } },
        { provide: WhitelistService, useValue: {} },
      ],
    }).compile();

    service = module.get(ViewerService);
  });

  it('产出 UTF-8 BOM + 表头含用户姓名 + 数据行（含转义/回落字段）', async () => {
    const rows = [
      {
        phone: '13800138000',
        nickname: '昵称,甲',
        realName: '姓名甲',
        tagNames: '标签1,标签2',
      },
      {
        viewer_phone: '13900139000',
        viewer_nickname: '乙',
        viewerToUser_realName: '姓名乙',
        tagNames: '',
      },
    ];
    const dbStream = Readable.from(rows, { objectMode: true });
    mockQueryBuilder.stream.mockResolvedValue(dbStream);

    const text = await collectPassThrough((out) =>
      service.exportViewerListCsv({ page: 1, pageSize: 20 } as any, 'u1', out),
    );

    expect(service.getViewerListExportFilename()).toMatch(/^QRVidea_usuarios_\d{8}\.csv$/);
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text.split(/\r?\n/)[0]).toBe('\uFEFFTeléfono,Alias,Nombre,Etiquetas');
    expect(text).toContain('13800138000');
    expect(text).toContain('姓名甲');
    expect(text).toContain('标签1,标签2');
    expect(text).toContain('13900139000');
    expect(text).toContain('姓名乙');
    // csv-stringify 会对含逗号字段加引号
    expect(text).toMatch(/"昵称,甲"|昵称,甲/);
  });

  it.each(['=', '+', '-', '@', '\t', '\r', '＝', '＋', '－', '＠'])(
    'escapes spreadsheet formula prefix %j in all four exported fields',
    async (prefix) => {
      const value = `${prefix}1+1`;
      mockQueryBuilder.stream.mockResolvedValue(Readable.from([
        { phone: value, nickname: value, realName: value, tagNames: value },
      ]));
      const text = await collectPassThrough((out) =>
        service.exportViewerListCsv({ page: 1, pageSize: 20 } as any, 'u1', out),
      );
      expect(text.split(`'${value}`)).toHaveLength(5);
    },
  );

  it('preserves Spanish names, phone numbers, quotes and commas without changing stored content', async () => {
    const row = { phone: '5512345678', nickname: 'María, "M"', realName: 'José Núñez', tagNames: 'México' };
    mockQueryBuilder.stream.mockResolvedValue(Readable.from([row]));
    const text = await collectPassThrough((out) =>
      service.exportViewerListCsv({ page: 1, pageSize: 20 } as any, 'u1', out),
    );
    expect(text).toContain('5512345678,"María, ""M""",José Núñez,México');
    expect(row.nickname).toBe('María, "M"');
  });

  it('keeps account and tag scope, parameterized search and unpaginated export', async () => {
    mockQueryBuilder.getQuery = jest.fn().mockReturnValue('SELECT viewerToTag.viewerId FROM viewer_to_tag');
    mockQueryBuilder.getParameters = jest.fn().mockReturnValue({ tagIds: ['tag-1', 'tag-2'], userId: 'owner-1' });
    mockQueryBuilder.stream.mockResolvedValue(Readable.from([]));
    await collectPassThrough((out) => service.exportViewerListCsv({
      page: 3, pageSize: 1, nickname: "' OR 1=1 --", tagIds: 'tag-1, tag-2',
    }, 'owner-1', out));
    expect(mockQueryBuilder.where).toHaveBeenCalledWith('viewerToUser.userId = :userId', { userId: 'owner-1' });
    expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('viewerToTag.operatorId = :userId', { userId: 'owner-1' });
    expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(expect.stringContaining(':nickname'), { nickname: "%' OR 1=1 --%" });
    expect(mockQueryBuilder.setParameters).toHaveBeenCalledWith({ tagIds: ['tag-1', 'tag-2'], userId: 'owner-1' });
  });

  it('DB stream 报错 → Promise reject', async () => {
    const dbStream = new Readable({
      objectMode: true,
      read() {
        /* open until destroyed */
      },
    });
    dbStream.on('error', () => undefined);
    mockQueryBuilder.stream.mockResolvedValue(dbStream);

    const pending = collectPassThrough((out) =>
      service.exportViewerListCsv({ page: 1, pageSize: 20 } as any, 'u1', out),
    );
    await new Promise((r) => setImmediate(r));
    dbStream.destroy(new Error('db boom'));
    await expect(pending).rejects.toThrow(/db boom/);
  });

  it('输出流销毁（模拟客户端断开）→ DB stream 被 destroy', async () => {
    const dbStream = new Readable({
      objectMode: true,
      read() {
        /* keep open */
      },
    });
    dbStream.on('error', () => undefined);
    const destroySpy = jest.spyOn(dbStream, 'destroy');
    mockQueryBuilder.stream.mockResolvedValue(dbStream);

    const out = new PassThrough();
    out.on('error', () => undefined);
    const run = service.exportViewerListCsv(
      { page: 1, pageSize: 20 } as any,
      'u1',
      out,
    );
    // 等 pipeline 挂上后再断客户端
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    out.destroy(new Error('client gone'));
    await expect(run).rejects.toBeTruthy();
    expect(destroySpy).toHaveBeenCalled();
  });

  it('queryBuilder.stream() 打开失败 → reject（写头前）', async () => {
    mockQueryBuilder.stream.mockRejectedValue(new Error('cannot open'));
    const onReady = jest.fn();
    await expect(
      service.exportViewerListCsv(
        { page: 1, pageSize: 20 } as any,
        'u1',
        new PassThrough(),
        onReady,
      ),
    ).rejects.toThrow(/cannot open/);
    expect(onReady).not.toHaveBeenCalled();
  });
});
