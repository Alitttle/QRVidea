import { TrialService } from '../trial/trial.service';
/**
 * WS7 验收契约测试 —— `GET /cos/get-material-post-policy` 的 html / hasDate 透传
 * （D40–D41 / §13.1 / §13.6 点 1）
 *
 * 对应 docs/execution-plan.md §13.6 验收点 1：
 *   GET ?type=html（及 hasDate=N）返回 host/dir/policy/securityToken；
 *   query hasDate：Y（默认，草稿）| N（发布），须传给 getMaterialDir。
 *
 * 单测层面：
 *   ① 路由仍是 GET cos/get-material-post-policy（不新开端点）；
 *   ② 仍挂 ManageAuthGuard；
 *   ③ controller 把 ccUserId + type=html + hasDate 布尔值透传给 service
 *      （对齐 getMeterialCredential：省略 / Y → true，N → false）。
 *
 * 与 CodingAgent 并行写出；产品未落地时本文件预期为红。
 */
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { RequestMethod } from '@nestjs/common';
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

const HTML_POLICY = portResult.success('', {
  host: 'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
  dir: 'cc-user-1/uploadmaterial/',
  policy: 'base64-policy',
  signature: 'base64-signature',
  accessKeyId: 'sts-ak',
  securityToken: 'sts-token',
  expiration: new Date(Date.now() + 60_000).toISOString(),
  maxFileSize: 2 * 1024 * 1024,
});

describe('CosController get-material-post-policy html/hasDate（WS7 验收点 1）', () => {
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

  it('仍注册为 GET cos/get-material-post-policy（不新开路由）', () => {
    const handler = CosController.prototype.getMaterialPostPolicy;

    expect(handler).toBeDefined();
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      '/get-material-post-policy',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(PATH_METADATA, CosController)).toBe('cos');
  });

  it('必须挂 ManageAuthGuard', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      CosController.prototype.getMaterialPostPolicy,
    ) as unknown[] | undefined;

    expect(guards).toBeDefined();
    expect(guards).toContain(ManageAuthGuard);
  });

  it('type=html 且 hasDate=N → 透传 (ccUserId, "html", false)', async () => {
    cosServiceMock.getMaterialPostPolicy.mockResolvedValue(HTML_POLICY);

    const req = { user: { ccUserId: 'cc-user-1', userid: 'user-1' } } as any;
    const query = { type: 'html', hasDate: 'N' } as any;

    await expect(
      controller.getMaterialPostPolicy(req, query),
    ).resolves.toBe(HTML_POLICY);
    expect(cosServiceMock.getMaterialPostPolicy).toHaveBeenCalledTimes(1);
    expect(cosServiceMock.getMaterialPostPolicy).toHaveBeenCalledWith(
      'cc-user-1',
      'html',
      false,
    );
  });

  it('type=html 且 hasDate=Y → 透传 (ccUserId, "html", true)', async () => {
    cosServiceMock.getMaterialPostPolicy.mockResolvedValue(HTML_POLICY);

    const req = { user: { ccUserId: 'cc-user-1', userid: 'user-1' } } as any;
    await controller.getMaterialPostPolicy(req, {
      type: 'html',
      hasDate: 'Y',
    } as any);

    expect(cosServiceMock.getMaterialPostPolicy).toHaveBeenCalledWith(
      'cc-user-1',
      'html',
      true,
    );
  });

  it('type=html 省略 hasDate → 默认 true（草稿带日期 dir）', async () => {
    cosServiceMock.getMaterialPostPolicy.mockResolvedValue(HTML_POLICY);

    const req = { user: { ccUserId: 'cc-user-1', userid: 'user-1' } } as any;
    await controller.getMaterialPostPolicy(req, { type: 'html' } as any);

    expect(cosServiceMock.getMaterialPostPolicy).toHaveBeenCalledWith(
      'cc-user-1',
      'html',
      true,
    );
  });
});
