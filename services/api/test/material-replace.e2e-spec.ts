/**
 * #23525 / #23526 e2e（HTTP 层契约）
 *
 * 契约来源：docs/execution-plan.md §8「e2e：替换接口与公开预览接口的 HTTP 层」：
 *   - 公开预览接口 `GET /material/preview/:materialId` **免登录**可访问（独立 controller，
 *     不挂 MaterialController 的类级 ManageAuthGuard）；
 *   - 替换三接口 `POST /material/:materialId/replace|replace-success|replace-cancel`
 *     无 token 必须被拒（`ManageAuthGuard.canActivate` 返回 false → Nest 默认 403；
 *     计划 §8 写的 401 需要改全站鉴权，超范围 → 契约统一按 403 断言）；
 *   - 预览接口对 video / 已删除素材不得返回可预览数据（404 或 success=false）。
 *
 * 该文件不改产品源码：用最小 Nest 模块 + mock 服务 + **真实 ManageAuthGuard** 验证路由与鉴权装配。
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { MaterialController } from '../src/material/material.controller';
import { MaterialPreviewController } from '../src/material/material-preview.controller';
import { MaterialService } from '../src/material/material.service';
import { MaterialTagService } from '../src/material/material-tag.service';
import { VideoService } from '../src/video/video.service';
import { ManageAuthGuard } from '../src/auth/guards/manage.guard';
import { portResult } from '../src/common/common';

const MID = '11111111-1111-4111-8111-111111111111';
const USER = 'p7db5b91c3';

const manageUser = {
  userid: 'main-1',
  ccUserId: USER,
  username: 'tester',
  email: 'tester@polyv.net',
  name: 'tester',
  isAdministrator: false,
  webDomain: 'http://127.0.0.1:8081',
  jwtType: 'manage',
};

describe('素材替换 / 公开预览 e2e（#23525 + #23526 HTTP 层）', () => {
  let app: INestApplication;
  let materialService: Record<string, jest.Mock>;
  let redis: Record<string, jest.Mock>;

  beforeAll(async () => {
    materialService = {
      getMaterialReplaceCredential: jest.fn().mockResolvedValue(
        portResult.success('', {
          targetKey: `${USER}/uploadmaterial/20260101/${MID}.pdf`,
          tempKey: `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-a1.pdf`,
          maxFileSize: 100 * 1024 * 1024,
          upload: {
            AccessKeyId: 'ak',
            AccessKeySecret: 'sk',
            SecurityToken: 'tok',
            bucket: 'cuplayer-material',
            endpoint: 'oss-cn-shenzhen.aliyuncs.com',
            domain: 'cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
            cdnDomain: 'test-material.cuplayer.net',
          },
        }),
      ),
      replaceMaterialSuccess: jest.fn().mockResolvedValue(portResult.success('替换成功')),
      replaceMaterialCancel: jest.fn().mockResolvedValue(portResult.success('')),
      // D8：列表改名复用既有 PUT /material/:materialId
      updateMaterial: jest.fn().mockResolvedValue(portResult.success('更新成功')),
      // R2-M1：上传创建路径（POST /material/upload）
      uploadMaterial: jest.fn().mockResolvedValue(portResult.success('', ['new-id'])),
      getMaterialPreviewInfo: jest.fn().mockResolvedValue(
        portResult.success('', {
          materialId: MID,
          type: 'pdf',
          title: '素材标题',
          originalFilename: 'a.pdf',
          fileSize: 100,
          mimeType: 'application/pdf',
          fileUrl: `https://test-material.cuplayer.net/${USER}/uploadmaterial/20260101/${MID}.pdf`,
          userid: USER,
        }),
      ),
    };

    redis = {
      get: jest.fn().mockResolvedValue(null),
      expire: jest.fn().mockResolvedValue(1),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [MaterialController, MaterialPreviewController],
      providers: [
        { provide: MaterialService, useValue: materialService },
        { provide: MaterialTagService, useValue: {} },
        { provide: VideoService, useValue: {} },
        ManageAuthGuard,
        { provide: 'default_IORedisModuleConnectionToken', useValue: redis },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('鉴权：替换接口必须登录', () => {
    const requireAuth = (path: string) =>
      request(app.getHttpServer()).post(path).send({
        tempKey: `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-a1.pdf`,
        fileName: 'a.pdf',
        fileSize: 100,
      });

    it.each([
      [`/material/${MID}/replace`],
      [`/material/${MID}/replace-success`],
      [`/material/${MID}/replace-cancel`],
    ])('POST %s 无 token → 403（鉴权拒绝，ManageAuthGuard 返回 false）', async (path) => {
      const res = await requireAuth(path);

      expect(res.status).toBe(403);
      expect(materialService.getMaterialReplaceCredential).not.toHaveBeenCalled();
      expect(materialService.replaceMaterialSuccess).not.toHaveBeenCalled();
      expect(materialService.replaceMaterialCancel).not.toHaveBeenCalled();
    });

    it('POST /material/:id/replace 带合法 manage token → 200 且返回替换凭证', async () => {
      redis.get.mockResolvedValue(JSON.stringify(manageUser));

      const res = await request(app.getHttpServer())
        .post(`/material/${MID}/replace`)
        .set('x-auth-token', 'valid-manage-token')
        .send({});

      // Nest POST 默认 201（与仓内既有 e2e 口径一致），业务成功域为 2xx
      expect([200, 201]).toContain(res.status);
      expect(res.body.data.targetKey).toBe(
        `${USER}/uploadmaterial/20260101/${MID}.pdf`,
      );
      expect(materialService.getMaterialReplaceCredential).toHaveBeenCalled();
    });
  });

  describe('改名接口（D8）：复用 PUT /material/:materialId，必须登录', () => {
    it('PUT /material/:materialId 无 token → 403（鉴权拒绝）', async () => {
      const res = await request(app.getHttpServer())
        .put(`/material/${MID}`)
        .send({ title: '新名称' });

      expect(res.status).toBe(403);
      expect(materialService.updateMaterial).not.toHaveBeenCalled();
    });

    it('PUT /material/:materialId 带合法 manage token + title → 透传给 updateMaterial', async () => {
      redis.get.mockResolvedValue(JSON.stringify(manageUser));

      const res = await request(app.getHttpServer())
        .put(`/material/${MID}`)
        .set('x-auth-token', 'valid-manage-token')
        .send({ title: '新名称' });

      expect([200, 201]).toContain(res.status);
      expect(materialService.updateMaterial).toHaveBeenCalledWith(
        MID,
        USER,
        expect.objectContaining({ title: '新名称' }),
      );
    });
  });

  describe('公开预览接口免登录', () => {
    it('GET /material/preview/:materialId 无 token → 200（独立 controller，不挂 ManageAuthGuard）', async () => {
      const res = await request(app.getHttpServer()).get(
        `/material/preview/${MID}`,
      );

      expect(res.status).toBe(200);
      expect(res.body.data.materialId).toBe(MID);
      expect(res.body.data.type).toBe('pdf');
      expect(res.body.data.userid).toBe(USER);
    });

    it('预览信息不回传本素材 shareUrl（页面本身就是该地址）', async () => {
      const res = await request(app.getHttpServer()).get(
        `/material/preview/${MID}`,
      );

      expect(res.body.data.shareUrl).toBeUndefined();
    });

    it.each([
      ['video 类型', 'video'],
      ['已删除素材', 'deleted'],
      ['未上传完成（preuploading，仅 success 可预览）', 'preuploading'],
      ['上传失败（error，仅 success 可预览）', 'error'],
    ])('%s → 404（仅 status === \'success\' 可预览）', async (_name) => {
      // 服务层对「不可预览」统一返回 notFound；HTTP 层据此抛 404。
      // 状态判定的真源在 unit（material.service.replace.spec.ts），这里锁定 HTTP 映射。
      materialService.getMaterialPreviewInfo.mockResolvedValueOnce(
        portResult.notFound('素材不存在'),
      );

      const res = await request(app.getHttpServer()).get(
        `/material/preview/${MID}`,
      );

      expect(res.status).toBe(404);
      expect(res.body?.data?.type).toBeUndefined();
    });
  });

  // ------------------------------------------------------------------
  // M1（评审必须修）：超长名称由 DTO 在任何处理/覆盖之前拒绝（ValidationPipe → 400）
  //   - replace-success 的 fileName 上限由 255 收到 200：201 字必须 400，
  //     且不得进入替换流程（不调 service，从而不可能覆盖 OSS 对象）；
  //   - 改名 DTO title 上限本就是 200，同样锁住 201 → 400。
  // ------------------------------------------------------------------
  describe('M1：超长 fileName / title 由 DTO 在进入处理前拒绝（400）', () => {
    beforeEach(() => {
      materialService.replaceMaterialSuccess.mockClear();
      materialService.updateMaterial.mockClear();
    });

    const replaceSuccess = (fileName: string) => {
      redis.get.mockResolvedValue(JSON.stringify(manageUser));
      return request(app.getHttpServer())
        .post(`/material/${MID}/replace-success`)
        .set('x-auth-token', 'valid-manage-token')
        .send({
          tempKey: `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-a1.pdf`,
          fileName,
          fileSize: 100,
        });
    };

    it('fileName 201 字 → 400，且不得进入替换流程（不调 service，不可能覆盖 OSS 对象）', async () => {
      const res = await replaceSuccess('a'.repeat(201));

      expect(res.status).toBe(400);
      expect(materialService.replaceMaterialSuccess).not.toHaveBeenCalled();
    });

    it('fileName 正好 200 字 → 通过 DTO（上限含 200）', async () => {
      const res = await replaceSuccess('a'.repeat(200));

      expect([200, 201]).toContain(res.status);
      expect(materialService.replaceMaterialSuccess).toHaveBeenCalledTimes(1);
      expect(
        materialService.replaceMaterialSuccess.mock.calls[0][2].fileName,
      ).toHaveLength(200);
    });

    it('PUT /material/:id title 201 字 → 400（改名 DTO 上限 200）', async () => {
      redis.get.mockResolvedValue(JSON.stringify(manageUser));

      const res = await request(app.getHttpServer())
        .put(`/material/${MID}`)
        .set('x-auth-token', 'valid-manage-token')
        .send({ title: 'a'.repeat(201) });

      expect(res.status).toBe(400);
      expect(materialService.updateMaterial).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------------------------
  // R2-M1 追踪（2026-10-09，Operator 圈定）：上传 DTO 的 title 上限也对齐列长 200
  //   - 此前只有替换 DTO 收到 200，上传仍是 255：201–255 字 title 会派生超列长的素材名；
  //   - 201 字必须由 DTO 在任何处理前 400（不调 service，不可能建出超长 name 的素材）；
  //   - 正好 200 字放行（上限含 200，与 material.title varchar(200) 一致）。
  // ------------------------------------------------------------------
  describe('R2-M1：上传 title 上限对齐列长 200（POST /material/upload）', () => {
    beforeEach(() => {
      materialService.uploadMaterial.mockClear();
    });

    const upload = (title: string) => {
      redis.get.mockResolvedValue(JSON.stringify(manageUser));
      return request(app.getHttpServer())
        .post('/material/upload')
        .set('x-auth-token', 'valid-manage-token')
        .send({
          materials: [{ title, filename: 'a.pdf', size: 100, type: 'pdf' }],
        });
    };

    it('title 201 字 → 400，且不得进入上传流程（不调 service）', async () => {
      const res = await upload('a'.repeat(201));

      expect(res.status).toBe(400);
      expect(materialService.uploadMaterial).not.toHaveBeenCalled();
    });

    it('title 正好 200 字 → 通过 DTO（上限含 200），透传给 uploadMaterial', async () => {
      const res = await upload('a'.repeat(200));

      expect([200, 201]).toContain(res.status);
      expect(materialService.uploadMaterial).toHaveBeenCalledTimes(1);
      expect(
        materialService.uploadMaterial.mock.calls[0][0].body.materials[0].title,
      ).toHaveLength(200);
    });
  });
});
