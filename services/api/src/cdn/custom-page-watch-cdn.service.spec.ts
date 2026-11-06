import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CustomPageWatchCdnService } from './custom-page-watch-cdn.service';
import { WatchCdnPurgeService } from './watch-cdn-purge.service';
import {
  CustomPage,
  CustomPageStatus,
} from '../custom-page/entity/custom-page.entity';

describe('CustomPageWatchCdnService', () => {
  let service: CustomPageWatchCdnService;
  let watchCdnPurgeService: jest.Mocked<
    Pick<WatchCdnPurgeService, 'purgeCustomPages'>
  >;
  let customPageRepository: {
    find: jest.Mock;
  };

  beforeEach(async () => {
    watchCdnPurgeService = {
      purgeCustomPages: jest.fn().mockResolvedValue(undefined),
    };
    customPageRepository = {
      find: jest.fn().mockResolvedValue([
        {
          fullHtmlUrl:
            'p7db5b91c3/uploadmaterial/custom-page/page-1/index.html',
        },
        {
          fullHtmlUrl:
            'p7db5b91c3/uploadmaterial/custom-page/page-2/index.html',
        },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomPageWatchCdnService,
        { provide: WatchCdnPurgeService, useValue: watchCdnPurgeService },
        {
          provide: getRepositoryToken(CustomPage, 'polyv'),
          useValue: customPageRepository,
        },
      ],
    }).compile();

    service = module.get(CustomPageWatchCdnService);
  });

  it('purges watch CDN for all published custom pages owned by user', async () => {
    await service.purgeAllCustomPagesByUserId('user-1');

    expect(customPageRepository.find).toHaveBeenCalledWith({
      where: {
        userid: 'user-1',
        status: CustomPageStatus.PUBLISHED,
      },
      select: ['fullHtmlUrl'],
    });
    expect(watchCdnPurgeService.purgeCustomPages).toHaveBeenCalledWith([
      {
        userId: 'user-1',
        materialPath:
          'p7db5b91c3/uploadmaterial/custom-page/page-1/index.html',
      },
      {
        userId: 'user-1',
        materialPath:
          'p7db5b91c3/uploadmaterial/custom-page/page-2/index.html',
      },
    ]);
  });

  it('skips purge when user has no published custom pages', async () => {
    customPageRepository.find.mockResolvedValue([]);

    await service.purgeAllCustomPagesByUserId('user-1');

    expect(watchCdnPurgeService.purgeCustomPages).not.toHaveBeenCalled();
  });
});
