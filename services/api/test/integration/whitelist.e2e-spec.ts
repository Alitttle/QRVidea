import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import { WhitelistController } from '../../src/whitelist/whitelist.controller';
import { WhitelistService } from '../../src/whitelist/whitelist.service';
import { ManageAuthGuard } from '../../src/auth/guards/manage.guard';
import { ImportWhitelistDto } from '../../src/whitelist/dto/whitelist.dto';

// curl -X POST http://localhost:3010/whitelist/import \
//   -H "x-auth-token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyaWQiOiJqNDYxYThjZWQwIiwidXNlcm5hbWUiOiJ5YW5nIiwiZW1haWwiOiI3Mjk1NjM1MzZAcXEuY29tIiwibmFtZSI6InlhbmciLCJpc0FkbWluaXN0cmF0b3IiOmZhbHNlLCJ3ZWJEb21haW4iOiJodHRwOi8vMTcyLjE4LjE0NC41NDozMDEwL3Rlc3QuaHRtbCIsImp3dFR5cGUiOiJtYW5hZ2UiLCJjY1VzZXJJZCI6Imo0NjFhOGNlZDAiLCJpYXQiOjE3Njc2ODkzOTIsImV4cCI6MTc2NzcwMzc5Mn0.l-7j_XgRp24UmnG7mf3ek39u2TZi25S4bgZK4Yhz-zM" \
//   -F "file=@test/integration/white_list.xlsx;type=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

jest.setTimeout(30000); // 设置超时时间为 30 秒

describe('WhitelistController (e2e)', () => {
  let app: INestApplication;
  let whitelistService: { importWhitelist: jest.Mock };

  beforeAll(async () => {
    // Mock WhitelistService
    whitelistService = {
      importWhitelist: jest.fn().mockResolvedValue({
        success: true,
        status: 'success',
        statusCode: 200,
        message: '导入白名单完成',
        data: { successCount: 2, failedCount: 0 },
      }),
    };

    // 创建最小化的测试模块，只包含必要的组件
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [WhitelistController],
      providers: [
        {
          provide: WhitelistService,
          useValue: whitelistService,
        },
      ],
    })
      // 覆盖守卫，直接放行并为请求注入 user
      .overrideGuard(ManageAuthGuard)
      .useValue({
        canActivate: (ctx: any) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { userid: 'test-user-id' };
          return true;
        },
      })
      .compile();

    // 创建 NestJS 应用实例
    app = moduleFixture.createNestApplication();

    // 配置全局验证管道（如果需要）
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );

    // 初始化应用
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /whitelist/import', () => {
    it('should successfully import whitelist from xlsx file', async () => {
      const xlsxPath = path.join(__dirname, 'white_list.xlsx');

      if (!fs.existsSync(xlsxPath)) {
        throw new Error(`Test file not found: ${xlsxPath}`);
      }

      const xlsxBuffer = fs.readFileSync(xlsxPath);

      const response = await request(app.getHttpServer())
        .post('/whitelist/import')
        .set('x-auth-token', 'test-token')
        .attach('file', xlsxBuffer, 'white_list.xlsx')
        .expect(201); // 成功创建资源返回 201

      expect(response.body).toBeDefined();
      expect(response.body.success).toBe(true);
      expect(response.body.status).toBe('success');
      expect(response.body.data).toEqual({ successCount: 2, failedCount: 0 });

      // 确认 service 收到正确的参数
      expect(whitelistService.importWhitelist).toHaveBeenCalledTimes(1);
      const [dto, userId] =
        whitelistService.importWhitelist.mock.calls[0] as [ImportWhitelistDto, string];
      expect(userId).toBe('test-user-id');
      expect(dto.items.length).toBeGreaterThan(0);
    });

    it('should reject request without file', async () => {
      const response = await request(app.getHttpServer())
        .post('/whitelist/import')
        .set('x-auth-token', 'test-token')
        .expect(400);

      expect(response.body).toBeDefined();
      expect(response.body.message).toContain('请上传Excel文件');
    });

    it('should reject request with invalid file type', async () => {
      // 创建一个假的非 Excel 文件
      const fakeFile = Buffer.from('This is not an Excel file');

      const response = await request(app.getHttpServer())
        .post('/whitelist/import')
        .set('x-auth-token', 'test-token')
        .attach('file', fakeFile, 'test.txt')
        .expect(400);

      expect(response.body).toBeDefined();
      expect(response.body.message).toContain('只支持上传Excel文件');
    });

    it('should handle empty Excel file', async () => {
      // 创建一个空的 Excel 文件（使用 xlsx 库）
      const XLSX = require('xlsx');
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([['手机号码', '昵称', '标签']]); // 只有表头
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const emptyXlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const response = await request(app.getHttpServer())
        .post('/whitelist/import')
        .set('x-auth-token', 'test-token')
        .attach('file', emptyXlsxBuffer, 'empty.xlsx')
        .expect(400);

      expect(response.body).toBeDefined();
      expect(response.body.message).toContain('Excel文件数据为空');
    });

    it('should handle Excel file with invalid phone numbers', async () => {
      // 创建一个包含无效手机号的 Excel 文件
      const XLSX = require('xlsx');
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([
        ['手机号码', '昵称', '标签'],
        ['invalid-phone', 'Test User', 'Tag1'],
        ['123', 'Test User 2', 'Tag2'],
      ]);
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const invalidXlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const response = await request(app.getHttpServer())
        .post('/whitelist/import')
        .set('x-auth-token', 'test-token')
        .attach('file', invalidXlsxBuffer, 'invalid.xlsx')
        .expect(400);

      expect(response.body).toBeDefined();
      expect(response.body.message).toContain('没有有效的数据行');
    });

    it('should handle Excel file with valid phone numbers', async () => {
      // 创建一个包含有效手机号的 Excel 文件
      const XLSX = require('xlsx');
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([
        ['手机号码', '昵称', '标签'],
        ['13800138000', '测试用户1', '标签1,标签2'],
        ['13900139000', '测试用户2', '标签3'],
        ['15000150000', '测试用户3', ''],
      ]);
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const validXlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // 重置 mock，因为之前的测试可能已经调用过
      whitelistService.importWhitelist.mockClear();
      whitelistService.importWhitelist.mockResolvedValue({
        success: true,
        status: 'success',
        statusCode: 200,
        message: '导入白名单完成',
        data: { successCount: 3, failedCount: 0 },
      });

      const response = await request(app.getHttpServer())
        .post('/whitelist/import')
        .set('x-auth-token', 'test-token')
        .attach('file', validXlsxBuffer, 'valid.xlsx')
        .expect(201); // 成功创建资源返回 201

      expect(response.body).toBeDefined();
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({ successCount: 3, failedCount: 0 });
    });
  });
});
