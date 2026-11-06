import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { VideoService } from './video.service';
import { UserGlobalService } from '../user/user.global.service';
import { SharePageFooterService } from './share-page-footer.service';
import { ColumnWatchCdnService } from '../cdn/column-watch-cdn.service';
import { CustomPageWatchCdnService } from '../cdn/custom-page-watch-cdn.service';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { portResult } from '../common/common';

describe('VideoService share page footer', () => {
  let service: VideoService;
  let userGlobalService: jest.Mocked<Pick<UserGlobalService, 'isCuplayeFreePackageUser'>>;
  let sharePageFooterService: jest.Mocked<
    Pick<SharePageFooterService, 'invalidateResolveForWatchCache'>
  >;
  let columnWatchCdnService: jest.Mocked<
    Pick<ColumnWatchCdnService, 'purgeAllColumnPagesByUserId'>
  >;
  let customPageWatchCdnService: jest.Mocked<
    Pick<CustomPageWatchCdnService, 'purgeAllCustomPagesByUserId'>
  >;

  beforeEach(async () => {
    userGlobalService = {
      isCuplayeFreePackageUser: jest.fn().mockResolvedValue(false),
    };
    sharePageFooterService = {
      invalidateResolveForWatchCache: jest.fn().mockResolvedValue(undefined),
    };
    columnWatchCdnService = {
      purgeAllColumnPagesByUserId: jest.fn().mockResolvedValue(undefined),
    };
    customPageWatchCdnService = {
      purgeAllCustomPagesByUserId: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideoService,
        { provide: 'default_IORedisModuleConnectionToken', useValue: {} },
        { provide: getDataSourceToken('polyv'), useValue: { transaction: jest.fn() } },
        { provide: getRepositoryToken(UserConfigItemEntity, 'polyv'), useValue: { find: jest.fn() } },
        { provide: UserGlobalService, useValue: userGlobalService },
        { provide: SharePageFooterService, useValue: sharePageFooterService },
        { provide: ColumnWatchCdnService, useValue: columnWatchCdnService },
        { provide: CustomPageWatchCdnService, useValue: customPageWatchCdnService },
      ],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return {};
        }
        if (typeof token === 'string' && token.includes('Repository')) {
          return {};
        }
        return undefined;
      })
      .compile();

    service = module.get(VideoService);
    jest.spyOn(service as any, 'saveUserConfigBatch').mockResolvedValue(undefined);
  });

  it('updateSharePageFooterConfig purges all column CDN after success', async () => {
    const result = await service.updateSharePageFooterConfig('user-1', {
      sharePageFooterEnabled: 'Y',
      sharePageFooterContent: '我的公司',
      sharePageFooterUrl: 'https://example.com',
    });

    expect(result).toEqual(portResult.success(''));
    expect(sharePageFooterService.invalidateResolveForWatchCache).toHaveBeenCalledWith(
      'user-1',
    );
    expect(columnWatchCdnService.purgeAllColumnPagesByUserId).toHaveBeenCalledWith(
      'user-1',
    );
    expect(customPageWatchCdnService.purgeAllCustomPagesByUserId).toHaveBeenCalledWith(
      'user-1',
    );
  });

  it('updateSharePageFooterConfig does not purge CDN when validation fails', async () => {
    const result = await service.updateSharePageFooterConfig('user-1', {
      sharePageFooterEnabled: 'Y',
      sharePageFooterContent: '一二三四五六七八九十一二三',
      sharePageFooterUrl: 'https://example.com',
    });

    expect(result).toEqual(portResult.fail('页脚不能超过12个字符'));
    expect(columnWatchCdnService.purgeAllColumnPagesByUserId).not.toHaveBeenCalled();
    expect(customPageWatchCdnService.purgeAllCustomPagesByUserId).not.toHaveBeenCalled();
  });

  it('updateSharePageFooterConfig rejects overlong footer url', async () => {
    const result = await service.updateSharePageFooterConfig('user-1', {
      sharePageFooterEnabled: 'Y',
      sharePageFooterContent: '我的公司',
      sharePageFooterUrl: `https://example.com/${'a'.repeat(250)}`,
    });

    expect(result).toEqual(portResult.fail('页脚链接不能超过255个字符'));
    expect(columnWatchCdnService.purgeAllColumnPagesByUserId).not.toHaveBeenCalled();
  });
});
