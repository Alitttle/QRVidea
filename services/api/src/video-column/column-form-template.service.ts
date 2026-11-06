import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { createGzip } from 'zlib';
import { stringify } from 'csv-stringify';
import {
  ColumnFormTemplate,
  ViewerFormRecord,
  ViewerFormRecordStatus,
  FormField,
  FormFieldType,
} from './entities/column-form-template.entity';
import {
  VideoColumn,
  VideoColumnToViewer,
} from './entities/video-column.entity';
import {
  CreateColumnFormTemplateDto,
  UpdateColumnFormTemplateDto,
  QueryColumnFormTemplateDto,
  ReviewFormRecordDto,
  SubmitViewerFormDto,
  SubmitStandaloneViewerFormDto,
  QueryViewerFormRecordDto,
  ViewerFormStatusResponseDto,
} from './dto/column-form-template.dto';
import { portResult } from '../common/common';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import {
  ViewerOAuth,
  OAuthProvider,
} from '../viewer/entity/viewer-oauth.entity';
import { isEmail } from 'class-validator';
import { isInternationalPhone } from '../common/is-international-phone';
import { Readable } from 'stream';
import { WhitelistService } from './whitelist.service';
import {
  ViewerFormValidationCode,
  throwViewerFormValidationError,
} from './viewer-form-validation.error';

/** QueryBuilder stream 返回的原始行字段（表别名 record 前缀） */
function readRawColumn(row: Record<string, unknown>, key: string): unknown {
  if (row[key] != null && row[key] !== '') {
    return row[key];
  }
  const matched = Object.keys(row).find(
    (name) => name === key || name.endsWith('_' + key),
  );
  return matched ? row[matched] : undefined;
}

function readRawText(row: Record<string, unknown>, key: string): string {
  const value = readRawColumn(row, key);
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

interface ViewerFormRecordStreamRow {
  record_id: number;
  record_column_id: number | null;
  record_viewer_id: string;
  record_form_template_id: number | null;
  record_form_data: string | Record<string, unknown>;
  record_status: number;
  record_review_note: string;
  record_created_at: Date | string;
  record_updated_at: Date | string;
}

@Injectable()
export class ColumnFormTemplateService {
  constructor(
    @InjectRepository(ColumnFormTemplate, 'default')
    private templateRepository: Repository<ColumnFormTemplate>,
    @InjectRepository(ViewerFormRecord, 'default')
    private recordRepository: Repository<ViewerFormRecord>,
    @InjectRepository(VideoColumn, 'default')
    private videoColumnRepository: Repository<VideoColumn>,
    @InjectRepository(VideoColumnToViewer, 'default')
    private videoColumnToViewerRepository: Repository<VideoColumnToViewer>,
    @InjectRepository(Viewer, 'default')
    private viewerRepository: Repository<Viewer>,
    @InjectRepository(ViewerOAuth, 'default')
    private viewerOAuthRepository: Repository<ViewerOAuth>,
    private whitelistService: WhitelistService,
  ) {}

  /**
   * 按模板主键解析所属账号 userId（观众端素材上传凭证等；不做管理员归属校验）
   */
  async getTemplateOwnerUserIdByTemplateId(
    templateId: number,
  ): Promise<string | null> {
    const tpl = await this.templateRepository.findOne({
      where: { id: templateId },
      select: { userId: true },
    });
    return tpl?.userId ?? null;
  }

  // ─── 管理端：模板 CRUD ──────────────────────────────────────────────────────

  async createTemplate(dto: CreateColumnFormTemplateDto, userId: string) {
    try {
      const template = this.templateRepository.create({
        name: dto.name,
        description: dto.description || '',
        fields: dto.fields,
        userId,
      });
      const saved = await this.templateRepository.save(template);
      return portResult.success('创建表单模板成功', { template: saved });
    } catch (error: unknown) {
      this.handleError(error, '创建表单模板失败');
    }
  }

  async findAllTemplates(dto: QueryColumnFormTemplateDto, userId: string) {
    try {
      const { page = 1, pageSize = 20, keyword } = dto;
      const trimmedKeyword = keyword?.trim();
      let list: ColumnFormTemplate[];
      let total: number;
      if (trimmedKeyword) {
        const kw = `%${trimmedKeyword}%`;
        const qb = this.templateRepository
          .createQueryBuilder('tpl')
          .where('tpl.userId = :userId', { userId })
          .andWhere('(tpl.name LIKE :kw OR tpl.description LIKE :kw)', { kw });
        list = await qb
          .orderBy('tpl.created_at', 'DESC')
          .skip((page - 1) * pageSize)
          .take(pageSize)
          .getMany();
        total = await qb.getCount();
      } else {
        [list, total] = await this.templateRepository.findAndCount({
          where: { userId },
          order: { created_at: 'DESC' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        });
      }
      if (!list.length) {
        return portResult.success('获取表单模板列表成功', { list, total });
      }

      const templateIds = list.map((tpl) => tpl.id);

      // 统计每个模板被专栏引用的次数（video_column.form_template_id）
      const usedRows = await this.videoColumnRepository
        .createQueryBuilder('column')
        .select('column.formTemplateId', 'templateId')
        .addSelect('COUNT(*)', 'count')
        .where('column.formTemplateId IN (:...templateIds)', { templateIds })
        .groupBy('column.formTemplateId')
        .getRawMany<{ templateId: number; count: string }>();

      const usedCountMap = new Map<number, number>();
      for (const row of usedRows) {
        usedCountMap.set(Number(row.templateId), Number(row.count));
      }

      // 统计每个模板的总提交人数（viewer_form_record.form_template_id）
      const submitRows = await this.recordRepository
        .createQueryBuilder('record')
        .select('record.formTemplateId', 'templateId')
        // 列表列名是“总提交人数”，同一观众在多个专栏提交时只计一次。
        .addSelect('COUNT(DISTINCT record.viewerId)', 'count')
        .where('record.formTemplateId IN (:...templateIds)', { templateIds })
        .groupBy('record.formTemplateId')
        .getRawMany<{ templateId: number; count: string }>();

      const submitCountMap = new Map<number, number>();
      for (const row of submitRows) {
        submitCountMap.set(Number(row.templateId), Number(row.count));
      }

      const listWithStats = list.map((tpl) => ({
        ...tpl,
        yesterdaySubmitCount: 0, // 列表不统计昨日提交，仅详情接口返回
        referencedCount: usedCountMap.get(tpl.id) ?? 0,
        submitCount: submitCountMap.get(tpl.id) ?? 0,
      }));

      return portResult.success('获取表单模板列表成功', {
        list: listWithStats,
        total,
      });
    } catch (error: unknown) {
      this.handleError(error, '获取表单模板列表失败');
    }
  }

  async findOneTemplate(id: number, userId: string) {
    try {
      const template = await this.templateRepository.findOne({
        where: { id, userId },
      });
      if (!template) {
        throw new HttpException('模板不存在', HttpStatus.NOT_FOUND);
      }

      // 被引用次数：专栏中使用该模板的数量
      const referencedCount = await this.videoColumnRepository.count({
        where: { formTemplateId: id },
      });

      // 总提交次数：该模板下的登记记录总数
      const submitCount = await this.recordRepository.count({
        where: { formTemplateId: id },
      });

      // 昨日提交次数：昨日 00:00:00（UTC）至今日 00:00:00（UTC）内的提交数
      const now = new Date();
      const todayStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      const yesterdayStart = new Date(todayStart);
      yesterdayStart.setUTCDate(yesterdayStart.getUTCDate() - 1);

      const yesterdaySubmitCount = await this.recordRepository
        .createQueryBuilder('record')
        .where('record.formTemplateId = :id', { id })
        .andWhere('record.created_at >= :yesterdayStart', {
          yesterdayStart,
        })
        .andWhere('record.created_at < :todayStart', { todayStart })
        .getCount();

      const templateWithStats = {
        ...template,
        yesterdaySubmitCount,
        submitCount,
        referencedCount,
      };

      return portResult.success('获取模板详情成功', {
        template: templateWithStats,
      });
    } catch (error: unknown) {
      this.handleError(error, '获取模板详情失败');
    }
  }

  async updateTemplate(
    id: number,
    dto: UpdateColumnFormTemplateDto,
    userId: string,
  ) {
    try {
      const template = await this.templateRepository.findOne({
        where: { id, userId },
      });
      if (!template) {
        throw new HttpException('模板不存在', HttpStatus.NOT_FOUND);
      }
      if (dto.name !== undefined) template.name = dto.name;
      if (dto.description !== undefined) template.description = dto.description;
      if (dto.fields !== undefined) template.fields = dto.fields;
      await this.templateRepository.save(template);
      return portResult.success('更新模板成功');
    } catch (error: unknown) {
      this.handleError(error, '更新模板失败');
    }
  }

  /**
   * 尝试删除单个模板：不存在或仍被专栏使用时返回对应状态，成功删除返回 deleted。
   * DB 外键 ON DELETE SET NULL：删除模板后登记记录保留，form_template_id 置空
   */
  private async removeOneTemplateIfDeletable(
    id: number,
    userId: string,
  ): Promise<
    | { status: 'deleted' }
    | { status: 'not_found' }
    | { status: 'in_use'; count: number }
  > {
    const template = await this.templateRepository.findOne({
      where: { id, userId },
    });
    if (!template) {
      return { status: 'not_found' };
    }
    const usingCount = await this.videoColumnRepository.count({
      where: { formTemplateId: id },
    });
    if (usingCount > 0) {
      return { status: 'in_use', count: usingCount };
    }
    await this.templateRepository.remove(template);
    return { status: 'deleted' };
  }

  async removeTemplate(id: number, userId: string) {
    try {
      const outcome = await this.removeOneTemplateIfDeletable(id, userId);
      if (outcome.status === 'not_found') {
        throw new HttpException('模板不存在', HttpStatus.NOT_FOUND);
      }
      if (outcome.status === 'in_use') {
        throw new HttpException(
          `该模板已被 ${outcome.count} 个专栏使用，请先解除关联后再删除`,
          HttpStatus.BAD_REQUEST,
        );
      }
      return portResult.success('删除模板成功');
    } catch (error: unknown) {
      this.handleError(error, '删除模板失败');
    }
  }

  /**
   * 批量删除模板：跳过不存在或仍被专栏使用的 ID，返回实际删除条数。
   */
  async removeTemplatesBatch(ids: number[], userId: string) {
    try {
      const uniqueIds = [...new Set(ids)];
      let deletedCount = 0;
      for (const id of uniqueIds) {
        const outcome = await this.removeOneTemplateIfDeletable(id, userId);
        if (outcome.status === 'deleted') {
          deletedCount++;
        }
      }
      return portResult.success('批量删除模板完成', { deletedCount });
    } catch (error: unknown) {
      this.handleError(error, '批量删除模板失败');
    }
  }

  // ─── 管理端：登记记录管理 ────────────────────────────────────────────────────

  /**
   * 按专栏 id、模版 id 或观众 id 分页查询登记记录列表（公共逻辑）
   * @param filter 按专栏、按模板或按观众筛选（按观众时仅返回当前账号模板下的记录）
   * @param dto 分页、状态、关键词；status 为 0/1/2 时筛选对应状态（0-待审核，1-已通过，2-已拒绝）
   */
  private async getFormRecordsInternal(
    filter:
      | { type: 'column'; columnId: number }
      | { type: 'template'; templateId: number }
      | { type: 'viewer'; viewerId: string; userId: string },
    dto: QueryViewerFormRecordDto,
    userId: string,
  ): Promise<{ list: unknown[]; total: number; pendingReviewCount: number }> {
    const { page = 1, pageSize = 20, status, keyword } = dto;
    const trimmedKeyword =
      filter.type === 'viewer' ? undefined : keyword?.trim();

    const qb = this.recordRepository
      .createQueryBuilder('record')
      .select([
        'record.id',
        'record.columnId',
        'record.viewerId',
        'record.formTemplateId',
        'record.status',
        'record.reviewNote',
        'record.created_at',
        'record.updated_at',
      ])
      .leftJoinAndSelect('record.formTemplate', 'template');

    if (trimmedKeyword) {
      qb.leftJoin(Viewer, 'viewer', 'viewer.id = record.viewer_id');
    }

    qb.orderBy('record.created_at', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    if (filter.type === 'column') {
      qb.where('record.column_id = :columnId', { columnId: filter.columnId });
    } else if (filter.type === 'template') {
      qb.where('record.form_template_id = :templateId', {
        templateId: filter.templateId,
      });
    } else {
      qb.leftJoin('record.videoColumn', 'vc')
        .leftJoin('vc.classify', 'classify')
        .leftJoin('classify.user', 'ownerUser')
        .where('record.viewer_id = :viewerId', { viewerId: filter.viewerId })
        .andWhere(
          '(template.user_id = :templateOwnerUserId OR (record.form_template_id IS NULL AND ownerUser.userId = :templateOwnerUserId))',
          { templateOwnerUserId: filter.userId },
        );
    }

    // 支持按状态筛选：0-待审核，1-已通过，2-已拒绝（显式判断避免 status=0 被忽略）
    if (status !== undefined && status !== null) {
      qb.andWhere('record.status = :status', { status: Number(status) });
    }

    if (trimmedKeyword) {
      qb.andWhere('viewer.nickname LIKE :nicknameKw', {
        nicknameKw: `%${trimmedKeyword}%`,
      });
    }

    const [records, total] = await qb.getManyAndCount();

    const viewerIds = [...new Set(records.map((r) => r.viewerId))];
    const viewers = viewerIds.length
      ? await this.viewerRepository.find({
          where: viewerIds.map((id) => ({ id })),
          select: ['id', 'nickname', 'phone', 'avatar'],
        })
      : [];

    const viewerMap = new Map(viewers.map((v) => [v.id, v]));

    const weixinOpenIds =
      viewerIds.length > 0
        ? await this.viewerOAuthRepository.find({
            where: {
              viewer_id: In(viewerIds),
              provider: OAuthProvider.WEIXIN,
            },
            select: ['viewer_id', 'openid'],
          })
        : [];
    const openIdMap = new Map(
      weixinOpenIds.map((o) => [o.viewer_id, o.openid]),
    );

    // 用户姓名（real_name）按当前账号从 viewer_to_user 取（PQYO-23196）
    const realNameRows = viewerIds.length
      ? await this.viewerRepository.manager.find(ViewerToUser, {
          where: { userId, viewerId: In(viewerIds) },
          select: ['viewerId', 'realName'],
        })
      : [];
    const realNameMap = new Map(
      realNameRows.map((r) => [r.viewerId, r.realName || '']),
    );

    const list = records.map((record) => {
      const viewer = viewerMap.get(record.viewerId) ?? null;
      const weixinOpenId = openIdMap.get(record.viewerId) ?? null;
      const { formData: _omit, ...rest } = record as ViewerFormRecord & {
        formData?: Record<string, unknown>;
      };
      return {
        ...rest,
        viewer: viewer
          ? {
              ...viewer,
              weixinOpenId,
              realName: realNameMap.get(record.viewerId) || '',
            }
          : null,
      };
    });

    let pendingReviewCount: number;
    if (filter.type === 'viewer') {
      pendingReviewCount = await this.recordRepository
        .createQueryBuilder('record')
        .leftJoin('record.formTemplate', 'template')
        .leftJoin('record.videoColumn', 'vc')
        .leftJoin('vc.classify', 'classify')
        .leftJoin('classify.user', 'ownerUser')
        .where('record.viewer_id = :viewerId', { viewerId: filter.viewerId })
        .andWhere(
          '(template.user_id = :userId OR (record.form_template_id IS NULL AND ownerUser.userId = :userId))',
          { userId: filter.userId },
        )
        .andWhere('record.status = :status', {
          status: ViewerFormRecordStatus.PENDING_REVIEW,
        })
        .getCount();
    } else {
      pendingReviewCount = await this.recordRepository.count({
        where:
          filter.type === 'column'
            ? {
                columnId: filter.columnId,
                status: ViewerFormRecordStatus.PENDING_REVIEW,
              }
            : {
                formTemplateId: filter.templateId,
                status: ViewerFormRecordStatus.PENDING_REVIEW,
              },
      });
    }

    return { list, total, pendingReviewCount };
  }

  async getFormRecords(
    columnId: number,
    dto: QueryViewerFormRecordDto,
    userId: string,
  ) {
    try {
      await this.assertColumnOwnedByUser(columnId, userId);
      const result = await this.getFormRecordsInternal(
        { type: 'column', columnId },
        dto,
        userId,
      );
      return portResult.success('获取信息登记记录成功', result);
    } catch (error: unknown) {
      this.handleError(error, '获取信息登记记录失败');
    }
  }

  async getFormRecordsByTemplateId(
    templateId: number,
    dto: QueryViewerFormRecordDto,
    userId: string,
  ) {
    try {
      const template = await this.templateRepository.findOne({
        where: { id: templateId, userId },
      });
      if (!template) {
        throw new HttpException('模板不存在或无权限', HttpStatus.NOT_FOUND);
      }
      const result = await this.getFormRecordsInternal(
        { type: 'template', templateId },
        dto,
        userId,
      );
      return portResult.success('获取信息登记记录成功', result);
    } catch (error: unknown) {
      this.handleError(error, '获取信息登记记录失败');
    }
  }

  /**
   * 按观众 id 分页查询其信息登记记录（仅当前账号名下模板产生的记录）
   */
  async getFormRecordsByViewerId(
    viewerId: string,
    dto: QueryViewerFormRecordDto,
    userId: string,
  ) {
    try {
      const trimmed = viewerId?.trim();
      if (!trimmed) {
        throw new HttpException('观众ID不能为空', HttpStatus.BAD_REQUEST);
      }
      const result = await this.getFormRecordsInternal(
        { type: 'viewer', viewerId: trimmed, userId },
        dto,
        userId,
      );
      return portResult.success('获取信息登记记录成功', result);
    } catch (error: unknown) {
      this.handleError(error, '获取信息登记记录失败');
    }
  }

  /**
   * 按模板 id 获取使用该模板的专栏列表（分页）
   * - 只允许模板所属账号访问
   * - 返回每个专栏已收集的信息登记记录数量
   */
  async getColumnsByTemplateId(
    templateId: number,
    dto: QueryColumnFormTemplateDto,
    userId: string,
  ) {
    try {
      const template = await this.templateRepository.findOne({
        where: { id: templateId, userId },
      });
      if (!template) {
        throw new HttpException('模板不存在或无权限', HttpStatus.NOT_FOUND);
      }

      const { page = 1, pageSize = 20 } = dto;

      const [columns, total] = await this.videoColumnRepository.findAndCount({
        where: { formTemplateId: templateId },
        order: { created_at: 'DESC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      if (!columns.length) {
        return portResult.success('获取使用该模板的专栏列表成功', {
          list: [],
          total,
        });
      }

      const submitCounts = await Promise.all(
        columns.map((column) =>
          this.recordRepository.count({
            where: {
              columnId: column.columnId,
              formTemplateId: templateId,
            },
          }),
        ),
      );

      const list = columns.map((column, index) => ({
        columnId: column.columnId,
        rid: column.rid,
        columnName: column.columnName,
        coverUrl: column.coverUrl,
        shelfStatus: column.shelfStatus,
        shelfAt: column.shelfAt ?? null,
        submitCount: submitCounts[index] ?? 0,
      }));

      return portResult.success('获取使用该模板的专栏列表成功', {
        list,
        total,
      });
    } catch (error: unknown) {
      this.handleError(error, '获取使用该模板的专栏列表失败');
    }
  }

  /**
   * 根据信息登记记录 id 获取单条提交内容（含 formData）
   */
  async getFormRecordContent(recordId: number, userId: string) {
    try {
      const record = await this.recordRepository.findOne({
        where: { id: recordId },
        relations: ['formTemplate'],
      });
      if (!record) {
        throw new HttpException('登记记录不存在', HttpStatus.NOT_FOUND);
      }
      const template: ColumnFormTemplate | null =
        record.formTemplate ??
        (record.formTemplateId != null
          ? await this.templateRepository.findOne({
              where: { id: record.formTemplateId },
            })
          : null);
      if (template) {
        if (template.userId !== userId) {
          throw new HttpException(
            '登记记录不存在或无权限',
            HttpStatus.NOT_FOUND,
          );
        }
      } else {
        if (record.columnId == null) {
          throw new HttpException(
            '登记记录不存在或无权限',
            HttpStatus.NOT_FOUND,
          );
        }
        const column = await this.videoColumnRepository.findOne({
          where: { columnId: record.columnId },
          relations: ['classify', 'classify.user'],
        });
        const ownerUserId = column?.classify?.user?.userId;
        if (!column || ownerUserId !== userId) {
          throw new HttpException(
            '登记记录不存在或无权限',
            HttpStatus.NOT_FOUND,
          );
        }
      }

      const viewer = await this.viewerRepository.findOne({
        where: { id: record.viewerId },
        select: ['id', 'nickname', 'phone', 'avatar'],
      });
      let weixinOpenId: string | null = null;
      if (record.viewerId) {
        const oauth = await this.viewerOAuthRepository.findOne({
          where: {
            viewer_id: record.viewerId,
            provider: OAuthProvider.WEIXIN,
          },
          select: ['openid'],
        });
        weixinOpenId = oauth?.openid ?? null;
      }

      const viewerPayload = viewer
        ? {
            ...viewer,
            weixinOpenId,
            realName:
              (
                await this.viewerRepository.manager.findOne(ViewerToUser, {
                  where: { userId, viewerId: record.viewerId },
                  select: ['realName'],
                })
              )?.realName || '',
          }
        : null;

      return portResult.success('获取信息登记记录内容成功', {
        ...record,
        formTemplate: template,
        viewer: viewerPayload,
      });
    } catch (error: unknown) {
      this.handleError(error, '获取信息登记记录内容失败');
    }
  }

  /**
   * 当前账号下、已开启审核且仍有待审记录的专栏。
   * 小程序信息审核收件箱用：只返回专栏名和待审人数。
   */
  async listPendingReviewColumns(userId: string) {
    const normalizedUserId = (userId || '').trim();
    if (!normalizedUserId) {
      return portResult.success('', { list: [], totalPending: 0 });
    }
    try {
      const rows = await this.videoColumnRepository
        .createQueryBuilder('videoColumn')
        .innerJoin('videoColumn.classify', 'classify')
        .innerJoin('classify.user', 'owner')
        .innerJoin(
          ViewerFormRecord,
          'record',
          'record.columnId = videoColumn.columnId AND record.status = :pending',
          { pending: ViewerFormRecordStatus.PENDING_REVIEW },
        )
        .where('owner.userId = :userId', { userId: normalizedUserId })
        .andWhere('videoColumn.formNeedReview = :needReview', { needReview: 1 })
        .select('videoColumn.columnId', 'columnId')
        .addSelect('videoColumn.columnName', 'columnName')
        .addSelect('COUNT(record.id)', 'pendingCount')
        .groupBy('videoColumn.columnId')
        .addGroupBy('videoColumn.columnName')
        .orderBy('COUNT(record.id)', 'DESC')
        .addOrderBy('videoColumn.columnId', 'DESC')
        .getRawMany<Record<string, unknown>>();

      const list = rows
        .map((row) => ({
          columnId: Number(readRawColumn(row, 'columnId')),
          columnName: readRawText(row, 'columnName'),
          pendingCount: Number(readRawColumn(row, 'pendingCount')) || 0,
        }))
        .filter((item) => item.columnId > 0 && item.pendingCount > 0);
      const totalPending = list.reduce(
        (sum, item) => sum + item.pendingCount,
        0,
      );
      return portResult.success('', { list, totalPending });
    } catch (error: unknown) {
      this.handleError(error, '获取待审核专栏失败');
    }
  }

  async reviewFormRecord(
    recordId: number,
    dto: ReviewFormRecordDto,
    userId: string,
  ) {
    try {
      const record = await this.recordRepository.findOne({
        where: { id: recordId },
        relations: ['formTemplate'],
      });
      if (!record) {
        throw new HttpException('登记记录不存在', HttpStatus.NOT_FOUND);
      }
      await this.assertRecordOwnedByUser(record, userId);
      if (record.status !== ViewerFormRecordStatus.PENDING_REVIEW) {
        throw new HttpException(
          '该记录不在待审核状态，无法审核',
          HttpStatus.BAD_REQUEST,
        );
      }
      record.status = dto.status;
      record.reviewNote = dto.reviewNote || '';
      await this.recordRepository.save(record);
      return portResult.success('审核成功');
    } catch (error: unknown) {
      this.handleError(error, '审核失败');
    }
  }

  /** 专栏 classify.user 必须是当前账号。 */
  private async assertColumnOwnedByUser(columnId: number, userId: string) {
    const column = await this.videoColumnRepository.findOne({
      where: { columnId },
      relations: ['classify', 'classify.user'],
    });
    if (column?.classify?.user?.userId !== userId) {
      throw new HttpException('专栏不存在或无权限', HttpStatus.NOT_FOUND);
    }
  }

  /** 模板属于当前账号，或记录挂在当前账号的专栏上。 */
  private async assertRecordOwnedByUser(
    record: ViewerFormRecord,
    userId: string,
  ) {
    const template =
      record.formTemplate ??
      (record.formTemplateId != null
        ? await this.templateRepository.findOne({
            where: { id: record.formTemplateId },
          })
        : null);
    if (template) {
      if (template.userId !== userId) {
        throw new HttpException('登记记录不存在或无权限', HttpStatus.NOT_FOUND);
      }
      return;
    }
    if (record.columnId == null) {
      throw new HttpException('登记记录不存在或无权限', HttpStatus.NOT_FOUND);
    }
    const column = await this.videoColumnRepository.findOne({
      where: { columnId: record.columnId },
      relations: ['classify', 'classify.user'],
    });
    if (column?.classify?.user?.userId !== userId) {
      throw new HttpException('登记记录不存在或无权限', HttpStatus.NOT_FOUND);
    }
  }

  /**
   * 根据模版 id 和专栏 id 流式下载观众表单提交记录（CSV -> Gzip）
   * 流程：db stream -> csv-stringify -> gzip -> response
   */
  async createFormRecordsDownloadStream(
    templateId: number,
    columnId: number | undefined,
    userId: string,
  ): Promise<{ stream: Readable; filename: string }> {
    const template = await this.templateRepository.findOne({
      where: { id: templateId, userId },
    });
    if (!template) {
      throw new HttpException('模板不存在或无权限', HttpStatus.NOT_FOUND);
    }
    let downloadName = template.name;
    if (columnId !== undefined) {
      const column = await this.videoColumnRepository.findOne({
        where: { columnId, formTemplateId: templateId },
      });
      if (!column) {
        throw new HttpException(
          '专栏不存在、未使用该模板或无权限',
          HttpStatus.NOT_FOUND,
        );
      }
      downloadName = column.columnName;
    }

    const filename = this.sanitizeDownloadFilename(downloadName) + '.csv.gz';
    const columns = this.buildCsvColumns(template.fields);
    const stringifier = stringify({
      header: true,
      columns,
      bom: true,
    });
    const gzip = createGzip();
    stringifier.pipe(gzip);

    const qb = this.recordRepository
      .createQueryBuilder('record')
      .where('record.form_template_id = :templateId', { templateId })
      .orderBy('record.created_at', 'ASC');
    if (columnId !== undefined) {
      qb.andWhere('record.column_id = :columnId', { columnId });
    }

    setImmediate(() => {
      qb.stream()
        .then((dbStream: Readable) => {
          dbStream.on('data', (row: ViewerFormRecordStreamRow) => {
            const record = this.mapStreamRowToRecord(row);
            const csvRow = this.recordToCsvRow(record, template.fields);
            if (!stringifier.write(csvRow)) {
              dbStream.pause();
              stringifier.once('drain', () => dbStream.resume());
            }
          });
          dbStream.on('end', () => stringifier.end());
          dbStream.on('error', (err) => {
            stringifier.destroy(err);
          });
        })
        .catch((err: unknown) => {
          stringifier.destroy(
            err instanceof Error ? err : new Error(String(err)),
          );
        });
    });

    return { stream: gzip, filename };
  }

  private sanitizeDownloadFilename(name: string): string {
    const sanitized = (name ?? '').replace(/[/\\:*?"<>|]/g, '_').trim();
    return sanitized || 'form_records';
  }

  private buildCsvColumns(
    fields: FormField[],
  ): { key: string; header: string }[] {
    const base = [
      { key: 'viewerId', header: '观众ID' },
      { key: 'created_at', header: '提交时间' },
      { key: 'status', header: '状态' },
    ];
    const formColumns = (fields ?? []).map((f) => ({
      key: f.fieldKey,
      header: f.fieldLabel,
    }));
    return [...base, ...formColumns];
  }

  private static readonly STATUS_LABELS: Record<
    ViewerFormRecordStatus,
    string
  > = {
    [ViewerFormRecordStatus.PENDING_REVIEW]: '待审核',
    [ViewerFormRecordStatus.APPROVED]: '已通过',
    [ViewerFormRecordStatus.REJECTED]: '已拒绝',
  };

  /** QueryBuilder stream 返回的 row 使用表别名前缀（record_*），需映射为实体字段名 */
  private mapStreamRowToRecord(
    row: ViewerFormRecordStreamRow,
  ): ViewerFormRecord {
    let formData: Record<string, unknown> = {};
    if (row.record_form_data != null) {
      try {
        formData =
          typeof row.record_form_data === 'string'
            ? (JSON.parse(row.record_form_data) as Record<string, unknown>)
            : row.record_form_data;
      } catch {
        formData = {};
      }
    }
    return {
      id: row.record_id,
      columnId: row.record_column_id,
      viewerId: row.record_viewer_id,
      formTemplateId: row.record_form_template_id,
      formData,
      status: row.record_status,
      reviewNote: row.record_review_note ?? '',
      created_at: row.record_created_at as Date,
      updated_at: row.record_updated_at as Date,
    } as ViewerFormRecord;
  }

  /** 制表符前缀，使 WPS/Excel 将单元格识别为文本，避免长数字变科学计数法、时间被截断 */
  private static readonly CSV_TEXT_PREFIX = '\t';

  private recordToCsvRow(
    record: ViewerFormRecord,
    fields: FormField[],
  ): Record<string, string> {
    const created_at = this.formatCreatedAtForCsv(record.created_at);
    const row: Record<string, string> = {
      viewerId: record.viewerId ?? '',
      created_at,
      status:
        ColumnFormTemplateService.STATUS_LABELS[record.status] ??
        String(record.status),
    };
    const formData = record.formData ?? {};
    for (const f of fields ?? []) {
      const val = formData[f.fieldKey];
      row[f.fieldKey] = this.formatFormValueForCsv(val);
    }
    return row;
  }

  /** 格式化为「YYYY-MM-DD HH:mm:ss」并加制表符前缀，避免 WPS/Excel 按日期时间解析导致显示不全（如只显示 44:22.7） */
  private formatCreatedAtForCsv(
    created_at: Date | string | null | undefined,
  ): string {
    if (created_at == null) return '';
    const prefix = ColumnFormTemplateService.CSV_TEXT_PREFIX;
    if (created_at instanceof Date) {
      const y = created_at.getFullYear();
      const m = String(created_at.getMonth() + 1).padStart(2, '0');
      const d = String(created_at.getDate()).padStart(2, '0');
      const h = String(created_at.getHours()).padStart(2, '0');
      const min = String(created_at.getMinutes()).padStart(2, '0');
      const s = String(created_at.getSeconds()).padStart(2, '0');
      return `${prefix}${y}-${m}-${d} ${h}:${min}:${s}`;
    }
    const str = String(created_at).trim();
    if (!str) return '';
    const normalized = str.replace(
      /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})[.,]?\d*Z?$/i,
      '$1',
    );
    return `${prefix}${normalized}`;
  }

  /** 将表单值安全转为 CSV 单元格字符串，避免对象被转成 [object Object]；长数字加制表符前缀防止 WPS/Excel 显示为科学计数法。 */
  private formatFormValueForCsv(val: unknown): string {
    if (val === undefined || val === null) return '';
    if (Array.isArray(val)) {
      return val.map((v) => this.formatFormValueForCsv(v)).join(';');
    }
    if (typeof val === 'object') return JSON.stringify(val);
    const prim = val as string | number | boolean | symbol | bigint;
    const str = String(prim);
    const prefix = ColumnFormTemplateService.CSV_TEXT_PREFIX;
    if (typeof val === 'number' && Number.isInteger(val) && val >= 1e9) {
      return `${prefix}${str}`;
    }
    if (typeof val === 'string' && /^\d{10,}$/.test(val)) {
      return `${prefix}${str}`;
    }
    return str;
  }

  // ─── 观众端 ─────────────────────────────────────────────────────────────────

  /**
   * 获取观众对当前专栏的信息登记状态
   *
   * 完整流程（对应流程图）：
   * 1. 专栏无模板 → 不需要信息登记，可直接观看
   * 2. 查询观众是否有登记记录
   *    ├─ 已有记录：
   *    │   ├─ 不需要审核 → 通过，可观看
   *    │   ├─ 待审核     → 无法观看，等待审核
   *    │   ├─ 已通过     → 可观看
   *    │   └─ 已拒绝     → 进入「需填写」分支（同未填写逻辑）
   *    └─ 未有记录（未填写 / 被拒绝）：
   *        ├─ 已订阅 → 马上弹出（required=true, showTiming='now'）
   *        └─ 未订阅：
   *            ├─ formShowBeforeSubscribe=true  → 订阅前弹出（required=true, showTiming='before_subscribe'）
   *            └─ formShowBeforeSubscribe=false → 订阅后弹出（required=false, showTiming='after_subscribe'）
   */
  async getViewerFormStatus(
    rid: string,
    viewerId: string,
  ): Promise<
    ReturnType<typeof portResult.success<ViewerFormStatusResponseDto>>
  > {
    try {
      const column = await this.videoColumnRepository.findOne({
        where: { rid },
        relations: ['formTemplate'],
        select: {
          columnId: true,
          rid: true,
          formTemplateId: true,
          formNeedReview: true,
          formShowBeforeSubscribe: true,
          formTemplate: {
            id: true,
            name: true,
            description: true,
            fields: true,
            created_at: true,
            updated_at: true,
          },
        },
      });

      if (!column) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      // 专栏未配置表单模板 → 不需要信息登记
      if (!column.formTemplateId || !column.formTemplate) {
        return portResult.success('获取信息登记状态成功', {
          required: false,
          canWatch: true,
        });
      }

      // 查询观众是否有登记记录
      const record = await this.recordRepository.findOne({
        where: { columnId: column.columnId, viewerId },
        order: { created_at: 'DESC' },
      });

      // ── 已有记录且不是被拒绝状态 ────────────────────────────────────────────
      if (record && record.status !== ViewerFormRecordStatus.REJECTED) {
        if (!column.formNeedReview) {
          // 不需要审核 → 直接通过
          return portResult.success('获取信息登记状态成功', {
            required: false,
            recordStatus: 'approved',
            canWatch: true,
          });
        }

        switch (record.status) {
          case ViewerFormRecordStatus.APPROVED:
            return portResult.success('获取信息登记状态成功', {
              required: false,
              recordStatus: 'approved',
              canWatch: true,
            });

          case ViewerFormRecordStatus.PENDING_REVIEW:
          default:
            // 待审核 → 无法观看，等待管理员审核
            return portResult.success('获取信息登记状态成功', {
              required: false,
              recordStatus: 'pending_review',
              canWatch: false,
            });
        }
      }

      // ── 未填写 或 已被拒绝：需要根据「是否已订阅」决定弹出时机 ─────────────────
      const isRejected = record?.status === ViewerFormRecordStatus.REJECTED;

      // 查询订阅状态
      const isSubscribed = await this.videoColumnToViewerRepository.exists({
        where: {
          videoColumn: { columnId: column.columnId },
          viewer: { id: viewerId },
        },
      });

      const formTemplatePayload =
        column.formTemplate as unknown as ViewerFormStatusResponseDto['formTemplate'];
      const rejectedExtra = isRejected
        ? { lastFormData: record.formData, reviewNote: record.reviewNote }
        : {};

      if (isSubscribed) {
        // 已订阅 → 马上弹出（无论 formShowBeforeSubscribe 配置如何）
        return portResult.success('获取信息登记状态成功', {
          required: true,
          recordStatus: isRejected ? 'rejected' : 'not_submitted',
          canWatch: !column.formNeedReview,
          showTiming: 'now',
          formTemplate: formTemplatePayload,
          ...rejectedExtra,
        });
      }

      // 未订阅：根据配置决定弹出时机
      if (column.formShowBeforeSubscribe) {
        // 配置为「订阅前弹出」→ 马上弹出（进入页面即弹窗）
        return portResult.success('获取信息登记状态成功', {
          required: true,
          recordStatus: isRejected ? 'rejected' : 'not_submitted',
          canWatch: !column.formNeedReview,
          showTiming: 'before_subscribe',
          formTemplate: formTemplatePayload,
          ...rejectedExtra,
        });
      }

      // 配置为「订阅后弹出」→ 当前不弹窗，等观众订阅后再触发
      return portResult.success('获取信息登记状态成功', {
        required: false,
        recordStatus: isRejected ? 'rejected' : 'not_submitted',
        canWatch: !column.formNeedReview,
        showTiming: 'after_subscribe',
      });
    } catch (error: unknown) {
      this.handleError(error, '获取信息登记状态失败');
    }
  }

  /**
   * 观众提交信息登记表单
   * 若表单中包含非空手机号，会同步调用 updateViewerPhone 更新观众手机号
   */
  async submitViewerForm(
    rid: string,
    viewerId: string,
    dto: SubmitViewerFormDto,
  ) {
    try {
      const column = await this.videoColumnRepository.findOne({
        select: {
          columnId: true,
          formNeedReview: true,
          formTemplateId: true,
          formTemplate: true,
          classify: { classifyId: true, user: { userId: true } },
        },
        where: { rid },
        relations: ['formTemplate', 'classify', 'classify.user'],
      });

      if (!column) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }
      if (!column.formTemplateId || !column.formTemplate) {
        throw new HttpException('该专栏未开启信息登记', HttpStatus.BAD_REQUEST);
      }

      // 校验表单数据是否符合模板要求
      this.validateFormData(dto.formData, column.formTemplate.fields);

      // 查询是否存在旧记录（upsert：专栏下每位观众至多一条；若历史曾产生重复行则取 updated_at 最新）
      const existing = await this.recordRepository.findOne({
        where: { columnId: column.columnId, viewerId },
        order: { updated_at: 'DESC' },
      });

      const initialStatus = column.formNeedReview
        ? ViewerFormRecordStatus.PENDING_REVIEW
        : ViewerFormRecordStatus.APPROVED;

      if (existing) {
        existing.formData = dto.formData;
        existing.formTemplateId = column.formTemplateId;
        existing.status = initialStatus;
        existing.reviewNote = '';
        await this.recordRepository.save(existing);
      } else {
        const record = this.recordRepository.create({
          columnId: column.columnId,
          viewerId,
          formTemplateId: column.formTemplateId,
          formData: dto.formData,
          status: initialStatus,
          reviewNote: '',
        });
        await this.recordRepository.save(record);
      }

      const message = column.formNeedReview
        ? '提交成功，请等待审核'
        : '提交成功';

      const phone = this.extractPhoneFromFormData(
        dto.formData,
        column.formTemplate.fields,
      );
      if (phone) {
        try {
          await this.whitelistService.updateViewerPhone({
            viewerId,
            phone,
            userId: column.classify?.user?.userId,
          });
        } catch (error) {
          if (error instanceof HttpException && error.getStatus() === 403) {
            throw error;
          }
          console.log(error);
        }
      }
      return portResult.success(message, {
        needReview: column.formNeedReview,
        canWatch: !column.formNeedReview,
      });
    } catch (error: unknown) {
      this.handleError(error, '提交信息登记失败');
    }
  }

  /**
   * 观众按模板提交表单（不关联专栏）；每次提交新增一条记录
   */
  async submitStandaloneViewerForm(
    viewerId: string,
    dto: SubmitStandaloneViewerFormDto,
  ) {
    try {
      const template = await this.templateRepository.findOne({
        where: { id: dto.formTemplateId },
      });
      if (!template) {
        throw new HttpException('表单模板不存在', HttpStatus.NOT_FOUND);
      }

      this.validateFormData(dto.formData, template.fields);

      const record = this.recordRepository.create({
        columnId: null,
        viewerId,
        formTemplateId: template.id,
        formData: dto.formData,
        status: ViewerFormRecordStatus.APPROVED,
        reviewNote: '',
      });
      const saved = await this.recordRepository.save(record);

      const phone = this.extractPhoneFromFormData(
        dto.formData,
        template.fields,
      );
      if (phone) {
        try {
          await this.whitelistService.updateViewerPhone({
            viewerId,
            phone,
          });
        } catch (error) {
          console.log(error);
        }
      }

      return portResult.success('提交成功', {
        recordId: saved.id,
      });
    } catch (error: unknown) {
      this.handleError(error, '提交表单失败');
    }
  }

  /**
   * 从表单数据中提取手机号（模板中类型为 phone 的字段，且值非空）
   */
  private extractPhoneFromFormData(
    formData: Record<string, unknown>,
    fields: ColumnFormTemplate['fields'],
  ): string | null {
    const phoneField = fields.find((f) => f.fieldType === FormFieldType.PHONE);
    if (!phoneField) return null;
    const value = formData[phoneField.fieldKey];
    if (value == null) return null;
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    const str = String(value).trim();
    return str === '' ? null : str;
  }

  // ─── 私有工具 ────────────────────────────────────────────────────────────────

  private validateFormData(
    formData: Record<string, unknown>,
    fields: ColumnFormTemplate['fields'],
  ) {
    for (const field of fields) {
      const value = formData[field.fieldKey];
      this.validateSingleFormData({ value, field });
    }
  }

  private validateSingleFormData(options: {
    value: unknown;
    field: FormField;
  }) {
    const { value, field } = options;
    const requiredResult = this.validateRequired(value, field);
    if (!requiredResult) return;
    this.validateTextMaxLength(value, field);
    this.validatePhone(value, field);
    this.validateEmail(value, field);
    this.validateRadio(value, field);
    this.validateCheckbox(value, field);
    this.validateRegion(value, field);
    this.validateImage(value, field);
  }

  private validateRequired(value: unknown, field: FormField): boolean {
    const isBlank =
      value === undefined ||
      value === null ||
      value === '' ||
      (Array.isArray(value) && value.length === 0);
    if (field.required) {
      if (isBlank) {
        throwViewerFormValidationError(
          ViewerFormValidationCode.FIELD_REQUIRED,
          {
            fieldKey: field.fieldKey,
            fieldLabel: field.fieldLabel,
          },
          `字段"${field.fieldLabel}"为必填项`,
        );
      } else {
        return true;
      }
    } else {
      return !isBlank;
    }
  }

  private validateTextMaxLength(value: unknown, field: FormField): void {
    const isTextType =
      field.fieldType === FormFieldType.NAME ||
      field.fieldType === FormFieldType.TEXT ||
      field.fieldType === FormFieldType.TEXTAREA;
    if (
      isTextType &&
      field.maxLength &&
      typeof value === 'string' &&
      value.length > field.maxLength
    ) {
      throwViewerFormValidationError(
        ViewerFormValidationCode.TEXT_MAX_LENGTH,
        {
          fieldKey: field.fieldKey,
          fieldLabel: field.fieldLabel,
          maxLength: field.maxLength,
        },
        `字段"${field.fieldLabel}"不能超过 ${field.maxLength} 个字符`,
      );
    }
  }

  private validatePhone(value: unknown, field: FormField): void {
    if (field.fieldType !== FormFieldType.PHONE || typeof value !== 'string')
      return;
    if (!isInternationalPhone(value)) {
      throwViewerFormValidationError(
        ViewerFormValidationCode.PHONE_INVALID,
        {
          fieldKey: field.fieldKey,
          fieldLabel: field.fieldLabel,
        },
        `字段"${field.fieldLabel}"手机号格式不正确`,
      );
    }
  }

  private validateEmail(value: unknown, field: FormField): void {
    if (field.fieldType !== FormFieldType.EMAIL || typeof value !== 'string')
      return;
    if (!isEmail(value)) {
      throwViewerFormValidationError(
        ViewerFormValidationCode.EMAIL_INVALID,
        {
          fieldKey: field.fieldKey,
          fieldLabel: field.fieldLabel,
        },
        `字段"${field.fieldLabel}"邮箱格式不正确`,
      );
    }
  }

  private validateRadio(value: unknown, field: FormField): void {
    if (field.fieldType !== FormFieldType.RADIO || !field.options?.length)
      return;
    if (!field.options.includes(value as string)) {
      throwViewerFormValidationError(
        ViewerFormValidationCode.RADIO_OUT_OF_RANGE,
        {
          fieldKey: field.fieldKey,
          fieldLabel: field.fieldLabel,
        },
        `字段"${field.fieldLabel}"的值不在允许范围内`,
      );
    }
  }

  private validateCheckbox(value: unknown, field: FormField): void {
    if (field.fieldType !== FormFieldType.CHECKBOX || !field.options?.length)
      return;
    const vals = Array.isArray(value) ? value : [value];
    for (const v of vals) {
      if (!field.options.includes(v as string)) {
        throwViewerFormValidationError(
          ViewerFormValidationCode.CHECKBOX_ILLEGAL_OPTION,
          {
            fieldKey: field.fieldKey,
            fieldLabel: field.fieldLabel,
          },
          `字段"${field.fieldLabel}"包含非法选项`,
        );
      }
    }
  }

  private validateRegion(value: unknown, field: FormField): void {
    if (field.fieldType !== FormFieldType.REGION || !field.options?.length)
      return;
    const vals = Array.isArray(value) ? (value as string[]) : [value as string];
    for (const v of vals) {
      if (typeof v === 'string' && !field.options.includes(v)) {
        throwViewerFormValidationError(
          ViewerFormValidationCode.REGION_OUT_OF_RANGE,
          {
            fieldKey: field.fieldKey,
            fieldLabel: field.fieldLabel,
          },
          `字段"${field.fieldLabel}"的值不在允许范围内`,
        );
      }
    }
  }

  private validateImage(value: unknown, field: FormField): void {
    if (field.fieldType !== FormFieldType.IMAGE || value === '') return;
    const urls = Array.isArray(value) ? (value as string[]) : [value as string];
    for (const url of urls) {
      if (typeof url !== 'string' || !url.startsWith('http')) {
        throwViewerFormValidationError(
          ViewerFormValidationCode.IMAGE_INVALID_URL,
          {
            fieldKey: field.fieldKey,
            fieldLabel: field.fieldLabel,
          },
          `字段"${field.fieldLabel}"图片格式不正确，需为有效 URL`,
        );
      }
    }
  }

  private handleError(error: unknown, defaultMsg: string): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof Error) {
      throw new HttpException(
        error.message || defaultMsg,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
    throw new HttpException(defaultMsg, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
