import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CustomPage, CustomPageStatus } from './entity/custom-page.entity';
import { CustomPageService } from './custom-page.service';
import {
  ChatWithLlmDto,
  CreateCustomPageDto,
  CustomPageListDto,
  ModifyTextWithLlmDto,
  PublishCustomPageDto,
  UpdateCustomPageDto,
} from './dto/custom-page.dto';
import { CosService } from '../cos/cos.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { CensorService } from '../censor/censor.service';

const mockCreate = jest.fn();
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  }));
});
jest.mock('../cos/cos.service', () => {
  return {
    CosService: jest.fn().mockImplementation(() => ({
      deleteMaterialPreviewObject: jest.fn(),
    })),
  };
});

describe('CustomPageService', () => {
  let service: CustomPageService;
  let repository: jest.Mocked<Repository<CustomPage>>;
  let cosService: jest.Mocked<Pick<CosService, 'deleteMaterialPreviewObject'>>;
  let materialCdnService: jest.Mocked<Pick<MaterialCdnService, 'enqueue'>>;
  let watchCdnPurgeService: jest.Mocked<
    Pick<WatchCdnPurgeService, 'purgeCustomPages'>
  >;
  let censorService: jest.Mocked<
    Pick<CensorService, 'checkDefaultBadword'>
  >;

  const createMockRepository = () =>
    ({
      findAndCount: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    }) as unknown as jest.Mocked<Repository<CustomPage>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomPageService,
        {
          provide: getRepositoryToken(CustomPage, 'polyv'),
          useValue: createMockRepository(),
        },
        {
          provide: CosService,
          useValue: {
            deleteMaterialPreviewObject: jest.fn(),
          },
        },
        {
          provide: MaterialCdnService,
          useValue: {
            enqueue: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: WatchCdnPurgeService,
          useValue: {
            purgeCustomPages: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: CensorService,
          useValue: {
            checkDefaultBadword: jest.fn().mockResolvedValue({ ok: true }),
          },
        },
      ],
    }).compile();

    service = module.get<CustomPageService>(CustomPageService);
    repository = module.get(
      getRepositoryToken(CustomPage, 'polyv'),
    ) as jest.Mocked<Repository<CustomPage>>;
    cosService = module.get(CosService) as any;
    materialCdnService = module.get(MaterialCdnService) as any;
    watchCdnPurgeService = module.get(WatchCdnPurgeService) as any;
    censorService = module.get(CensorService) as any;

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getList', () => {
    it('should query list with keyword and pagination', async () => {
      const userid = 'user-1';
      const params: CustomPageListDto = {
        page: 2,
        pageSize: 10,
        keyword: '首页',
      };

      const now = new Date();
      const entities: CustomPage[] = [
        {
          id: 'id-1',
          userid,
          pageName: '首页模板',
          description: 'desc',
          status: CustomPageStatus.DRAFT,
          htmlUrl: 'html',
          cssUrl: 'css',
          jsUrl: 'js',
          fullHtmlUrl: 'full',
          ptime: now,
          lmodify: now,
        },
      ];

      repository.findAndCount.mockResolvedValue([entities, 1]);

      const result = await service.getList(userid, params);

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userid,
          }),
          skip: 10,
          take: 10,
        }),
      );
      expect(result.total).toBe(1);
      expect(result.list[0].id).toBe('id-1');
      expect(result.list[0].pageName).toBe('首页模板');
    });
  });

  describe('getGlobalList', () => {
    it('should return company field for super-manager list', async () => {
      const params: CustomPageListDto = {
        page: 1,
        pageSize: 20,
      };
      const now = new Date();
      const entities: CustomPage[] = [
        {
          id: 'id-1',
          userid: 'uid-1',
          pageName: '首页模板',
          description: 'desc',
          status: CustomPageStatus.DRAFT,
          htmlUrl: 'html',
          cssUrl: 'css',
          jsUrl: 'js',
          fullHtmlUrl: 'full',
          ptime: now,
          lmodify: now,
        },
      ];
      repository.findAndCount.mockResolvedValue([entities, 1]);
      jest
        .spyOn(service as any, 'queryCompanyMapByUserIds')
        .mockResolvedValue(new Map([['uid-1', '测试公司']]));

      const result = await service.getGlobalList(params);

      expect(result.total).toBe(1);
      expect(result.list[0].id).toBe('id-1');
      expect(result.list[0].company).toBe('测试公司');
    });

    it('should apply userid filter for super-manager list query', async () => {
      const params: CustomPageListDto = {
        page: 1,
        pageSize: 20,
        userid: '68040382d0',
      };
      repository.findAndCount.mockResolvedValue([[], 0]);
      jest
        .spyOn(service as any, 'queryCompanyMapByUserIds')
        .mockResolvedValue(new Map());

      await service.getGlobalList(params);

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userid: '68040382d0',
          }),
        }),
      );
    });
  });

  describe('create', () => {
    it('should create page with default draft status', async () => {
      const userid = 'user-1';
      const dto: CreateCustomPageDto = {
        pageName: '新页面',
        description: '描述',
      };

      const now = new Date();
      const entity: CustomPage = {
        id: 'id-1',
        userid,
        pageName: dto.pageName,
        description: dto.description,
        status: CustomPageStatus.DRAFT,
        htmlUrl: undefined,
        cssUrl: undefined,
        jsUrl: undefined,
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.create.mockReturnValue(entity);
      repository.save.mockResolvedValue(entity);

      const result = await service.create(userid, dto);

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userid,
          pageName: dto.pageName,
          status: CustomPageStatus.DRAFT,
        }),
      );
      expect(result.success).toBe(true);
      expect(result.data?.pageName).toBe(dto.pageName);
      expect(result.data?.status).toBe(CustomPageStatus.DRAFT);
    });
  });

  describe('update', () => {
    it('should update existing page fields', async () => {
      const userid = 'user-1';
      const id = 'id-1';

      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '旧页面',
        description: '旧描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'old-html',
        cssUrl: 'old-css',
        jsUrl: 'old-js',
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.save.mockImplementation(async (e) => e);

      const dto: UpdateCustomPageDto = {
        pageName: '新页面',
        description: '新描述',
        htmlUrl: 'new-html',
        cssUrl: 'new-css',
        jsUrl: 'new-js',
        status: CustomPageStatus.DRAFT,
      };

      const result = await service.update(userid, id, dto);

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id, userid },
      });
      expect(result.success).toBe(true);
      expect(result.data?.pageName).toBe('新页面');
      expect(result.data?.htmlUrl).toBe('https://test-material.cuplayer.net/new-html');
    });

    it('should set previewUrl and previewUrlDeleteAt when previewUrl provided', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.save.mockImplementation(async (e) => e);

      const previewUrl =
        'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/draft-preview-123.html';
      const dto: UpdateCustomPageDto = {
        previewUrl,
      };

      const before = Date.now();
      const result = await service.update(userid, id, dto);
      const after = Date.now();

      expect(repository.save).toHaveBeenCalled();
      const saved = (repository.save as jest.Mock).mock.calls[0][0];
      expect(saved.previewUrl).toBe(previewUrl);
      expect(saved.previewUrlDeleteAt).toBeInstanceOf(Date);
      const deleteAt = (saved.previewUrlDeleteAt as Date).getTime();
      const oneDayMs = 24 * 60 * 60 * 1000;
      expect(deleteAt).toBeGreaterThanOrEqual(before + oneDayMs - 1000);
      expect(deleteAt).toBeLessThanOrEqual(after + oneDayMs + 1000);
      expect(result.success).toBe(true);
      expect(result.data?.previewUrl).toBe(
        'https://test-watch.cuplayer.com/custom-page/uid/uploadmaterial/20250612/custom-page/page-id/draft-preview-123.html',
      );
    });

    it('should delete old preview file from OSS when previewUrl is updated', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
        previewUrl:
          'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/old-preview.html',
        previewUrlDeleteAt: new Date(now.getTime() + 1000),
      } as any;

      repository.findOne.mockResolvedValue(entity);
      repository.save.mockImplementation(async (e) => e);

      const newPreviewUrl =
        'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/new-preview.html';
      const dto: UpdateCustomPageDto = {
        previewUrl: newPreviewUrl,
      };

      const result = await service.update(userid, id, dto);

      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledTimes(1);
      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledWith(
        'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/old-preview.html',
      );

      const saved = (repository.save as jest.Mock).mock.calls[0][0];
      expect(saved.previewUrl).toBe(newPreviewUrl);
      expect(saved.previewUrlDeleteAt).toBeInstanceOf(Date);
      expect(result.success).toBe(true);
      expect(result.data?.previewUrl).toBe(
        'https://test-watch.cuplayer.com/custom-page/uid/uploadmaterial/20250612/custom-page/page-id/new-preview.html',
      );
    });
  });

  describe('delete', () => {
    it('should delete page by id', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.delete.mockResolvedValue({ affected: 1 } as any);

      const result = await service.delete(userid, id);

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id, userid },
      });
      expect(repository.delete).toHaveBeenCalledWith({ id, userid });
      expect(result.success).toBe(true);
    });

    it('should delete preview OSS object when previewUrl is set', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const previewUrl =
        'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/preview.html';
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        previewUrl,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.delete.mockResolvedValue({ affected: 1 } as any);
      cosService.deleteMaterialPreviewObject.mockResolvedValue(true);

      const result = await service.delete(userid, id);

      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledTimes(1);
      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledWith(
        previewUrl,
      );
      expect(result.success).toBe(true);
    });
  });

  describe('deleteGlobalById', () => {
    it('should delete page by id without userid restriction', async () => {
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid: 'user-1',
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.delete.mockResolvedValue({ affected: 1 } as any);

      const result = await service.deleteGlobalById(id);

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id },
      });
      expect(repository.delete).toHaveBeenCalledWith({ id });
      expect(result.success).toBe(true);
    });

    it('should delete preview OSS object when previewUrl is set', async () => {
      const id = 'id-1';
      const now = new Date();
      const previewUrl =
        'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/preview.html';
      const entity: CustomPage = {
        id,
        userid: 'user-1',
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        previewUrl,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.delete.mockResolvedValue({ affected: 1 } as any);
      cosService.deleteMaterialPreviewObject.mockResolvedValue(true);

      const result = await service.deleteGlobalById(id);

      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledTimes(1);
      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledWith(
        previewUrl,
      );
      expect(result.success).toBe(true);
    });
  });

  describe('publish', () => {
    const nativeFetch = globalThis.fetch;

    beforeEach(() => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => '<html></html>',
      });
    });

    afterEach(() => {
      globalThis.fetch = nativeFetch;
    });

    it('should publish page and set fullHtmlUrl & status', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.save.mockImplementation(async (e) => e);

      const dto: PublishCustomPageDto = {
        fullHtmlUrl: 'https://example.com/page.html',
        fullHtmlHash: 'abc123hash',
      };

      const result = await service.publish(userid, id, dto);

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id, userid },
      });
      expect(result.success).toBe(true);
      expect(result.data?.fullHtmlUrl).toBe(
        'https://test-watch.cuplayer.com/custom-page/page.html',
      );
      expect(result.data?.fullHtmlHash).toBe('abc123hash');
      expect(result.data?.status).toBe(CustomPageStatus.PUBLISHED);
      expect(materialCdnService.enqueue).not.toHaveBeenCalled();
    });

    it('should enqueue existing fullHtmlUrl for CDN refresh when re-publishing', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.PUBLISHED,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: 'https://test-material.cuplayer.net/existing.html',
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.save.mockImplementation(async (e) => e);

      const dto: PublishCustomPageDto = {
        fullHtmlUrl: 'https://test-material.cuplayer.net/updated.html',
        fullHtmlHash: 'hash',
      };

      await service.publish(userid, id, dto);

      expect(materialCdnService.enqueue).toHaveBeenCalledTimes(1);
      expect(materialCdnService.enqueue).toHaveBeenCalledWith([
        'https://test-material.cuplayer.net/existing.html',
      ]);
      expect(watchCdnPurgeService.purgeCustomPages).toHaveBeenCalledWith([
        {
          userId: userid,
          materialPath: 'https://test-material.cuplayer.net/existing.html',
        },
      ]);
    });
  });

  describe('unpublish', () => {
    it('should unpublish page: delete OSS object, purge CDN, clear fullHtmlUrl/fullHtmlHash, set status to draft', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const fullHtmlUrl =
        'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/uid/uploadmaterial/20250612/custom-page/page-id/full.html';
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.PUBLISHED,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl,
        fullHtmlHash: 'abc123',
        ptime: now,
        lmodify: now,
      } as CustomPage;

      repository.findOne.mockResolvedValue(entity);
      cosService.deleteMaterialPreviewObject.mockResolvedValue(true);
      repository.save.mockImplementation(async (e) => e);

      const result = await service.unpublish(userid, id);

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id, userid },
      });
      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledTimes(1);
      expect(cosService.deleteMaterialPreviewObject).toHaveBeenCalledWith(
        fullHtmlUrl,
      );
      expect(materialCdnService.enqueue).toHaveBeenCalledTimes(1);
      expect(materialCdnService.enqueue).toHaveBeenCalledWith([
        'https://test-material.cuplayer.net/uid/uploadmaterial/20250612/custom-page/page-id/full.html',
      ]);
      expect(watchCdnPurgeService.purgeCustomPages).toHaveBeenCalledWith([
        {
          userId: userid,
          materialPath: fullHtmlUrl,
        },
      ]);
      const saved = (repository.save as jest.Mock).mock.calls[0][0];
      expect(saved.fullHtmlUrl).toBeUndefined();
      expect(saved.fullHtmlHash).toBeUndefined();
      expect(saved.status).toBe(CustomPageStatus.DRAFT);
      expect(result.success).toBe(true);
      expect(result.data?.status).toBe(CustomPageStatus.DRAFT);
      expect(result.data?.fullHtmlUrl).toBeUndefined();
    });

    it('should return fail when page not found', async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await service.unpublish('user-1', 'id-1');

      expect(result.success).toBe(false);
      expect(result.message).toBe('自定义页面不存在');
      expect(cosService.deleteMaterialPreviewObject).not.toHaveBeenCalled();
      expect(materialCdnService.enqueue).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('should succeed when page has no fullHtmlUrl (idempotent)', async () => {
      const userid = 'user-1';
      const id = 'id-1';
      const now = new Date();
      const entity: CustomPage = {
        id,
        userid,
        pageName: '页面',
        description: '描述',
        status: CustomPageStatus.DRAFT,
        htmlUrl: 'draft-html',
        cssUrl: 'draft-css',
        jsUrl: 'draft-js',
        fullHtmlUrl: undefined,
        fullHtmlHash: undefined,
        ptime: now,
        lmodify: now,
      };

      repository.findOne.mockResolvedValue(entity);
      repository.save.mockImplementation(async (e) => e);

      const result = await service.unpublish(userid, id);

      expect(cosService.deleteMaterialPreviewObject).not.toHaveBeenCalled();
      expect(materialCdnService.enqueue).not.toHaveBeenCalled();
      const saved = (repository.save as jest.Mock).mock.calls[0][0];
      expect(saved.status).toBe(CustomPageStatus.DRAFT);
      expect(result.success).toBe(true);
    });
  });

  describe('chatWithLlmStream', () => {
    const dto: ChatWithLlmDto = {
      message: '将标题颜色改为红色',
      html: '<div><h1>Hello</h1></div>',
    };

    beforeEach(() => {
      mockCreate.mockReset();
    });

    it('should yield content chunks from LLM stream on success', async () => {
      const chunks = ['<div>', '<h1 ', 'style="color:red">', 'Hello</h1></div>'];
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          for (const content of chunks) {
            yield { choices: [{ delta: { content } }] };
          }
        },
      });

      const yielded: { content?: string; reasoningContent?: string }[] = [];
      for await (const chunk of service.chatWithLlmStream(dto)) {
        yielded.push(chunk);
      }

      expect(mockCreate.mock.calls[0][0].messages[0].content).toContain(
        '未要求修改的部分必须原样保留',
      );
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          stream: true,
          messages: [
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({
              role: 'user',
              content: expect.stringContaining(dto.message),
            }),
          ],
        }),
      );
      expect(mockCreate.mock.calls[0][0].messages[1].content).toContain(dto.html);
      expect(yielded).toEqual(chunks.map((content) => ({ content })));
    });

    it('should append preset catalog to system prompt when presetCatalog is provided', async () => {
      const dtoWithCatalog: ChatWithLlmDto = {
        ...dto,
        presetCatalog: [
          { id: 'content-01', previewText: '课程简介模块' },
          { id: 'foo-bar', previewText: '示例' },
        ],
      };
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: '<div></div>' } }] };
        },
      });

      for await (const _ of service.chatWithLlmStream(dtoWithCatalog)) {
        // consume
      }

      const systemMsg = mockCreate.mock.calls[0][0].messages[0];
      expect(systemMsg.role).toBe('system');
      expect(systemMsg.content).toContain('content-01');
      expect(systemMsg.content).toContain('课程简介模块');
      expect(systemMsg.content).toContain('<content-01></content-01>');
    });

    it('should append bottomNavStructureGuide to system prompt when provided', async () => {
      const dtoWithGuide: ChatWithLlmDto = {
        ...dto,
        bottomNavStructureGuide: '【底部导航测试】必须使用 page-container',
      };
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: '<div></div>' } }] };
        },
      });

      for await (const _ of service.chatWithLlmStream(dtoWithGuide)) {
        // consume
      }

      const systemMsg = mockCreate.mock.calls[0][0].messages[0];
      expect(systemMsg.content).toContain('【底部导航测试】必须使用 page-container');
    });

    it('should append presetDesignGuide to system prompt when provided', async () => {
      const dtoWithDesign: ChatWithLlmDto = {
        ...dto,
        presetDesignGuide: '【预设风格测试】必须使用 --cp-theme-primary',
      };
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: '<div></div>' } }] };
        },
      });

      for await (const _ of service.chatWithLlmStream(dtoWithDesign)) {
        // consume
      }

      const systemMsg = mockCreate.mock.calls[0][0].messages[0];
      expect(systemMsg.content).toContain('【预设风格测试】必须使用 --cp-theme-primary');
    });

    it('should yield nothing when stream has no content deltas', async () => {
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: {} }] };
          yield { choices: [{ delta: { content: null } }] };
        },
      });

      const yielded: { content?: string; reasoningContent?: string }[] = [];
      for await (const chunk of service.chatWithLlmStream(dto)) {
        yielded.push(chunk);
      }

      expect(yielded).toEqual([]);
    });

    it('should yield reasoningContent when delta has reasoning_content (e.g. DeepSeek Reasoner)', async () => {
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield {
            choices: [{ delta: { reasoning_content: '先定位标题元素，' } }],
          };
          yield {
            choices: [{ delta: { reasoning_content: '再修改 style。' } }],
          };
          yield { choices: [{ delta: { content: '<h1 style="color:red">' } }] };
        },
      });

      const yielded: { content?: string; reasoningContent?: string }[] = [];
      for await (const chunk of service.chatWithLlmStream(dto)) {
        yielded.push(chunk);
      }

      expect(yielded).toEqual([
        { reasoningContent: '先定位标题元素，' },
        { reasoningContent: '再修改 style。' },
        { content: '<h1 style="color:red">' },
      ]);
    });

    it('should throw when LLM stream throws', async () => {
      mockCreate.mockRejectedValue(new Error('network error'));

      const consume = async () => {
        const yielded: { content?: string; reasoningContent?: string }[] = [];
        for await (const chunk of service.chatWithLlmStream(dto)) {
          yielded.push(chunk);
        }
      };

      await expect(consume()).rejects.toThrow('network error');
    });
  });

  describe('modifyTextWithLlmStream', () => {
    beforeEach(() => {
      mockCreate.mockReset();
    });

    it('should call deepseek-chat stream with原文 when text is non-empty', async () => {
      const body: ModifyTextWithLlmDto = {
        text: 'hello',
        prompt: '改为大写',
      };
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: 'HEL' } }] };
          yield { choices: [{ delta: { content: 'LO' } }] };
        },
      });

      const yielded: { content?: string; reasoningContent?: string }[] = [];
      for await (const chunk of service.modifyTextWithLlmStream(body)) {
        yielded.push(chunk);
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'deepseek-chat',
          stream: true,
          messages: [
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({
              role: 'user',
              content: expect.stringContaining('【原文】'),
            }),
          ],
        }),
      );
      const userMsg = mockCreate.mock.calls[0][0].messages[1].content as string;
      expect(userMsg).toContain('hello');
      expect(userMsg).toContain('改为大写');
      expect(yielded).toEqual([{ content: 'HEL' }, { content: 'LO' }]);
    });

    it('should omit原文段落 when text is empty', async () => {
      const body: ModifyTextWithLlmDto = {
        text: '',
        prompt: '写一句欢迎语',
      };
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: '欢迎光临' } }] };
        },
      });

      for await (const _ of service.modifyTextWithLlmStream(body)) {
        // consume
      }

      const userMsg = mockCreate.mock.calls[0][0].messages[1].content as string;
      expect(userMsg).not.toContain('【原文】');
      expect(userMsg).toContain('写一句欢迎语');
      expect(userMsg).toContain('请根据以上要求直接输出所需文本');
    });

    it('should throw when stream yields no deltas', async () => {
      mockCreate.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: {} }] };
        },
      });

      const consume = async () => {
        for await (const _ of service.modifyTextWithLlmStream({
          prompt: '任意',
        })) {
          // consume
        }
      };

      await expect(consume()).rejects.toThrow('LLM 未返回有效文本');
    });

    it('should throw when create throws', async () => {
      mockCreate.mockRejectedValue(new Error('timeout'));

      const consume = async () => {
        for await (const _ of service.modifyTextWithLlmStream({ prompt: 'x' })) {
          // consume
        }
      };

      await expect(consume()).rejects.toThrow('timeout');
    });
  });
});

