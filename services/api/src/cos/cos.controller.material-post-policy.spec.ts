import { TrialService } from '../trial/trial.service';
/**
 * WS6 验收契约测试 —— `GET /cos/get-material-post-policy` 的鉴权与路由（D22–D24 / §12.1）
 *
 * 对应 docs/execution-plan.md §12.7 验收点 1：
 *   需 manage token；带了 → 返回 host/dir/policy/signature/securityToken；
 *   type=video 或非法 type → 失败（本文件锁路由/鉴权/透传；非法 type 的业务面见 service spec）。
 * 单测层面：
 *   ① 该方法必须挂 `@UseGuards(ManageAuthGuard)`；
 *   ② ManageAuthGuard 在没有 / 有 x-auth-token 时的真实判定；
 *   ③ controller 把 `req.user.ccUserId` + `type` 透传给 cosService.getMaterialPostPolicy()。
 *
 * 与 CodingAgent 并行写出；产品已落地后本文件应保持绿。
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

describe('CosController get-material-post-policy（WS6 验收点 1）', () => {
  let controller: CosController;
  let cosServiceMock: { getMaterialPostPolicy: jest.Mock };

  beforeEach(async () => {
    cosServiceMock = { getMaterialPostPolicy: jest.fn() };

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
      .overrideGuard(ViewerAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get(CosController);
    jest.clearAllMocks();
  });

  it('注册为 GET cos/get-material-post-policy', () => {
    const handler = CosController.prototype.getMaterialPostPolicy;

    expect(handler).toBeDefined();
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      '/get-material-post-policy',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(PATH_METADATA, CosController)).toBe('cos');
  });

  it('必须挂 ManageAuthGuard（漏挂 = 任何人都能领素材桶上传凭证）', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      CosController.prototype.getMaterialPostPolicy,
    ) as unknown[] | undefined;

    expect(guards).toBeDefined();
    expect(guards).toContain(ManageAuthGuard);
  });

  it('透传 ccUserId + type 给 cosService.getMaterialPostPolicy()', async () => {
    const serviceResult = portResult.success('', {
      host: 'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
      dir: 'cc-user-1/uploadmaterial/20260915/',
      policy: 'base64-policy',
      signature: 'base64-signature',
      accessKeyId: 'sts-ak',
      securityToken: 'sts-token',
      expiration: new Date(Date.now() + 60_000).toISOString(),
      maxFileSize: 52428800,
    });
    cosServiceMock.getMaterialPostPolicy.mockResolvedValue(serviceResult);

    const req = { user: { ccUserId: 'cc-user-1', userid: 'user-1' } } as any;
    const query = { type: 'image' } as any;

    await expect(
      controller.getMaterialPostPolicy(req, query),
    ).resolves.toBe(serviceResult);
    expect(cosServiceMock.getMaterialPostPolicy).toHaveBeenCalledTimes(1);
    const args = cosServiceMock.getMaterialPostPolicy.mock.calls[0];
    expect(args[0]).toBe('cc-user-1');
    expect(args[1]).toBe('image');
    // WS7：落地后第三参 hasDate 默认 true（image 仍走带日期 dir）；未落地时仅两参也可
    if (args.length >= 3) {
      expect(args[2]).toBe(true);
    }
  });
});

describe('ManageAuthGuard 对 get-material-post-policy 的实际判定（WS6 验收点 1 的行为面）', () => {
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
