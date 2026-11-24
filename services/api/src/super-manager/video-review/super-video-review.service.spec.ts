import 'reflect-metadata';
import config from '../../config';
import { MediaAccessService } from '../../media/media-access.service';
import { mediaTicketAllows, readMediaTicket } from '../../media/media-ticket';
import { SuperVideoReviewService } from './super-video-review.service';
import { SuperVideoReviewController } from './super-video-review.controller';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { UnauthorizedException } from '@nestjs/common';

describe('platform review preview', () => {
  const original = {
    deployMode: config.deployMode,
    rustfsConfig: config.rustfsConfig,
    jwtConfig: config.jwtConfig,
    watchDomain: config.watchDomain,
  };
  beforeAll(() => {
    config.deployMode = 'private';
    config.watchDomain = 'https://site.test/watch';
    config.jwtConfig = {
      ...config.jwtConfig,
      secret: 'isolated-admin-preview-test-secret',
    };
    config.rustfsConfig = {
      internalEndpoint: 'http://storage:9000',
      publicEndpoint: 'https://storage.test',
      accessKey: 'test',
      secretKey: 'test',
      region: 'us-east-1',
      buckets: {
        video: 'vod-upload',
        mp4: 'vod-mp4',
        material: 'vod-material',
      },
    };
  });
  afterAll(() => Object.assign(config, original));

  function fixture() {
    const media = Object.create(
      MediaAccessService.prototype,
    ) as MediaAccessService;
    const service = new SuperVideoReviewService(
      {} as never,
      {} as never,
      { extToJson: (ext: string) => JSON.parse(ext) } as never,
      {} as never,
      media,
      {} as never,
    );
    const url =
      'https://storage.test/vod-mp4/owner/video/scf/job/run/640_360_0.mp4';
    const row = {
      video_pool_id: 'video',
      userid: 'owner',
      status: 50,
      ext: JSON.stringify({
        default_videolink: url,
        first_image: url + '/cover.jpg',
      }),
    };
    return { service, row, media };
  }

  it('signs pending-video MP4 and cover for the correct owner, without publishing', () => {
    const { service, row } = fixture();
    const result = service['mapVideo'](row as never, new Map());
    expect(result.status).toBe(50);
    for (const url of [result.playbackUrl, result.coverUrl]) {
      const path = new URL(url, 'https://site.test').pathname;
      const match = path.match(/\/media\/stream\/([^/]+)(\/.*)$/)!;
      const ticket = readMediaTicket(match[1], config.jwtConfig.secret);
      expect(ticket.kind).toBe('asset-preview');
      expect(ticket.owner).toBe('owner');
      expect(ticket.exp - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(
        900,
      );
      expect(mediaTicketAllows(ticket, match[2])).toBe(true);
      expect(mediaTicketAllows(ticket, '/vod-mp4/other/video/file.mp4')).toBe(
        false,
      );
    }
  });

  it('does not issue a grant for another owner’s encoded media', () => {
    const { service, row } = fixture();
    row.userid = 'other';
    expect(service['mapVideo'](row as never, new Map()).playbackUrl).toBe('');
  });

  it('handles missing media without inventing a playable URL', () => {
    const { service, row } = fixture();
    row.ext = '{}';
    expect(service['mapVideo'](row as never, new Map()).playbackUrl).toBe('');
  });

  it('keeps preview endpoints behind the super-admin guard', async () => {
    expect(
      Reflect.getMetadata('__guards__', SuperVideoReviewController),
    ).toContain(SuperAdminGuard);
    const redis = {
      get: jest.fn().mockResolvedValue(JSON.stringify({ jwtType: 'user' })),
      expire: jest.fn(),
    };
    const guard = new SuperAdminGuard(redis as never);
    for (const headers of [{}, { 'x-auth-token': 'merchant-token' }]) {
      const context = {
        switchToHttp: () => ({ getRequest: () => ({ headers }) }),
      };
      await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    }
    expect(redis.expire).not.toHaveBeenCalled();
  });
});
