import { TrialService } from '../trial/trial.service';
/**
 * WS2 验收契约测试 —— `GET /cos/get-post-policy` 的鉴权与路由（D3 / D7）
 *
 * 对应 docs/execution-plan.md §2.3 验收点 1：
 *   未带 manage token → 401/403；带了 → 返回 policy/signature/securityToken/host/dir。
 * 单测层面用「路由元数据 + 真实 ManageAuthGuard 行为」两件事来锁死这条：
 *   ① 该方法必须挂 `@UseGuards(ManageAuthGuard)`（元数据断言，防止漏挂导致无鉴权签发上传凭证）；
 *   ② ManageAuthGuard 在没有 / 有 x-auth-token 时的真实判定结果；
 *   ③ controller 只透传给 cosService.getPostPolicy()。
 */
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, RequestMethod } from '@nestjs/common';
import { CosController } from './cos.controller';
import { CosService } from './cos.service';
import { VideoColumnService } from '../video-column/video-column.service';
import { ColumnFormTemplateService } from '../video-column/column-form-template.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { portResult } from '../common/common';

const PATH_METADATA = 'path';
const METHOD_METADATA = 'method';
const GUARDS_METADATA = '__guards__';

describe('CosController get-post-policy（WS2 验收点 1）', () => {
  let controller: CosController;
  let cosServiceMock: { getPostPolicy: jest.Mock };

  beforeEach(async () => {
    cosServiceMock = { getPostPolicy: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CosController],
      providers: [
        { provide: TrialService, useValue: { isTrial: jest.fn().mockResolvedValue(false) } },
        { provide: CosService, useValue: cosServiceMock },
        { provide: VideoColumnService, useValue: { getUserIdByColumnRid: jest.fn() } },
        {
          provide: ColumnFormTemplateService,
          useValue: { getTemplateOwnerUserIdByTemplateId: jest.fn() },
        },
      ],
    })
      // CosController 的其它路由挂了 ViewerAuthGuard（依赖 ViewerService），
      // 不 override 整个 TestingModule 编译不过 —— 照抄 src/cos/cos.controller.spec.ts:41-43。
      .overrideGuard(ViewerAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get(CosController);
    jest.clearAllMocks();
  });

  it('注册为 GET cos/get-post-policy', () => {
    const handler = CosController.prototype.getPostPolicy;

    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('/get-post-policy');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(PATH_METADATA, CosController)).toBe('cos');
  });

  it('必须挂 ManageAuthGuard（漏挂 = 任何人都能领上传凭证）', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      CosController.prototype.getPostPolicy,
    ) as unknown[] | undefined;

    expect(guards).toBeDefined();
    expect(guards).toContain(ManageAuthGuard);
  });

  it('透传 cosService.getPostPolicy() 的结果', async () => {
    const serviceResult = portResult.success('', {
      host: 'https://polyvupload.oss-cn-shenzhen.aliyuncs.com',
      dir: 'uploadvideo/20260910/',
      policy: 'base64-policy',
      signature: 'base64-signature',
      accessKeyId: 'sts-ak',
      securityToken: 'sts-token',
      expiration: new Date(Date.now() + 60_000).toISOString(),
      maxFileSize: 524288000,
    });
    cosServiceMock.getPostPolicy.mockResolvedValue(serviceResult);

    await expect(controller.getPostPolicy()).resolves.toBe(serviceResult);
    expect(cosServiceMock.getPostPolicy).toHaveBeenCalledTimes(1);
  });
});

describe('ManageAuthGuard 对 get-post-policy 的实际判定（WS2 验收点 1 的行为面）', () => {
  const buildGuard = async (store: Map<string, string>) => {
    const redisMock = {
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      expire: jest.fn(async () => 1),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManageAuthGuard,
        { provide: 'default_IORedisModuleConnectionToken', useValue: redisMock },
      ],
    }).compile();
    return module.get(ManageAuthGuard);
  };

  const contextOf = (headers: Record<string, string>) => {
    const req = { headers } as any;
    return {
      req,
      context: { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext,
    };
  };

  it('未带 x-auth-token → 拒绝（401/403）', async () => {
    const guard = await buildGuard(new Map());
    const { context } = contextOf({});

    await expect(guard.canActivate(context)).resolves.toBe(false);
  });

  it('带了观众 token（jwtType != manage）→ 拒绝', async () => {
    const store = new Map<string, string>([
      ['viewer-token', JSON.stringify({ jwtType: 'viewer', userid: 'v1' })],
    ]);
    const guard = await buildGuard(store);
    const { context } = contextOf({ 'x-auth-token': 'viewer-token' });

    await expect(guard.canActivate(context)).resolves.toBe(false);
  });

  it('带了管理端 token → 放行，并把 user 挂到 req 上', async () => {
    const store = new Map<string, string>([
      [
        'manage-token',
        JSON.stringify({
          jwtType: 'manage',
          userid: 'user-1',
          ccUserId: 'cc-user-1',
          email: 'a@b.com',
        }),
      ],
    ]);
    const guard = await buildGuard(store);
    const { context, req } = contextOf({ 'x-auth-token': 'manage-token' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.user.userid).toBe('user-1');
    expect(req.user.ccUserId).toBe('cc-user-1');
  });
});
