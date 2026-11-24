import {
  Controller,
  Post,
  Get,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Param,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { WhitelistService } from './whitelist.service';
import { ImportWhitelistDto, WhitelistItemDto } from './dto/whitelist.dto';
import * as XLSX from 'xlsx';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { isInternationalPhone } from '../common/is-international-phone';
import { outputLogger } from '../common/initLogger';
import { ApiSecurity, ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { RequestWithUser } from '../types/request';
import { isChildAccount } from '../user-children/sub-account-feature-acl';
import { Response } from 'express';
import { randomUUID } from 'crypto';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis/dist/redis.decorators';
import { ONE_DAY, parseJson } from '../common/utils';
import { WHITELIST_FAILED_ITEMS } from '../common/redisStaticVal';

const PHONE_HEADER_NAMES = ['Teléfono', 'Telefono', '手机号码', '手机号', '电话', '用户手机号'];

/**
 * 白名单
 */
@Controller('whitelist')
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
@ApiTags('白名单管理')
export class WhitelistController {
  constructor(
    private readonly whitelistService: WhitelistService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  /**
   * 导入白名单（Excel文件）
   * POST /api/admin/video-column/whitelist/import
   * Excel格式支持：
   * 1. 仅手机号码一列（推荐）
   * 2. 手机号码 | 昵称 | 标签（可选）
   * 3. 支持文件前面有说明行，会自动跳过
   *
   * 注意：
   * 1. 文件大小限制：最大 100MB
   * 2. 最大行数限制：10000 行
   * 3. 文件在内存中处理，不会保存到磁盘
   * 4. 处理完成后自动释放内存
   */
  @Post('import')
  @ApiOperation({
    summary: '导入白名单',
    description: '导入白名单',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 100 * 1024 * 1024, // 100MB
        files: 1,
      },
      fileFilter: (req, file, callback) => {
        const allowedMimeTypes = [
          'application/vnd.ms-excel', // .xls
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
          'text/csv',
          'application/csv',
          'text/plain',
        ];
        const original = (file.originalname || '').toLowerCase();
        const extOk =
          original.endsWith('.xls') ||
          original.endsWith('.xlsx') ||
          original.endsWith('.csv');
        if (!allowedMimeTypes.includes(file.mimetype) && !extOk) {
          return callback(
            new BadRequestException(
              '只支持上传 Excel/CSV 文件（.xls、.xlsx 或 .csv）',
            ),
            false,
          );
        }
        // text/plain 仅在扩展名为 .csv 时放行
        if (file.mimetype === 'text/plain' && !original.endsWith('.csv')) {
          return callback(
            new BadRequestException(
              '只支持上传 Excel/CSV 文件（.xls、.xlsx 或 .csv）',
            ),
            false,
          );
        }
        callback(null, true);
      },
    }),
  )
  async importWhitelist(
    @UploadedFile() file: Express.Multer.File,
    @Request() req: RequestWithUser,
  ) {
    if (!file) {
      throw new BadRequestException('请上传Excel文件');
    }
    // D19：子账号导入含「用户姓名」由 service 整批拒绝（文案：仅主账号可设置姓名）
    void isChildAccount;

    let workbook = null;
    let jsonData: unknown[][] | null = null;

    try {
      // 解析Excel文件（在内存中处理）
      workbook = XLSX.read(file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // 将Excel数据转换为JSON
      jsonData = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
      });

      // 验证数据格式
      if (jsonData.length < 1) {
        throw new BadRequestException('Excel文件数据为空');
      }

      // 限制最大行数，防止内存溢出
      const MAX_ROWS = 10000;
      if (jsonData.length > MAX_ROWS + 50) {
        // 允许额外的说明行
        throw new BadRequestException(
          `Excel文件行数超过限制，最多支持 ${MAX_ROWS} 行数据`,
        );
      }

      // 查找表头行（自动跳过前面的说明行）
      const headerRowIndex = this.findHeaderRow(jsonData);
      if (headerRowIndex === -1) {
        throw new BadRequestException(
          'El archivo debe incluir una columna Teléfono.',
        );
      }

      // 解析表头
      const headers = jsonData[headerRowIndex] as string[];
      const phoneIndex = this.findHeaderIndex(headers, PHONE_HEADER_NAMES);
      const nicknameIndex = this.findHeaderIndex(headers, ['Alias', '昵称', '名称']);
      // 「用户姓名」须精确匹配，避免与旧「姓名」别名混淆（D11）
      const realNameIndex = this.findHeaderIndex(headers, ['Nombre', '用户姓名']);
      const tagsIndex = this.findHeaderIndex(headers, ['Etiquetas', '标签', 'tags']);

      if (phoneIndex === -1) {
        throw new BadRequestException(
          'El archivo debe incluir una columna Teléfono.',
        );
      }

      // 解析数据行（从表头行的下一行开始）
      const items: WhitelistItemDto[] = [];
      let failedItems: WhitelistItemDto[] = [];
      for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        const rawPhone = this.safeToString(row[phoneIndex]).trim();
        // CSV export protects +phone as text; remove only that protection for valid phone numbers.
        const phone = rawPhone.startsWith("'") && isInternationalPhone(rawPhone.slice(1))
          ? rawPhone.slice(1)
          : rawPhone;

        // 跳过空行或没有手机号码的行
        if (!phone) {
          continue;
        }

        // 验证手机号码格式（国际号码，含国内 11 位与墨西哥 10 位等）
        if (!isInternationalPhone(phone)) {
          outputLogger.info(`第${i + 1}行：手机号码格式不正确（${phone}）`);
          failedItems.push({
            phone,
            nickname: this.safeToString(row[nicknameIndex]).trim() || '',
            realName:
              realNameIndex !== -1
                ? this.safeToString(row[realNameIndex]).trim() || ''
                : '',
            tags: this.safeToString(row[tagsIndex]).trim() || '',
          });
          continue;
        }

        items.push({
          phone,
          nickname:
            nicknameIndex !== -1
              ? this.safeToString(row[nicknameIndex]).trim() || ''
              : '',
          realName:
            realNameIndex !== -1
              ? this.safeToString(row[realNameIndex]).trim() || ''
              : '',
          tags:
            tagsIndex !== -1
              ? this.safeToString(row[tagsIndex]).trim() || ''
              : '',
        });
      }

      if (items.length === 0) {
        throw new BadRequestException('Excel文件中没有有效的数据行');
      }

      const userId = req.user.userid;
      const dto: ImportWhitelistDto = { items };

      const importResult = await this.whitelistService.importWhitelist(
        dto,
        userId,
        req.user,
      );

      failedItems = failedItems.concat(importResult?.data?.failedItems || []);

      // 如果有失败的数据，生成下载id并缓存到redis
      if (failedItems.length > 0) {
        const downloadId = randomUUID();
        const cacheKey = `${WHITELIST_FAILED_ITEMS}:${downloadId}`;
        const cacheValue = JSON.stringify(failedItems);
        // 缓存1天，86400秒
        await this.redis.setex(cacheKey, ONE_DAY, cacheValue);

        // 在返回结果中添加下载id
        (importResult.data as { downloadId?: string }).downloadId = downloadId;
      }

      if (
        importResult.success &&
        importResult.data &&
        importResult.data.successCount !== undefined
      ) {
        importResult.data.failedCount =
          jsonData.length - headerRowIndex - 1 - importResult.data.successCount;
      }
      return importResult;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      throw new BadRequestException(`解析Excel文件失败: ${errorMessage}`);
    } finally {
      // 显式清理引用，帮助垃圾回收
      // 虽然 JavaScript 会自动回收，但显式清理可以更快释放内存
      workbook = null;
      jsonData = null;
      // file.buffer 会在函数结束后自动被垃圾回收
    }
  }

  /**
   * 查找表头行（自动跳过说明行）
   * 从第一行开始查找，找到包含手机号码相关关键词的行
   */
  private findHeaderRow(jsonData: unknown[][]): number {

    // 最多查找前50行，避免性能问题
    const maxSearchRows = Math.min(50, jsonData.length);
    for (let i = 0; i < maxSearchRows; i++) {
      const row = jsonData[i];
      if (!row || row.length === 0) {
        continue;
      }

      // 检查这一行是否包含手机号码相关的表头
      for (let j = 0; j < row.length; j++) {
        const cellValue = this.safeToString(row[j]).trim().toLowerCase();
        for (const keyword of PHONE_HEADER_NAMES) {
          if (cellValue === keyword.toLowerCase()) {
            return i; // 找到表头行
          }
        }
      }
    }
    return -1; // 未找到表头行
  }

  /**
   * 查找表头索引（支持多个可能的列名）
   */
  private findHeaderIndex(headers: string[], possibleNames: string[]): number {
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i]?.toString().trim().toLowerCase();
      for (const name of possibleNames) {
        if (header === name.toLowerCase()) {
          return i;
        }
      }
    }
    return -1;
  }

  /**
   * 下载上传失败的白名单
   * GET /api/admin/video-column/whitelist/download-failed/:downloadId
   */
  @Get('download-failed/:downloadId')
  @ApiOperation({
    summary: '下载上传失败的白名单',
    description: '根据下载id下载上传失败的白名单Excel文件',
  })
  @ApiParam({
    name: 'downloadId',
    description: '下载id（从导入接口返回）',
    type: String,
  })
  async downloadFailedWhitelist(
    @Param('downloadId') downloadId: string,
    @Res() res: Response,
  ) {
    try {
      const cacheKey = `${WHITELIST_FAILED_ITEMS}:${downloadId}`;
      const failedItems = parseJson(await this.redis.get(cacheKey)) as
        | WhitelistItemDto[]
        | null;

      if (!failedItems || failedItems.length === 0) {
        throw new NotFoundException('没有失败的数据');
      }

      // 创建Excel工作簿
      const workbook = XLSX.utils.book_new();

      // 准备数据：表头和数据行
      const headers = ['手机号码', '昵称', '用户姓名', '标签'];
      const data = [headers];

      for (const item of failedItems) {
        data.push([
          item.phone || '',
          item.nickname || '',
          item.realName || '',
          item.tags || '',
        ]);
      }

      // 创建工作表
      const worksheet = XLSX.utils.aoa_to_sheet(data);

      // 设置列宽
      worksheet['!cols'] = [
        { wch: 15 }, // 手机号码
        { wch: 20 }, // 昵称
        { wch: 20 }, // 用户姓名
        { wch: 30 }, // 标签
      ];

      // 将工作表添加到工作簿
      XLSX.utils.book_append_sheet(workbook, worksheet, '失败名单');

      // 生成Excel文件buffer
      const excelBuffer: Buffer = XLSX.write(workbook, {
        type: 'buffer',
        bookType: 'xlsx',
      }) as Buffer;

      // 设置响应头
      const filename = `白名单导入失败数据_${downloadId.substring(0, 8)}.xlsx`;
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(filename)}"`,
      );

      // 发送文件
      res.send(excelBuffer);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      throw new BadRequestException(`下载失败名单失败: ${errorMessage}`);
    }
  }

  /**
   * 安全地将 Excel 单元格值转换为字符串
   * 只处理基本类型（string, number, boolean, null, undefined）
   * 对于对象类型返回空字符串
   */
  private safeToString(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    // 对于对象类型，返回空字符串
    return '';
  }
}
