/**
 * PQYO-22908 需求3：专栏防录屏 HTTP 契约验收测试（supertest 级，无 DB / Redis 真连）。
 *
 * 契约来源：docs/execution-plan.md §2.2（create/update 接收 antiRecord）
 * / §2.3（GET :rid/videos 视频项 antiRecordEnabled；GET :rid/anti-record-identity
 * 需 ViewerAuthGuard + 返回 { displayName, phoneLast4 }）。
 *
 * 关键点：
 * - main.ts 全局 ValidationPipe 开了 whitelist + forbidNonWhitelisted：
 *   DTO 未声明 antiRecord 时带该字段的请求直接 400；嵌套对象里的未知键同样 400。
 * - 预取接口缺 x-auth-token → 401（ViewerAuthGuard 真跑，redis 走 mock）。
 *
 * 注意：§2.2「GET :rid 回显完整 antiRecord」与 §2.3「同路由只下发
 * { enabled, contentType }」在单一公开路由上互斥（计划缺口，已报主代理）。
 * 本文件不在 HTTP 层断言二者其一，投影契约见 anti-record-config.dto.spec.ts /
 * video-column-anti-record.service.spec.ts 的 toWatchAntiRecordView 用例。
 *
 * 实现落地前为红。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { VideoColumnController } from './video-column.controller';
import { VideoColumnService } from './video-column.service';
import { ColumnFormTemplateService } from './column-form-template.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { ViewerService } from '../viewer/viewer.service';
import { portResult } from '../common/common';

const IDENTITY_PARTS = { displayName: '张三', phoneLast4: '5678' };

describe('VideoColumn anti-record HTTP contract (PQYO-22908 需求3)', () => {
  let app: INestApplication;
  let createMock: jest.Mock;
  let updateMock: jest.Mock;
  let findOneMock: jest.Mock;
  let getVideosMock: jest.Mock;
  let identityMock: jest.Mock;

  const redisMock = {
    get: jest.fn(),
    expire: jest.fn(),
  };

  beforeAll(async () => {
    createMock = jest.fn();
    updateMock = jest.fn();
    findOneMock = jest.fn();
    getVideosMock = jest.fn();
    identityMock = jest
      .fn()
      .mockResolvedValue(IDENTITY_PARTS);

    // 预取接口的 service 方法名由实现定：未显式 mock 的方法一律落到 identityMock
    // 注意：'then' 与 symbol 必须返回 undefined，否则 Nest await 注入时把 Proxy 当
    // thenable 永不 settle，整组测试挂起。
    const serviceMock = new Proxy(
      {
        create: createMock,
        update: updateMock,
        findOne: findOneMock,
        getVideosByRid: getVideosMock,
      } as Record<string, unknown>,
      {
        get(target, prop) {
          if (prop === 'then' || typeof prop === 'symbol') {
            return undefined;
          }
          if (typeof prop === 'string' && prop in target) {
            return target[prop];
          }
          return identityMock;
        },
      },
    );

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [VideoColumnController],
      providers: [
        { provide: VideoColumnService, useValue: serviceMock },
        {
          provide: ColumnFormTemplateService,
          useValue: {
            getViewerFormStatus: jest.fn(),
            submitViewerForm: jest.fn(),
          },
        },
        { provide: 'default_IORedisModuleConnectionToken', useValue: redisMock },
        {
          provide: ViewerService,
          useValue: { checkIfBlocked: jest.fn().mockResolvedValue(false) },
        },
      ],
    })
      .overrideGuard(ManageAuthGuard)
      .useValue({
        canActivate: (ctx: any) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { userid: 'test-user', username: 'test-user' };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    createMock.mockReset();
    updateMock.mockReset();
    findOneMock.mockReset();
    getVideosMock.mockReset();
    identityMock.mockClear();
    redisMock.get.mockReset();
    redisMock.expire.mockReset();
    createMock.mockResolvedValue(
      portResult.success('创建专栏成功', { videoColumn: { columnId: 1 } }),
    );
    updateMock.mockResolvedValue(
      portResult.success('更新专栏成功', { videoColumn: { columnId: 1 } }),
    );
  });

  const baseCreateBody = () => ({
    columnName: '测试专栏',
    coverUrl: 'https://img.example.com/a.png',
  });

  const COLUMN_CONFIG = {
    enabled: true,
    type: 'marquee',
    marqueeType: 'nicknamePhone',
    marqueeFontSize: 22,
    marqueeOpacity: 80,
  };

  it('POST /video-column/create 接受 antiRecord 并透传给 service', async () => {
    const res = await request(app.getHttpServer())
      .post('/video-column/create')
      .send({ ...baseCreateBody(), antiRecord: COLUMN_CONFIG })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(createMock).toHaveBeenCalledTimes(1);
    const dto = createMock.mock.calls[0][0];
    expect(dto.antiRecord).toMatchObject(COLUMN_CONFIG);
  });

  it('POST /video-column/create 不传 antiRecord 也合法（D5 默认关闭）', async () => {
    await request(app.getHttpServer())
      .post('/video-column/create')
      .send(baseCreateBody())
      .expect(201);
    expect(createMock.mock.calls[0][0].antiRecord).toBeUndefined();
  });

  it('POST /video-column/create 拒绝 antiRecord 嵌套未知键（400，forbidNonWhitelisted）', async () => {
    await request(app.getHttpServer())
      .post('/video-column/create')
      .send({
        ...baseCreateBody(),
        antiRecord: { ...COLUMN_CONFIG, hackerField: 'x' },
      })
      .expect(400);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('POST /video-column/:id/update 透传 antiRecord（含显式关闭）', async () => {
    await request(app.getHttpServer())
      .post('/video-column/1/update')
      .send({ antiRecord: { enabled: false } })
      .expect(201);
    const [id, dto] = updateMock.mock.calls[0];
    expect(id).toBe(1);
    expect(dto.antiRecord).toEqual({ enabled: false });
  });

  it('GET /video-column/:rid 公开观看端：antiRecord 只下发 { enabled, contentType }（§2.3）', async () => {
    findOneMock.mockResolvedValue(
      portResult.success('获取专栏详情成功', {
        columnId: 1,
        rid: 'abcd1234',
        antiRecord: COLUMN_CONFIG,
      }),
    );

    const res = await request(app.getHttpServer())
      .get('/video-column/abcd1234')
      .expect(200);

    expect(Object.keys(res.body.data.antiRecord).sort()).toEqual([
      'contentType',
      'enabled',
    ]);
    expect(res.body.data.antiRecord).toEqual({
      enabled: true,
      contentType: 'nicknamePhone',
    });
  });

  it('GET /video-column/:rid 带 manage token：回显完整 antiRecord（§2.2）', async () => {
    redisMock.get.mockResolvedValue(
      JSON.stringify({
        userid: 'test-user',
        ccUserId: 'cc-1',
        jwtType: 'manage',
      }),
    );
    findOneMock.mockResolvedValue(
      portResult.success('获取专栏详情成功', {
        columnId: 1,
        rid: 'abcd1234',
        antiRecord: COLUMN_CONFIG,
      }),
    );

    const res = await request(app.getHttpServer())
      .get('/video-column/abcd1234')
      .set('x-auth-token', 'manage-token-1')
      .expect(200);

    expect(res.body.data.antiRecord).toMatchObject(COLUMN_CONFIG);
  });

  it('GET /video-column/:rid/videos 视频项带 antiRecordEnabled', async () => {
    // controller 会再包 portResult 信封，service mock 返裸数据
    getVideosMock.mockResolvedValue({
      list: [
        { videoPoolId: 'v1', title: 'a', antiRecordEnabled: true },
        { videoPoolId: 'v2', title: 'b', antiRecordEnabled: false },
      ],
      total: 2,
      page: 1,
      pageSize: 10,
    });

    const res = await request(app.getHttpServer())
      .get('/video-column/abcd1234/videos')
      .expect(200);

    expect(res.body.data.list.map((v: any) => v.antiRecordEnabled)).toEqual([
      true,
      false,
    ]);
  });

  describe('GET /video-column/:rid/anti-record-identity (D3 预取)', () => {
    it('缺 x-auth-token → 401（ViewerAuthGuard）', async () => {
      await request(app.getHttpServer())
        .get('/video-column/abcd1234/anti-record-identity')
        .expect(401);
      expect(identityMock).not.toHaveBeenCalled();
    });

    it('带 token → 200 且返回 displayName + phoneLast4（D21）', async () => {
      redisMock.get.mockResolvedValue(
        JSON.stringify({ id: 'viewer-1', nickname: '张三', jwtType: 'viewer' }),
      );

      const res = await request(app.getHttpServer())
        .get('/video-column/abcd1234/anti-record-identity')
        .set('x-auth-token', 'token-1')
        .expect(200);

      expect(identityMock).toHaveBeenCalled();
      expect(JSON.stringify(res.body)).toContain(IDENTITY_PARTS.displayName);
      expect(JSON.stringify(res.body)).toContain(IDENTITY_PARTS.phoneLast4);
    });
  });

  // ViewerAuthGuard 行为断言已在上方 describe('GET /video-column/:rid/anti-record-identity')
  // 的「缺 x-auth-token → 401」用例覆盖；仓内约定 @UseGuards 在 @Get 之后，
  // 源码窗口扫描永远扫不到，故删除脆弱的源码断言。
});
