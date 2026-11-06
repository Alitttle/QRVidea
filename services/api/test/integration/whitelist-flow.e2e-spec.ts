import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { ManageAuthGuard } from '../../src/auth/guards/manage.guard';
import { ViewerAuthGuard } from '../../src/auth/guards/viewer.guard';
import { Viewer } from '../../src/viewer/entity/viewer.entity';
import { VideoColumn } from '../../src/video-column/entities/video-column.entity';
import { VideoColumnAccessPermission, AccessPermissionType } from '../../src/video-column/entities/video-column-access-permission.entity';
import { ViewerOAuth } from '../../src/viewer/entity/viewer-oauth.entity';
import { VTag } from '../../src/viewer/entity/vtag.entity';
import { ViewerToTag } from '../../src/viewer/entity/viewer-to-tag.entity';
import { Classify } from '../../src/video/entity/video_setting.entity';
import { User } from '../../src/user/entity/user.entity';

jest.setTimeout(60000); // 设置超时时间为 60 秒

describe('Whitelist Flow E2E Tests', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let testUserId: string;
  let testColumnId: number;
  let testColumnRid: string;
  let testViewerId: string;
  let testViewerWithoutPhoneId: string;
  let testTagId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // 覆盖守卫，直接放行并为请求注入 user
      .overrideGuard(ManageAuthGuard)
      .useValue({
        canActivate: (ctx: any) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { userid: 'test-user-id', username: 'test-user' };
          return true;
        },
      })
      .overrideGuard(ViewerAuthGuard)
      .useValue({
        canActivate: async (ctx: any) => {
          const req = ctx.switchToHttp().getRequest();
          // 根据不同的测试场景设置不同的viewer
          const viewerId = req.headers['x-viewer-id'] || 'test-viewer-id';
          // 从数据库获取viewer信息
          const viewerRepo = app.get(DataSource).getRepository(Viewer);
          const viewer = await viewerRepo.findOne({ where: { id: viewerId } });
          if (viewer) {
            req.user = { ...viewer, jwtType: 'viewer' };
          } else {
            // 如果找不到，创建一个基本的viewer对象
            req.user = {
              id: viewerId,
              nickname: '测试观众',
              phone: '',
              avatar: '',
              email: '',
              password: '',
              jwtType: 'viewer',
            };
          }
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();

    dataSource = app.get(DataSource);
    testUserId = 'test-user-id';

    // 创建测试数据
    await setupTestData();
  });

  afterAll(async () => {
    // 清理测试数据
    await cleanupTestData();
    if (app) {
      await app.close();
    }
  });

  /**
   * 设置测试数据
   */
  async function setupTestData() {
    // 创建测试用户
    const userRepo = dataSource.getRepository(User);
    let testUser = await userRepo.findOne({ where: { userId: testUserId } });
    if (!testUser) {
      testUser = userRepo.create({
        userId: testUserId,
        username: 'test-user',
        email: 'test@example.com',
        telephone: '13800138000',
      });
      await userRepo.save(testUser);
    }

    // 创建分类
    const classifyRepo = dataSource.getRepository(Classify);
    let classify = await classifyRepo.findOne({
      where: { user: { userId: testUserId } },
    });
    if (!classify) {
      classify = classifyRepo.create({
        name: '测试分类',
        user: testUser,
      });
      classify = await classifyRepo.save(classify);
    }

    // 创建测试专栏
    const columnRepo = dataSource.getRepository(VideoColumn);
    const testColumn = columnRepo.create({
      columnName: '测试专栏',
      rid: `test${Date.now()}`.slice(0, 8),
      classify: classify,
      accessType: 'free',
      shelfStatus: 1, // 1-已上架
    });
    const savedColumn = await columnRepo.save(testColumn);
    testColumnId = savedColumn.columnId;
    testColumnRid = savedColumn.rid;

    // 创建测试观众（有手机号码）
    const viewerRepo = dataSource.getRepository(Viewer);
    let testViewer = viewerRepo.create({
      nickname: '测试观众',
      phone: '13800138000',
      avatar: '',
      email: '',
      password: '',
    });
    testViewer = await viewerRepo.save(testViewer);
    testViewerId = testViewer.id;

    // 创建测试观众（无手机号码）
    let testViewerWithoutPhone = viewerRepo.create({
      nickname: '无手机号观众',
      phone: '',
      avatar: '',
      email: '',
      password: '',
    });
    testViewerWithoutPhone = await viewerRepo.save(testViewerWithoutPhone);
    testViewerWithoutPhoneId = testViewerWithoutPhone.id;

    // 创建测试标签
    const tagRepo = dataSource.getRepository(VTag);
    let testTag = tagRepo.create({
      name: '测试标签',
      userId: testUserId,
    });
    testTag = await tagRepo.save(testTag);
    testTagId = testTag.id;
  }

  /**
   * 清理测试数据
   */
  async function cleanupTestData() {
    try {
      // 删除权限
      await dataSource
        .getRepository(VideoColumnAccessPermission)
        .delete({ columnId: testColumnId });

      // 删除专栏
      await dataSource
        .getRepository(VideoColumn)
        .delete({ columnId: testColumnId });

      // 删除观众标签关联
      await dataSource
        .getRepository(ViewerToTag)
        .delete({ viewerId: testViewerId });

      // 删除标签
      if (testTagId) {
        await dataSource.getRepository(VTag).delete({ id: testTagId });
      }

      // 删除观众
      await dataSource.getRepository(Viewer).delete({ id: testViewerId });
      if (testViewerWithoutPhoneId) {
        await dataSource
          .getRepository(Viewer)
          .delete({ id: testViewerWithoutPhoneId });
      }
    } catch (error) {
      console.error('清理测试数据失败:', error);
    }
  }

  describe('完整白名单流程测试', () => {
    /**
     * 场景1: 导入白名单 → 添加观看权限 → 订阅专栏（有手机号码）
     */
    it('应该完成完整流程：导入白名单 → 添加权限 → 订阅成功', async () => {
      // 1. 导入白名单
      const xlsxPath = path.join(__dirname, 'white_list.xlsx');
      if (fs.existsSync(xlsxPath)) {
        const xlsxBuffer = fs.readFileSync(xlsxPath);
        const importResponse = await request(app.getHttpServer())
          .post('/whitelist/import')
          .set('x-auth-token', 'test-token')
          .attach('file', xlsxBuffer, 'white_list.xlsx')
          .expect(201);

        expect(importResponse.body.success).toBe(true);
      }

      // 2. 添加观看权限（手机号码）
      const addPermissionResponse = await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.PHONE,
              value: '13800138000',
            },
          ],
        })
        .expect(201);

      expect(addPermissionResponse.body.success).toBe(true);
      expect(addPermissionResponse.body.data.successCount).toBeGreaterThan(0);

      // 3. 订阅专栏（有手机号码的观众）
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({})
        .expect(201);

      expect(subscribeResponse.body.success).toBe(true);
    });

    /**
     * 场景2: 订阅专栏时，微信用户没有手机号码，要求填写
     */
    it('当微信用户没有手机号码时，应该要求填写手机号码', async () => {
      // 订阅专栏（无手机号码的观众）
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerWithoutPhoneId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({})
        .expect(501); // 返回501表示需要填写手机号码

      expect(subscribeResponse.body.statusCode).toBe(501);
      expect(subscribeResponse.body.message).toContain('手机号码');
    });

    /**
     * 场景3: 订阅时填写手机号码，手机号码已在白名单中
     */
    it('订阅时填写手机号码，如果手机号码在白名单中，应该订阅成功', async () => {
      // 先确保权限已添加
      await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.PHONE,
              value: '13900139000',
            },
          ],
        })
        .expect(201);

      // 订阅时填写手机号码
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerWithoutPhoneId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({
          phone: '13900139000',
        })
        .expect(201);

      expect(subscribeResponse.body.success).toBe(true);
    });

    /**
     * 场景4: 订阅时填写手机号码，但手机号码不在白名单中
     */
    it('订阅时填写手机号码，如果手机号码不在白名单中，应该订阅失败', async () => {
      // 订阅时填写不在白名单中的手机号码
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerWithoutPhoneId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({
          phone: '15000150000', // 不在白名单中
        })
        .expect(403);

      expect(subscribeResponse.body.message).toContain('权限');
    });

    /**
     * 场景5: 订阅时填写手机号码，该手机号码已被其他用户使用（有auth验证）
     */
    it('订阅时填写手机号码，如果手机号码已被其他用户使用（有auth验证），应该返回错误', async () => {
      // 创建另一个观众，使用该手机号码，并且有auth验证
      const viewerRepo = dataSource.getRepository(Viewer);
      const existingViewer = viewerRepo.create({
        nickname: '已存在观众',
        phone: '14000140000',
        avatar: '',
        email: '',
        password: '',
      });
      const savedExistingViewer = await viewerRepo.save(existingViewer);

      // 为该观众添加OAuth（表示有auth验证）
      const oauthRepo = dataSource.getRepository(ViewerOAuth);
      const oauth = oauthRepo.create({
        viewer_id: savedExistingViewer.id,
        oauth_type: 'wechat',
        oauth_id: 'test-oauth-id',
      });
      await oauthRepo.save(oauth);

      // 添加该手机号码到白名单
      await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.PHONE,
              value: '14000140000',
            },
          ],
        })
        .expect(201);

      // 尝试使用该手机号码订阅
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerWithoutPhoneId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({
          phone: '14000140000',
        })
        .expect(400);

      expect(subscribeResponse.body.message).toContain('已被其他用户使用');

      // 清理
      await oauthRepo.delete({ viewer_id: savedExistingViewer.id });
      await viewerRepo.delete({ id: savedExistingViewer.id });
    });

    /**
     * 场景6: 订阅时填写手机号码，该手机号码已被其他用户使用（无auth验证），应该同步数据
     */
    it('订阅时填写手机号码，如果手机号码已被其他用户使用（无auth验证），应该同步数据并删除未验证用户', async () => {
      // 创建另一个观众，使用该手机号码，但没有auth验证
      const viewerRepo = dataSource.getRepository(Viewer);
      const existingViewer = viewerRepo.create({
        nickname: '未验证观众',
        phone: '14100141000',
        avatar: '',
        email: '',
        password: '',
      });
      const savedExistingViewer = await viewerRepo.save(existingViewer);

      // 为该观众添加标签
      const tagRepo = dataSource.getRepository(VTag);
      let syncTag = await tagRepo.findOne({ where: { name: '同步标签' } });
      if (!syncTag) {
        syncTag = tagRepo.create({
          name: '同步标签',
          userId: testUserId,
        });
        syncTag = await tagRepo.save(syncTag);
      }

      const viewerToTagRepo = dataSource.getRepository(ViewerToTag);
      const viewerToTag = viewerToTagRepo.create({
        viewerId: savedExistingViewer.id,
        tagId: syncTag.id,
        operatorId: testUserId,
      });
      await viewerToTagRepo.save(viewerToTag);

      // 添加该手机号码到白名单
      await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.PHONE,
              value: '14100141000',
            },
          ],
        })
        .expect(201);

      // 使用该手机号码订阅（应该同步数据）
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerWithoutPhoneId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({
          phone: '14100141000',
        })
        .expect(201);

      expect(subscribeResponse.body.success).toBe(true);

      // 验证未验证用户已被删除
      const deletedViewer = await viewerRepo.findOne({
        where: { id: savedExistingViewer.id },
      });
      expect(deletedViewer).toBeNull();

      // 验证当前观众已更新手机号码
      const updatedViewer = await viewerRepo.findOne({
        where: { id: testViewerWithoutPhoneId },
      });
      expect(updatedViewer?.phone).toBe('14100141000');

      // 清理
      await viewerToTagRepo.delete({ viewerId: testViewerWithoutPhoneId });
      if (syncTag) {
        await tagRepo.delete({ id: syncTag.id });
      }
    });

    /**
     * 场景7: 通过标签权限订阅
     */
    it('应该支持通过标签权限订阅专栏', async () => {
      // 为观众添加标签
      const viewerToTagRepo = dataSource.getRepository(ViewerToTag);
      const viewerToTag = viewerToTagRepo.create({
        viewerId: testViewerId,
        tagId: testTagId,
        operatorId: testUserId,
      });
      await viewerToTagRepo.save(viewerToTag);

      // 添加标签权限
      await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.TAG,
              value: testTagId,
            },
          ],
        })
        .expect(201);

      // 订阅专栏
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({})
        .expect(201);

      expect(subscribeResponse.body.success).toBe(true);

      // 清理
      await viewerToTagRepo.delete({ viewerId: testViewerId, tagId: testTagId });
    });

    /**
     * 场景8: 通过观众ID权限订阅
     */
    it('应该支持通过观众ID权限订阅专栏', async () => {
      // 添加观众ID权限
      await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.VIEWER_ID,
              value: testViewerId,
            },
          ],
        })
        .expect(201);

      // 订阅专栏
      const subscribeResponse = await request(app.getHttpServer())
        .post(`/video-column/${testColumnRid}/subscribe`)
        .set('x-viewer-id', testViewerId)
        .set('x-viewer-token', 'test-viewer-token')
        .send({})
        .expect(201);

      expect(subscribeResponse.body.success).toBe(true);
    });

    /**
     * 场景9: 查询观看权限列表
     */
    it('应该能够查询专栏的观看权限列表', async () => {
      const queryResponse = await request(app.getHttpServer())
        .get('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .query({
          columnId: testColumnId,
          page: 1,
          pageSize: 20,
        })
        .expect(200);

      expect(queryResponse.body.success).toBe(true);
      expect(queryResponse.body.data).toHaveProperty('list');
      expect(queryResponse.body.data).toHaveProperty('total');
      expect(Array.isArray(queryResponse.body.data.list)).toBe(true);
    });

    /**
     * 场景10: 删除观看权限
     */
    it('应该能够删除专栏的观看权限', async () => {
      // 先添加权限
      await request(app.getHttpServer())
        .post('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          settings: [
            {
              type: AccessPermissionType.PHONE,
              value: '14200142000',
            },
          ],
        })
        .expect(201);

      // 删除权限
      const deleteResponse = await request(app.getHttpServer())
        .delete('/video-column/whitelist/permission')
        .set('x-auth-token', 'test-token')
        .send({
          columnId: testColumnId,
          type: AccessPermissionType.PHONE,
          values: ['14200142000'],
        })
        .expect(200);

      expect(deleteResponse.body.success).toBe(true);
      expect(deleteResponse.body.data.deletedCount).toBeGreaterThan(0);
    });
  });
});
