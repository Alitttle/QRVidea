/**
 * Current account completion and trial credential upgrade use the management token.
 */
jest.mock('./guards/code.guard');
jest.mock('./guards/manage.guard');
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn().mockResolvedValue({
    exists: jest.fn(),
    del: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
  }),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController account token wiring', () => {
  let controller: AuthController;
  let authService: {
    completeInformation: jest.Mock;
    upgradeTrial: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      completeInformation: jest.fn().mockResolvedValue({ code: 200 }),
      upgradeTrial: jest.fn().mockResolvedValue({ token: 'rotated-token' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get(AuthController);
  });

  it('completeInformation uses the current management identity and ignores legacy cookies', async () => {
    const req: any = {
      user: {
        userid: 'g2f5341d3f',
        email: 'polyv-default-g2f5341d3f@polyv.net',
      },
      token: 'manage-token',
      cookies: { 'ovp-sessionid': 'stale-session' },
    };
    const body = {
      email: 'buyer@example.com',
      name: 'Buyer',
      company: 'Acme',
    };

    const result = await controller.completeInformation(body as any, req);
    expect(result).toEqual({ code: 200 });

    expect(authService.completeInformation).toHaveBeenCalledWith(
      {
        body,
        userid: 'g2f5341d3f',
        token: 'manage-token',
      },
    );
  });

  it('trial upgrade forwards the authenticated account/token and returns the rotated session', async () => {
    const req: any = { user: { userid: 'trial-owner' }, token: 'old-token', cookies: { 'ovp-sessionid': 'irrelevant' } };
    const body: any = { email: 'buyer@example.test', password: 'NewPassword123', name: 'Buyer' };
    expect(await controller.upgradeTrial(body, req)).toEqual({ token: 'rotated-token' });
    expect(authService.upgradeTrial).toHaveBeenCalledWith({ body, userid: 'trial-owner', token: 'old-token' });
  });
});
