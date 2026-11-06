import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ColumnWatchCdnService } from './column-watch-cdn.service';
import { WatchCdnPurgeService } from './watch-cdn-purge.service';
import { VideoColumn } from '../video-column/entities/video-column.entity';

describe('ColumnWatchCdnService', () => {
  let service: ColumnWatchCdnService;
  let watchCdnPurgeService: jest.Mocked<
    Pick<WatchCdnPurgeService, 'purgeColumnPages'>
  >;
  let videoColumnRepository: {
    createQueryBuilder: jest.Mock;
  };

  beforeEach(async () => {
    watchCdnPurgeService = {
      purgeColumnPages: jest.fn().mockResolvedValue(undefined),
    };
    videoColumnRepository = {
      createQueryBuilder: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          { rid: 'rid001' },
          { rid: 'rid002' },
        ]),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ColumnWatchCdnService,
        { provide: WatchCdnPurgeService, useValue: watchCdnPurgeService },
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: videoColumnRepository,
        },
      ],
    }).compile();

    service = module.get(ColumnWatchCdnService);
  });

  it('purges CDN for all columns owned by user', async () => {
    await service.purgeAllColumnPagesByUserId('user-1');

    expect(watchCdnPurgeService.purgeColumnPages).toHaveBeenCalledWith([
      { rid: 'rid001', userId: 'user-1' },
      { rid: 'rid002', userId: 'user-1' },
    ]);
  });

  it('skips purge when user has no columns', async () => {
    videoColumnRepository.createQueryBuilder.mockReturnValue({
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    });

    await service.purgeAllColumnPagesByUserId('user-1');

    expect(watchCdnPurgeService.purgeColumnPages).not.toHaveBeenCalled();
  });
});
