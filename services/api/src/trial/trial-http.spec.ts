import { ForbiddenException, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { VodCompatController } from '../video/vod-compat.controller';
import { VodCompatService } from '../video/vod-compat.service';
import { VideoController } from '../video/video.controller';
import { VideoService } from '../video/video.service';
import { SharePageFooterService } from '../video/share-page-footer.service';
import { WatchResolverController } from '../custom-domain/watch-resolver.controller';
import { WatchResolverService } from '../custom-domain/watch-resolver.service';
import { TrialService } from './trial.service';
import { TrialWriteInterceptor } from './trial-write.interceptor';
import { portResult } from '../common/common';

describe('public QR and trial HTTP boundaries without external services', () => {
  let app: INestApplication;
  const trial = {
    isTrial: jest.fn().mockResolvedValue(true), assertPublic: jest.fn(), assertWritable: jest.fn(),
    registerQr: jest.fn(), status: jest.fn().mockResolvedValue({ startedAt: 123, qrCodes: 1 }),
  };
  const resolver = {
    resolveOwnerUserId: jest.fn().mockImplementation(async (_type, id) => id === 'other' ? 'other-owner' : 'owner'),
    assertAccessWithCcUserIdFallback: jest.fn().mockResolvedValue({ result: 'allow' }),
  };
  const vod = {
    getVideoDetailJson: jest.fn().mockResolvedValue(portResult.success('', { videoId: 'owned', sourceVideoUrl: 'https://media.example.test/test.mp4' })),
    verifyVideoPassword: jest.fn().mockResolvedValue(portResult.fail('Incorrect password')),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [VodCompatController, VideoController, WatchResolverController],
      providers: [
        { provide: VodCompatService, useValue: vod },
        { provide: VideoService, useValue: {} }, { provide: SharePageFooterService, useValue: {} },
        { provide: WatchResolverService, useValue: resolver }, { provide: TrialService, useValue: trial },
        { provide: 'default_IORedisModuleConnectionToken', useValue: {
          get: async (token: string) => ['valid-token', 'child-token'].includes(token) ? JSON.stringify({ userid: token === 'child-token' ? 'child' : 'owner', ccUserId: 'owner', jwtType: 'manage', isTrial: true }) : null,
          expire: jest.fn(),
        } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalInterceptors(new TrialWriteInterceptor(trial as any, resolver as any));
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => { jest.clearAllMocks(); trial.assertPublic.mockReset(); trial.assertWritable.mockReset(); });

  it('returns the owner quota for a child account, without accepting an arbitrary owner query', async () => {
    await request(app.getHttpServer()).get('/watch-resolver/trial-status?userId=other-owner').set('x-auth-token', 'child-token').expect(200);
    expect(trial.status).toHaveBeenCalledWith('owner');
  });
  it('serves the public player metadata without a management token', async () => {
    const response = await request(app.getHttpServer()).get('/vod/video/owned.json').expect(200);
    expect(response.body.success).toBe(true);
    expect(trial.assertPublic).toHaveBeenCalledWith('owner');
  });
  it('retains management authentication on QR generation', async () => {
    await request(app.getHttpServer()).get('/video/barcode?url=https://example.test').expect(403);
    await request(app.getHttpServer()).post('/watch-resolver/register-qr').send({ pageType: 'video', resourceId: 'owned', host: 'localhost' }).expect(403);
  });
  it('prevents QR reservation for another owner', async () => {
    await request(app.getHttpServer()).post('/watch-resolver/register-qr').set('x-auth-token', 'valid-token')
      .send({ pageType: 'video', resourceId: 'other', host: 'localhost' }).expect(403);
    expect(trial.registerQr).not.toHaveBeenCalled();
  });
  it('reserves an owned QR through the authenticated API', async () => {
    await request(app.getHttpServer()).post('/watch-resolver/register-qr').set('x-auth-token', 'valid-token')
      .send({ pageType: 'video', resourceId: 'owned', host: 'localhost' }).expect(201);
    expect(trial.registerQr).toHaveBeenCalledWith('owner', 'video:owned');
  });
  it('blocks expired public metadata without redirecting the viewer to login', async () => {
    trial.assertPublic.mockRejectedValue(new ForbiddenException({ code: 'TRIAL_EXPIRED', message: 'Prueba finalizada' }));
    const response = await request(app.getHttpServer()).get('/vod/video/owned.json').expect(403);
    expect(response.body.code).toBe('TRIAL_EXPIRED');
    expect(vod.getVideoDetailJson).not.toHaveBeenCalled();
    expect(response.headers.location).toBeUndefined();
  });
  it('enforces expiry before returning password-verified playback sources', async () => {
    trial.assertPublic.mockRejectedValue(new ForbiddenException({ code: 'TRIAL_EXPIRED' }));
    await request(app.getHttpServer()).post('/vod/video/verify-password').send({ videoId: 'owned', password: 'anything' }).expect(403);
    expect(trial.assertPublic).toHaveBeenCalledWith('owner');
    expect(vod.verifyVideoPassword).not.toHaveBeenCalled();
  });
  it('counts public page entries separately from metadata calls', async () => {
    await request(app.getHttpServer()).post('/watch-resolver/scan').send({ host: 'localhost', pageType: 'video', resourceId: 'owned' }).expect(201);
    expect(trial.assertPublic).toHaveBeenCalledWith('owner', true);
  });
});
