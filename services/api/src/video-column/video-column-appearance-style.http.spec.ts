/**
 * PQYO-22908 需求1：外观风格字段 HTTP 契约验收测试（supertest 级，无 DB / Redis）。
 *
 * 契约来源：docs/execution-plan.md §1（管理端 POST /video-column/create、
 * POST /video-column/:id/update、GET /video-column/:rid 透传 appearanceStyle）
 * + main.ts 的全局 ValidationPipe（whitelist + forbidNonWhitelisted）。
 *
 * 关键点：全局 pipe 开了 forbidNonWhitelisted，DTO 未声明 appearanceStyle 时
 * 带该字段的创建/更新请求会直接 400 —— 本组用例锁死「字段已进入 DTO 白名单」。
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
import { portResult } from '../common/common';

describe('VideoColumn appearanceStyle HTTP contract (PQYO-22908)', () => {
  let app: INestApplication;
  const serviceMock = {
    create: jest.fn(),
    update: jest.fn(),
    findOne: jest.fn(),
  };

  beforeAll(async () => {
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
      .overrideGuard(ViewerAuthGuard)
      .useValue({
        canActivate: (ctx: any) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { id: 'viewer-1' };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    // 与 src/main.ts 保持一致的全局校验 pipe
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
    serviceMock.create.mockReset();
    serviceMock.update.mockReset();
    serviceMock.findOne.mockReset();
  });

  const baseCreateBody = () => ({
    columnName: '测试专栏',
    coverUrl: 'https://img.example.com/a.png',
  });

  it('POST /video-column/create 接受 appearanceStyle 并透传给 service', async () => {
    serviceMock.create.mockResolvedValue(
      portResult.success('创建专栏成功', { videoColumn: { columnId: 1 } }),
    );

    const res = await request(app.getHttpServer())
      .post('/video-column/create')
      .send({ ...baseCreateBody(), appearanceStyle: 'deepBlue' })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(serviceMock.create).toHaveBeenCalledTimes(1);
    const dto = serviceMock.create.mock.calls[0][0];
    expect(dto.appearanceStyle).toBe('deepBlue');
  });

  it('POST /video-column/create 不传 appearanceStyle 也合法（DTO 可选）', async () => {
    serviceMock.create.mockResolvedValue(
      portResult.success('创建专栏成功', { videoColumn: { columnId: 1 } }),
    );

    await request(app.getHttpServer())
      .post('/video-column/create')
      .send(baseCreateBody())
      .expect(201);

    const dto = serviceMock.create.mock.calls[0][0];
    expect(dto.appearanceStyle).toBeUndefined();
  });

  it('POST /video-column/create 拒绝枚举外的 appearanceStyle（400）', async () => {
    await request(app.getHttpServer())
      .post('/video-column/create')
      .send({ ...baseCreateBody(), appearanceStyle: 'purple' })
      .expect(400);
    expect(serviceMock.create).not.toHaveBeenCalled();
  });

  it('POST /video-column/:id/update 透传 appearanceStyle', async () => {
    serviceMock.update.mockResolvedValue(
      portResult.success('更新专栏成功', { videoColumn: { columnId: 1 } }),
    );

    await request(app.getHttpServer())
      .post('/video-column/1/update')
      .send({ appearanceStyle: 'gold' })
      .expect(201);

    expect(serviceMock.update).toHaveBeenCalledTimes(1);
    const [id, dto] = serviceMock.update.mock.calls[0];
    expect(id).toBe(1);
    expect(dto.appearanceStyle).toBe('gold');
  });

  it('GET /video-column/:rid 响应带出 appearanceStyle（观看端契约）', async () => {
    serviceMock.findOne.mockResolvedValue(
      portResult.success('获取专栏详情成功', {
        columnId: 1,
        rid: 'abcd1234',
        appearanceStyle: 'whiteSlide',
        videoCount: 0,
      }),
    );

    const res = await request(app.getHttpServer())
      .get('/video-column/abcd1234')
      .expect(200);

    expect(res.body.data).toBeDefined();
    expect(res.body.data.appearanceStyle).toBe('whiteSlide');
  });
});
