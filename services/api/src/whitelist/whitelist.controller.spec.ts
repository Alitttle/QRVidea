import { Test, TestingModule } from '@nestjs/testing';
import { WhitelistController } from './whitelist.controller';
import { WhitelistService } from './whitelist.service';
import { Redis } from 'ioredis';
import * as XLSX from 'xlsx';
import { portResult } from '../common/common';
import { BadRequestException } from '@nestjs/common';
import { ViewerService } from '../viewer/viewer.service';
import { PassThrough, Readable } from 'stream';

describe('WhitelistController', () => {
  let controller: WhitelistController;
  let module: TestingModule;

  const mockWhitelistService = {
    importWhitelist: jest.fn(),
  };

  const mockRedis = {
    get: jest.fn(),
    set: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
  } as unknown as jest.Mocked<Redis>;

  beforeEach(async () => {
    jest.resetAllMocks();
    mockWhitelistService.importWhitelist.mockImplementation(async (dto) => portResult.success('', {
      successCount: dto.items.length, failedCount: 0, failedItems: [],
    }));
    module = await Test.createTestingModule({
      controllers: [WhitelistController],
      providers: [
        {
          provide: WhitelistService,
          useValue: mockWhitelistService,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
      ],
    }).compile();

    controller = module.get<WhitelistController>(WhitelistController);
  });

  afterEach(async () => {
    jest.clearAllMocks();
    if (module) {
      await module.close();
    }
  });

  afterAll(async () => {
    // 清理资源
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const actor = { userid: 'owner-1', ccUserId: 'owner-1', jwtType: 'manage' };
  const importRows = (headers: string[], phone = '+525512345678', user = actor) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
      ['Notas para importar'], headers, [phone, 'María', 'José Núñez', 'México'],
    ]), 'Usuarios');
    return controller.importWhitelist({ buffer: XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) } as any, { user } as any);
  };

  it.each([
    ['Teléfono', 'Alias', 'Nombre', 'Etiquetas'],
    [' telefono ', ' ALIAS ', ' nombre ', ' ETIQUETAS '],
    ['手机号码', '昵称', '用户姓名', '标签'],
  ])('imports Spanish and legacy headers: %j', async (...headers) => {
    await importRows(headers);
    expect(mockWhitelistService.importWhitelist).toHaveBeenCalledWith({ items: [{
      phone: '+525512345678', nickname: 'María', realName: 'José Núñez', tags: 'México',
    }] }, 'owner-1', actor);
  });

  it('roundtrips the actual Spanish CSV export including a protected +52 phone', async () => {
    const query: any = {};
    for (const method of ['innerJoin', 'leftJoin', 'select', 'addSelect', 'where', 'andWhere', 'orderBy', 'groupBy', 'addGroupBy']) {
      query[method] = jest.fn().mockReturnValue(query);
    }
    query.stream = jest.fn().mockResolvedValue(Readable.from([{
      phone: '+525512345678', nickname: 'María', realName: 'José Núñez', tagNames: 'México',
    }]));
    const viewer = new ViewerService({ manager: { createQueryBuilder: () => query } } as any, {} as any, {} as any, {} as any, {} as any);
    const out = new PassThrough();
    const chunks: Buffer[] = [];
    out.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    await viewer.exportViewerListCsv({}, 'owner-1', out);
    const buffer = Buffer.concat(chunks);
    expect(buffer.toString('utf8')).toContain("'+525512345678");
    await controller.importWhitelist({ buffer } as any, { user: actor } as any);
    expect(mockWhitelistService.importWhitelist).toHaveBeenCalledWith({ items: [{
      phone: '+525512345678', nickname: 'María', realName: 'José Núñez', tags: 'México',
    }] }, 'owner-1', actor);
  });

  it('forwards the Spanish real-name column and child identity to existing ACL checks', async () => {
    const child = { ...actor, childuserid: 'child-1' };
    await importRows(['Teléfono', 'Alias', 'Nombre', 'Etiquetas'], '+525512345678', child);
    expect(mockWhitelistService.importWhitelist).toHaveBeenCalledWith(expect.objectContaining({
      items: [expect.objectContaining({ realName: 'José Núñez' })],
    }), 'owner-1', child);
  });

  it('does not treat a formula as an international phone when removing CSV protection', async () => {
    await expect(importRows(['Teléfono', 'Alias', 'Nombre', 'Etiquetas'], "'=1+1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(mockWhitelistService.importWhitelist).not.toHaveBeenCalled();
  });
});
