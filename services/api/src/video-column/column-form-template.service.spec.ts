jest.mock('../config/runtime-settings', () => ({
  __esModule: true,
  default: { getCuplayerMysqlDatabase: () => 'test_db' },
}));

jest.mock('os', () => ({
  ...(jest.requireActual('os') as object),
  networkInterfaces: jest.fn(() => ({ eth0: [{ address: '127.0.0.1' }] })),
}));

// Avoid circular load: video-column.entity pulls create-video-column.dto -> column-form-template.dto -> column-form-template.entity
jest.mock('./entities/video-column.entity', () => ({
  VideoColumn: class VideoColumn {},
  VideoColumnToViewer: class VideoColumnToViewer {},
}));

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HttpException, HttpStatus } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ColumnFormTemplateService } from './column-form-template.service';
import { WhitelistService } from './whitelist.service';
import { Readable } from 'stream';
import { createGunzip } from 'zlib';
import {
  ColumnFormTemplate,
  ViewerFormRecord,
  ViewerFormRecordStatus,
} from './entities/column-form-template.entity';
import { VideoColumn, VideoColumnToViewer } from './entities/video-column.entity';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';

describe('ColumnFormTemplateService', () => {
  let service: ColumnFormTemplateService;
  let templateRepository: jest.Mocked<Repository<ColumnFormTemplate>>;
  let recordRepository: jest.Mocked<Repository<ViewerFormRecord>>;
  let videoColumnRepository: jest.Mocked<Repository<VideoColumn>>;
  let videoColumnToViewerRepository: jest.Mocked<Repository<VideoColumnToViewer>>;
  let viewerRepository: jest.Mocked<Repository<Viewer>>;
  let viewerOAuthRepository: jest.Mocked<Repository<ViewerOAuth>>;
  let whitelistService: jest.Mocked<Pick<WhitelistService, 'updateViewerPhone'>>;

  const mockTemplate: Partial<ColumnFormTemplate> = {
    id: 1,
    name: '测试模板',
    userId: 'user-1',
    fields: [
      { fieldKey: 'name', fieldLabel: '姓名', fieldType: 'text' as any, required: true },
      { fieldKey: 'phone', fieldLabel: '手机', fieldType: 'phone' as any, required: true },
    ],
  };

  const mockColumn: Partial<VideoColumn> = {
    columnId: 1,
    rid: 'rid-abc',
    columnName: '我的专栏',
    formTemplateId: 1,
    formNeedReview: false,
    classify: { classifyId: 1, user: { userId: 'user-1' } } as VideoColumn['classify'],
  };

  const mockRecord: Partial<ViewerFormRecord> = {
    id: 1,
    viewerId: 'viewer-1',
    columnId: 1,
    formTemplateId: 1,
    formData: { name: '张三', phone: '13800138000' },
    status: ViewerFormRecordStatus.APPROVED,
    created_at: new Date('2026-03-09T10:00:00.000Z'),
  };

  beforeEach(async () => {
    const mockStream = new Readable({
      objectMode: false,
      read() {},
    });
    const mockQb = {
      select: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      stream: jest.fn().mockResolvedValue(
        (() => {
          const r = new Readable({ objectMode: true, read() {} });
          setImmediate(() => {
            // QueryBuilder stream 返回的是带表别名前缀的原始行（record_*），与实体字段名不一致
            r.push({
              record_id: mockRecord.id,
              record_column_id: mockRecord.columnId,
              record_viewer_id: mockRecord.viewerId,
              record_form_template_id: mockRecord.formTemplateId,
              record_form_data:
                typeof mockRecord.formData === 'object'
                  ? JSON.stringify(mockRecord.formData)
                  : mockRecord.formData,
              record_status: mockRecord.status,
              record_review_note: '',
              record_created_at: mockRecord.created_at,
              record_updated_at: mockRecord.created_at,
            });
            r.push(null);
          });
          return r;
        })(),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ColumnFormTemplateService,
        {
          provide: getRepositoryToken(ColumnFormTemplate, 'default'),
          useValue: {
            findOne: jest.fn(),
            findAndCount: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            remove: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue({
              where: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              orderBy: jest.fn().mockReturnThis(),
              skip: jest.fn().mockReturnThis(),
              take: jest.fn().mockReturnThis(),
              getMany: jest.fn().mockResolvedValue([]),
              getCount: jest.fn().mockResolvedValue(0),
            }),
          },
        },
        {
          provide: getRepositoryToken(ViewerFormRecord, 'default'),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            count: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue(mockQb),
          },
        },
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: {
            findOne: jest.fn(),
            findAndCount: jest.fn(),
            count: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnThis(),
              addSelect: jest.fn().mockReturnThis(),
              where: jest.fn().mockReturnThis(),
              groupBy: jest.fn().mockReturnThis(),
              getRawMany: jest.fn().mockResolvedValue([]),
            }),
          },
        },
        {
          provide: getRepositoryToken(VideoColumnToViewer, 'default'),
          useValue: {
            exists: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Viewer, 'default'),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
            manager: { find: jest.fn().mockResolvedValue([]) },
          },
        },
        {
          provide: getRepositoryToken(ViewerOAuth, 'default'),
          useValue: {
            find: jest.fn(),
          },
        },
        {
          provide: WhitelistService,
          useValue: {
            updateViewerPhone: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get(ColumnFormTemplateService);
    templateRepository = module.get(getRepositoryToken(ColumnFormTemplate, 'default'));
    recordRepository = module.get(getRepositoryToken(ViewerFormRecord, 'default'));
    videoColumnRepository = module.get(getRepositoryToken(VideoColumn, 'default'));
    videoColumnToViewerRepository = module.get(
      getRepositoryToken(VideoColumnToViewer, 'default'),
    );
    viewerRepository = module.get(getRepositoryToken(Viewer, 'default'));
    viewerOAuthRepository = module.get(
      getRepositoryToken(ViewerOAuth, 'default'),
    );
    whitelistService = module.get(WhitelistService);

    jest.clearAllMocks();
  });

  describe('removeTemplate', () => {
    it('should throw NOT_FOUND when template does not exist', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(service.removeTemplate(1, 'user-1')).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '模板不存在',
      });

      expect(templateRepository.remove).not.toHaveBeenCalled();
    });

    it('should throw BAD_REQUEST when a column still uses the template', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.count as jest.Mock).mockResolvedValue(2);

      await expect(service.removeTemplate(1, 'user-1')).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        message: '该模板已被 2 个专栏使用，请先解除关联后再删除',
      });

      expect(templateRepository.remove).not.toHaveBeenCalled();
    });

    it('should remove the template without deleting viewer form records', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.count as jest.Mock).mockResolvedValue(0);
      (templateRepository.remove as jest.Mock).mockResolvedValue(undefined);

      const result = await service.removeTemplate(1, 'user-1');

      expect(result.success).toBe(true);
      expect(templateRepository.remove).toHaveBeenCalledWith(mockTemplate);
    });
  });

  describe('removeTemplatesBatch', () => {
    it('should return deletedCount 0 when all ids are missing or in use', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      const result = await service.removeTemplatesBatch([1, 2], 'user-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ deletedCount: 0 });
      expect(templateRepository.remove).not.toHaveBeenCalled();
    });

    it('should dedupe ids and count only successful removals', async () => {
      const template2 = { ...mockTemplate, id: 2 };
      (templateRepository.findOne as jest.Mock).mockImplementation(
        async ({ where }: { where: { id: number } }) => {
          if (where.id === 1) return mockTemplate;
          if (where.id === 2) return template2;
          return null;
        },
      );
      (videoColumnRepository.count as jest.Mock).mockImplementation(
        async ({ where }: { where: { formTemplateId: number } }) =>
          where.formTemplateId === 1 ? 1 : 0,
      );
      (templateRepository.remove as jest.Mock).mockResolvedValue(undefined);

      const result = await service.removeTemplatesBatch([1, 1, 2], 'user-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ deletedCount: 1 });
      expect(templateRepository.remove).toHaveBeenCalledTimes(1);
      expect(templateRepository.remove).toHaveBeenCalledWith(template2);
    });

    it('should delete all when none are in use', async () => {
      const template2 = { ...mockTemplate, id: 2 };
      (templateRepository.findOne as jest.Mock).mockImplementation(
        async ({ where }: { where: { id: number } }) => {
          if (where.id === 1) return mockTemplate;
          if (where.id === 2) return template2;
          return null;
        },
      );
      (videoColumnRepository.count as jest.Mock).mockResolvedValue(0);
      (templateRepository.remove as jest.Mock).mockResolvedValue(undefined);

      const result = await service.removeTemplatesBatch([1, 2], 'user-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ deletedCount: 2 });
      expect(templateRepository.remove).toHaveBeenCalledTimes(2);
    });
  });

  describe('findOneTemplate', () => {
    it('should throw NOT_FOUND when template does not exist', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(service.findOneTemplate(1, 'user-1')).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '模板不存在',
      });

      expect(templateRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1, userId: 'user-1' },
      });
    });

    it('should return template with yesterdaySubmitCount, submitCount, referencedCount', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.count as jest.Mock).mockResolvedValue(3);
      (recordRepository.count as jest.Mock).mockResolvedValue(120);
      (recordRepository.createQueryBuilder as jest.Mock).mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(5),
      });

      const result = await service.findOneTemplate(1, 'user-1');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.template).toMatchObject({
        ...mockTemplate,
        yesterdaySubmitCount: 5,
        submitCount: 120,
        referencedCount: 3,
      });
      expect(videoColumnRepository.count).toHaveBeenCalledWith({
        where: { formTemplateId: 1 },
      });
      expect(recordRepository.count).toHaveBeenCalledWith({
        where: { formTemplateId: 1 },
      });
      expect(recordRepository.createQueryBuilder).toHaveBeenCalledWith('record');
    });
  });

  describe('getTemplateOwnerUserIdByTemplateId', () => {
    it('should return null when template does not exist', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);
      await expect(service.getTemplateOwnerUserIdByTemplateId(9)).resolves.toBeNull();
      expect(templateRepository.findOne).toHaveBeenCalledWith({
        where: { id: 9 },
        select: { userId: true },
      });
    });

    it('should return owner userId when template exists', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue({
        userId: 'owner-xyz',
      });
      await expect(service.getTemplateOwnerUserIdByTemplateId(1)).resolves.toBe(
        'owner-xyz',
      );
    });
  });

  describe('findAllTemplates', () => {
    it('should return list and total without keyword using findAndCount', async () => {
      (templateRepository.findAndCount as jest.Mock).mockResolvedValue([
        [mockTemplate],
        1,
      ]);
      (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([{ templateId: 1, count: '2' }]),
      });
      const recordCountQuery = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([{ templateId: 1, count: '10' }]),
      };
      (recordRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        recordCountQuery,
      );

      const result = await service.findAllTemplates(
        { page: 1, pageSize: 20 },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data?.list).toHaveLength(1);
      expect(result.data?.total).toBe(1);
      expect(templateRepository.findAndCount).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        order: { created_at: 'DESC' },
        skip: 0,
        take: 20,
      });
      expect(templateRepository.createQueryBuilder).not.toHaveBeenCalled();
      expect(recordCountQuery.addSelect).toHaveBeenCalledWith(
        'COUNT(DISTINCT record.viewerId)',
        'count',
      );
    });

    it('should filter by keyword (name or description) when keyword provided', async () => {
      const mockQb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockTemplate]),
        getCount: jest.fn().mockResolvedValue(1),
      };
      (templateRepository.createQueryBuilder as jest.Mock).mockReturnValue(mockQb);
      (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([{ templateId: 1, count: '0' }]),
      });
      (recordRepository.createQueryBuilder as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([{ templateId: 1, count: '0' }]),
      });

      const result = await service.findAllTemplates(
        { page: 1, pageSize: 20, keyword: ' 测试 ' },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data?.list).toHaveLength(1);
      expect(result.data?.total).toBe(1);
      expect(templateRepository.createQueryBuilder).toHaveBeenCalledWith('tpl');
      expect(mockQb.where).toHaveBeenCalledWith('tpl.userId = :userId', {
        userId: 'user-1',
      });
      expect(mockQb.andWhere).toHaveBeenCalledWith(
        '(tpl.name LIKE :kw OR tpl.description LIKE :kw)',
        { kw: '%测试%' },
      );
      expect(templateRepository.findAndCount).not.toHaveBeenCalled();
    });
  });

  describe('createFormRecordsDownloadStream', () => {
    it('should throw NOT_FOUND when template does not exist or user has no permission', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.createFormRecordsDownloadStream(1, 1, 'user-1'),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '模板不存在或无权限',
      });

      expect(templateRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1, userId: 'user-1' },
      });
      expect(videoColumnRepository.findOne).not.toHaveBeenCalled();
    });

    it('should throw NOT_FOUND when column does not exist or does not use the template', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.createFormRecordsDownloadStream(1, 1, 'user-1'),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '专栏不存在、未使用该模板或无权限',
      });

      expect(videoColumnRepository.findOne).toHaveBeenCalledWith({
        where: { columnId: 1, formTemplateId: 1 },
      });
    });

    it('should return stream and filename ending with .csv.gz based on column name', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(mockColumn);

      const result = await service.createFormRecordsDownloadStream(1, 1, 'user-1');

      expect(result).toHaveProperty('stream');
      expect(result).toHaveProperty('filename', '我的专栏.csv.gz');
      expect(result.stream).toBeInstanceOf(Readable);

      expect(recordRepository.createQueryBuilder).toHaveBeenCalledWith('record');
    });

    it('should sanitize column name for filename (invalid chars replaced)', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue({
        ...mockColumn,
        columnName: '专栏/名称:测试',
      });

      const result = await service.createFormRecordsDownloadStream(1, 1, 'user-1');

      expect(result.filename).toBe('专栏_名称_测试.csv.gz');
    });

    it('should use fallback filename when column name is empty after sanitize', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue({
        ...mockColumn,
        columnName: '   ',
      });

      const result = await service.createFormRecordsDownloadStream(1, 1, 'user-1');

      expect(result.filename).toBe('form_records.csv.gz');
    });

    it('should produce valid gzip stream that can be consumed', (done) => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(mockColumn);

      service.createFormRecordsDownloadStream(1, 1, 'user-1').then(({ stream }) => {
        const gunzip = createGunzip();
        const chunks: Buffer[] = [];
        stream
          .pipe(gunzip)
          .on('data', (chunk: Buffer) => chunks.push(chunk))
          .on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            expect(text).toContain('观众ID');
            expect(text).toContain('提交时间');
            expect(text).toContain('状态');
            expect(text).toContain('姓名');
            expect(text).toContain('手机');
            expect(text).toContain('viewer-1');
            expect(text).toContain('已通过');
            expect(text).toContain('张三');
            expect(text).toContain('13800138000');
            done();
          })
          .on('error', done);
      });
    }, 5000);

    it('should download all template records when columnId is omitted', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(mockColumn);

      const result = await service.createFormRecordsDownloadStream(
        1,
        undefined,
        'user-1',
      );

      expect(result.filename).toBe('测试模板.csv.gz');
      expect(videoColumnRepository.findOne).not.toHaveBeenCalled();
      const qb = (recordRepository.createQueryBuilder as jest.Mock).mock
        .results[0].value;
      expect(qb.andWhere).not.toHaveBeenCalledWith(
        'record.column_id = :columnId',
        expect.anything(),
      );
    });
  });

  describe('getColumnsByTemplateId', () => {
    it('should throw NOT_FOUND when template does not exist or user has no permission', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getColumnsByTemplateId(1, { page: 1, pageSize: 20 } as any, 'user-1'),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '模板不存在或无权限',
      });

      expect(templateRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1, userId: 'user-1' },
      });
    });

    it('should return empty list when no columns use the template', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findAndCount as jest.Mock).mockResolvedValue([
        [],
        0,
      ]);

      const result = await service.getColumnsByTemplateId(
        1,
        { page: 1, pageSize: 20 } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ list: [], total: 0 });
      expect(videoColumnRepository.findAndCount).toHaveBeenCalledWith({
        where: { formTemplateId: 1 },
        order: { created_at: 'DESC' },
        skip: 0,
        take: 20,
      });
    });

    it('should return columns with submitCount calculated per column', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (videoColumnRepository.findAndCount as jest.Mock).mockResolvedValue([
        [
          { ...(mockColumn as VideoColumn), rid: 'ABC12345', shelfStatus: 1 },
          {
            ...(mockColumn as VideoColumn),
            columnId: 2,
            columnName: '第二个专栏',
            rid: 'DEF67890',
            shelfStatus: 0,
          },
        ],
        2,
      ]);
      (recordRepository.count as jest.Mock)
        .mockResolvedValueOnce(22)
        .mockResolvedValueOnce(1);

      const result = await service.getColumnsByTemplateId(
        1,
        { page: 1, pageSize: 20 } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        list: [
          {
            columnId: 1,
            rid: 'ABC12345',
            columnName: '我的专栏',
            coverUrl: undefined,
            shelfStatus: 1,
            shelfAt: null,
            submitCount: 22,
          },
          {
            columnId: 2,
            rid: 'DEF67890',
            columnName: '第二个专栏',
            coverUrl: undefined,
            shelfStatus: 0,
            shelfAt: null,
            submitCount: 1,
          },
        ],
        total: 2,
      });
      expect(recordRepository.count).toHaveBeenCalledTimes(2);
      expect(recordRepository.count).toHaveBeenNthCalledWith(1, {
        where: { columnId: 1, formTemplateId: 1 },
      });
      expect(recordRepository.count).toHaveBeenNthCalledWith(2, {
        where: { columnId: 2, formTemplateId: 1 },
      });
    });
  });

  describe('getFormRecordsByTemplateId', () => {
    it('should throw NOT_FOUND when template does not exist or user has no permission', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getFormRecordsByTemplateId(
          1,
          { page: 1, pageSize: 20 } as any,
          'user-1',
        ),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '模板不存在或无权限',
      });

      expect(templateRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1, userId: 'user-1' },
      });
    });

    it('should return list, total and pendingReviewCount', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (viewerRepository.find as jest.Mock).mockResolvedValue([]);
      (recordRepository.count as jest.Mock).mockResolvedValue(5);

      const result = await service.getFormRecordsByTemplateId(
        1,
        { page: 1, pageSize: 20 } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data).toMatchObject({
        list: [],
        total: 0,
        pendingReviewCount: 5,
      });
      expect(recordRepository.count).toHaveBeenCalledWith({
        where: {
          formTemplateId: 1,
          status: ViewerFormRecordStatus.PENDING_REVIEW,
        },
      });
    });

    it('should attach viewer realName from viewer_to_user (PQYO-23196 23576)', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (recordRepository.count as jest.Mock).mockResolvedValue(0);
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest
          .fn()
          .mockResolvedValue([
            [{ id: 1, viewerId: 'viewer-1', formTemplateId: 1, status: 0 }],
            1,
          ]),
      };
      (recordRepository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (viewerRepository.find as jest.Mock).mockResolvedValue([
        { id: 'viewer-1', nickname: '昵称', phone: '138', avatar: '' },
      ]);
      (viewerOAuthRepository.find as jest.Mock).mockResolvedValue([]);
      ((viewerRepository as any).manager.find as jest.Mock).mockResolvedValue([
        { viewerId: 'viewer-1', realName: '小敏' },
      ]);

      const result = await service.getFormRecordsByTemplateId(
        1,
        { page: 1, pageSize: 20 } as any,
        'user-1',
      );

      expect((viewerRepository as any).manager.find).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-1' }),
        }),
      );
      expect((result.data.list[0] as any).viewer).toMatchObject({
        id: 'viewer-1',
        realName: '小敏',
      });
    });

    it('should join viewer and apply nickname LIKE when keyword is provided', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (viewerRepository.find as jest.Mock).mockResolvedValue([]);
      (recordRepository.count as jest.Mock).mockResolvedValue(0);

      const leftJoin = jest.fn().mockReturnThis();
      const andWhere = jest.fn().mockReturnThis();
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin,
        where: jest.fn().mockReturnThis(),
        andWhere,
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      (recordRepository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      await service.getFormRecordsByTemplateId(
        1,
        { page: 1, pageSize: 20, keyword: '  张  ' } as any,
        'user-1',
      );

      expect(leftJoin).toHaveBeenCalledWith(
        Viewer,
        'viewer',
        'viewer.id = record.viewer_id',
      );
      expect(andWhere).toHaveBeenCalledWith('viewer.nickname LIKE :nicknameKw', {
        nicknameKw: '%张%',
      });
    });
  });

  describe('getFormRecordsByViewerId', () => {
    it('should throw BAD_REQUEST when viewerId is empty', async () => {
      await expect(
        service.getFormRecordsByViewerId('  ', { page: 1, pageSize: 20 } as any, 'user-1'),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        message: '观众ID不能为空',
      });
    });

    it('should return list scoped to templates owned by user', async () => {
      (viewerRepository.find as jest.Mock).mockResolvedValue([]);
      (recordRepository.count as jest.Mock).mockResolvedValue(0);

      const andWhere = jest.fn().mockReturnThis();
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere,
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      (recordRepository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      const countQb = {
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
      };
      (recordRepository.createQueryBuilder as jest.Mock)
        .mockReturnValueOnce(qb)
        .mockReturnValueOnce(countQb);

      const result = await service.getFormRecordsByViewerId(
        'viewer-1',
        { page: 1, pageSize: 20 } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data).toMatchObject({
        list: [],
        total: 0,
        pendingReviewCount: 0,
      });
      expect(qb.where).toHaveBeenCalledWith('record.viewer_id = :viewerId', {
        viewerId: 'viewer-1',
      });
      expect(qb.leftJoin).toHaveBeenCalledWith('record.videoColumn', 'vc');
      expect(qb.leftJoin).toHaveBeenCalledWith('vc.classify', 'classify');
      expect(qb.leftJoin).toHaveBeenCalledWith('classify.user', 'ownerUser');
      expect(andWhere).toHaveBeenCalledWith(
        '(template.user_id = :templateOwnerUserId OR (record.form_template_id IS NULL AND ownerUser.userId = :templateOwnerUserId))',
        { templateOwnerUserId: 'user-1' },
      );
      expect(countQb.leftJoin).toHaveBeenCalledWith('record.formTemplate', 'template');
      expect(countQb.leftJoin).toHaveBeenCalledWith('record.videoColumn', 'vc');
      expect(countQb.leftJoin).toHaveBeenCalledWith('vc.classify', 'classify');
      expect(countQb.leftJoin).toHaveBeenCalledWith('classify.user', 'ownerUser');
      expect(countQb.where).toHaveBeenCalledWith('record.viewer_id = :viewerId', {
        viewerId: 'viewer-1',
      });
    });

    it('should ignore keyword for viewer filter (no nickname join)', async () => {
      (viewerRepository.find as jest.Mock).mockResolvedValue([]);
      (recordRepository.count as jest.Mock).mockResolvedValue(0);

      const leftJoin = jest.fn().mockReturnThis();
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin,
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      const countQb = {
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
      };
      (recordRepository.createQueryBuilder as jest.Mock)
        .mockReturnValueOnce(qb)
        .mockReturnValueOnce(countQb);

      await service.getFormRecordsByViewerId(
        'viewer-1',
        { page: 1, pageSize: 20, keyword: '  张  ' } as any,
        'user-1',
      );

      expect(leftJoin).toHaveBeenCalledWith('record.videoColumn', 'vc');
      expect(leftJoin).toHaveBeenCalledWith('vc.classify', 'classify');
      expect(leftJoin).toHaveBeenCalledWith('classify.user', 'ownerUser');
    });
  });

  describe('submitViewerForm', () => {
    const rid = 'rid-abc';
    const viewerId = 'viewer-1';
    const columnWithTemplate = {
      ...mockColumn,
      formTemplate: mockTemplate,
    } as VideoColumn & { formTemplate: ColumnFormTemplate };

    it('should throw NOT_FOUND when column does not exist', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.submitViewerForm(rid, viewerId, { formData: { name: '张三' } } as any),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '专栏不存在',
      });

      expect(videoColumnRepository.findOne).toHaveBeenCalledWith({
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
    });

    it('should throw BAD_REQUEST when column has no form template', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue({
        ...mockColumn,
        formTemplateId: null,
        formTemplate: null,
      });

      await expect(
        service.submitViewerForm(rid, viewerId, { formData: { name: '张三' } } as any),
      ).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        message: '该专栏未开启信息登记',
      });
    });

    it('should save record and not call updateViewerPhone when formData has no phone field', async () => {
      const templateWithoutPhone = {
        ...mockTemplate,
        fields: [{ fieldKey: 'name', fieldLabel: '姓名', fieldType: 'text' as any, required: true }],
      };
      const columnNoPhone = { ...mockColumn, formTemplate: templateWithoutPhone } as VideoColumn & {
        formTemplate: ColumnFormTemplate;
      };
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(columnNoPhone);
      (recordRepository.findOne as jest.Mock).mockResolvedValue(null);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o }));
      (recordRepository.save as jest.Mock).mockResolvedValue(undefined);

      const result = await service.submitViewerForm(rid, viewerId, {
        formData: { name: '张三' },
      } as any);

      expect(result.success).toBe(true);
      expect(result.data).toMatchObject({ needReview: false, canWatch: true });
      expect(recordRepository.save).toHaveBeenCalled();
      expect(whitelistService.updateViewerPhone).not.toHaveBeenCalled();
    });

    it('should save record and not call updateViewerPhone when phone is empty string', async () => {
      const templateWithOptionalPhone = {
        ...mockTemplate,
        fields: [
          { fieldKey: 'name', fieldLabel: '姓名', fieldType: 'text' as any, required: true },
          { fieldKey: 'phone', fieldLabel: '手机', fieldType: 'phone' as any, required: false },
        ],
      };
      const columnOptionalPhone = {
        ...mockColumn,
        formTemplate: templateWithOptionalPhone,
      } as VideoColumn & { formTemplate: ColumnFormTemplate };
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(columnOptionalPhone);
      (recordRepository.findOne as jest.Mock).mockResolvedValue(null);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o }));
      (recordRepository.save as jest.Mock).mockResolvedValue(undefined);

      const result = await service.submitViewerForm(rid, viewerId, {
        formData: { name: '张三', phone: '' },
      } as any);

      expect(result.success).toBe(true);
      expect(whitelistService.updateViewerPhone).not.toHaveBeenCalled();
    });

    it('should save record and call updateViewerPhone when formData has non-empty phone', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(columnWithTemplate);
      (recordRepository.findOne as jest.Mock).mockResolvedValue(null);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o }));
      (recordRepository.save as jest.Mock).mockResolvedValue(undefined);

      const result = await service.submitViewerForm(rid, viewerId, {
        formData: { name: '张三', phone: '13800138000' },
      } as any);

      expect(result.success).toBe(true);
      expect(result.data).toMatchObject({ needReview: false, canWatch: true });
      expect(recordRepository.save).toHaveBeenCalled();
      expect(whitelistService.updateViewerPhone).toHaveBeenCalledWith({
        viewerId,
        phone: '13800138000',
        userId: 'user-1',
      });
    });

    it('should accept a Mexico 10-digit phone on form submit', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(columnWithTemplate);
      (recordRepository.findOne as jest.Mock).mockResolvedValue(null);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o }));
      (recordRepository.save as jest.Mock).mockResolvedValue(undefined);

      const result = await service.submitViewerForm(rid, viewerId, {
        formData: { name: 'Ana', phone: '5512345678' },
      } as any);

      expect(result.success).toBe(true);
      expect(whitelistService.updateViewerPhone).toHaveBeenCalledWith({
        viewerId,
        phone: '5512345678',
        userId: 'user-1',
      });
    });

    it('should rethrow forbidden when phone bind is blocked', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(columnWithTemplate);
      (recordRepository.findOne as jest.Mock).mockResolvedValue(null);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o }));
      (recordRepository.save as jest.Mock).mockResolvedValue(undefined);
      (whitelistService.updateViewerPhone as jest.Mock).mockRejectedValueOnce(
        new HttpException('您已被拉黑，无法访问', HttpStatus.FORBIDDEN),
      );

      await expect(
        service.submitViewerForm(rid, viewerId, {
          formData: { name: '张三', phone: '13800138000' },
        } as any),
      ).rejects.toMatchObject({
        status: HttpStatus.FORBIDDEN,
        message: '您已被拉黑，无法访问',
      });
    });

    it('should pass order when looking up existing record for upsert', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue(columnWithTemplate);
      (recordRepository.findOne as jest.Mock).mockResolvedValue(null);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o }));
      (recordRepository.save as jest.Mock).mockResolvedValue(undefined);

      await service.submitViewerForm(rid, viewerId, {
        formData: { name: '张三', phone: '13800138000' },
      } as any);

      expect(recordRepository.findOne).toHaveBeenCalledWith({
        where: { columnId: mockColumn.columnId, viewerId },
        order: { updated_at: 'DESC' },
      });
    });
  });

  describe('submitStandaloneViewerForm', () => {
    const viewerId = 'viewer-1';

    it('should throw NOT_FOUND when template does not exist', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.submitStandaloneViewerForm(viewerId, {
          formTemplateId: 99,
          formData: { name: '张三' },
        } as any),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: '表单模板不存在',
      });
    });

    it('should throw BAD_REQUEST with validation code when required field missing', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);

      let caught: unknown;
      try {
        await service.submitStandaloneViewerForm(viewerId, {
          formTemplateId: 1,
          formData: { name: '', phone: '13800138000' },
        } as any);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(HttpException);
      expect((caught as HttpException).getResponse()).toMatchObject({
        code: 'VIEWER_FORM_FIELD_REQUIRED',
        params: { fieldKey: 'name', fieldLabel: '姓名' },
      });
    });

    it('should insert record with null columnId and return recordId', async () => {
      (templateRepository.findOne as jest.Mock).mockResolvedValue(mockTemplate);
      (recordRepository.create as jest.Mock).mockImplementation((o) => ({ ...o, id: 42 }));
      (recordRepository.save as jest.Mock).mockImplementation(async (r) => r);

      const result = await service.submitStandaloneViewerForm(viewerId, {
        formTemplateId: 1,
        formData: { name: '李四', phone: '13900139000' },
      } as any);

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ recordId: 42 });
      expect(recordRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          columnId: null,
          viewerId,
          formTemplateId: 1,
          formData: { name: '李四', phone: '13900139000' },
        }),
      );
      expect(whitelistService.updateViewerPhone).toHaveBeenCalledWith({
        viewerId,
        phone: '13900139000',
      });
    });
  });

  describe('getFormRecords', () => {
    it('rejects a column owned by another account', async () => {
      (videoColumnRepository.findOne as jest.Mock).mockResolvedValue({
        columnId: 3,
        classify: { user: { userId: 'other-user' } },
      });

      await expect(
        service.getFormRecords(3, { page: 1, pageSize: 20 } as any, 'user-1'),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
      });
    });
  });

  describe('listPendingReviewColumns', () => {
    it('returns owned columns that still have pending reviews', async () => {
      const qb = {
        innerJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        addGroupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([
          { columnId: '3', columnName: '专栏A', pendingCount: '2' },
          { videoColumn_columnId: 8, videoColumn_columnName: '专栏B', pendingCount: 1 },
        ]),
      };
      (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      const result = await service.listPendingReviewColumns(' user-1 ');

      expect(qb.where).toHaveBeenCalledWith('owner.userId = :userId', {
        userId: 'user-1',
      });
      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        list: [
          { columnId: 3, columnName: '专栏A', pendingCount: 2 },
          { columnId: 8, columnName: '专栏B', pendingCount: 1 },
        ],
        totalPending: 3,
      });
    });

    it('returns an empty inbox for a blank user', async () => {
      const result = await service.listPendingReviewColumns('  ');
      expect(result.data).toEqual({ list: [], totalPending: 0 });
      expect(videoColumnRepository.createQueryBuilder).not.toHaveBeenCalled();
    });
  });

  describe('reviewFormRecord', () => {
    it('rejects a record owned by another account', async () => {
      (recordRepository.findOne as jest.Mock).mockResolvedValue({
        id: 9,
        status: ViewerFormRecordStatus.PENDING_REVIEW,
        formTemplate: { userId: 'other-user' },
        formTemplateId: 1,
      });

      await expect(
        service.reviewFormRecord(9, { status: 1 } as any, 'user-1'),
      ).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
      });
      expect(recordRepository.save).not.toHaveBeenCalled();
    });

    it('approves a pending record owned by the account', async () => {
      const record = {
        id: 9,
        status: ViewerFormRecordStatus.PENDING_REVIEW,
        formTemplate: { userId: 'user-1' },
        formTemplateId: 1,
        reviewNote: '',
      };
      (recordRepository.findOne as jest.Mock).mockResolvedValue(record);
      (recordRepository.save as jest.Mock).mockImplementation(async (row) => row);

      const result = await service.reviewFormRecord(
        9,
        { status: 1, reviewNote: '' } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(record.status).toBe(1);
      expect(recordRepository.save).toHaveBeenCalledWith(record);
    });
  });

});
