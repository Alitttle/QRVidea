/**
 * Ticket 23438 — controller wiring for D1a/D1b (matches Coding controller).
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

describe('AuthController session refresh wiring (23438)', () => {
  let controller: AuthController;
  let authService: {
    completeInformation: jest.Mock;
    redirectToOldUrl: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      completeInformation: jest.fn().mockResolvedValue({ code: 200 }),
      redirectToOldUrl: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get(AuthController);
  });

  it('completeInformation forwards ovp-sessionid cookie as sessionId', async () => {
    const req: any = {
      user: {
        userid: 'g2f5341d3f',
        email: 'polyv-default-g2f5341d3f@polyv.net',
      },
      token: 'manage-token',
      cookies: { 'ovp-sessionid': 'stale-session' },
    };
    const res: any = { clearCookie: jest.fn() };
    const body = {
      email: 'buyer@example.com',
      name: 'Buyer',
      company: 'Acme',
    };

    await controller.completeInformation(body as any, req, res);

    expect(authService.completeInformation).toHaveBeenCalledWith(
      expect.objectContaining({
        body,
        userid: 'g2f5341d3f',
        token: 'manage-token',
        sessionId: 'stale-session',
        res,
      }),
    );
  });

  it('redirectToOldUrl forwards forceRefresh=1 to AuthService as true', async () => {
    const req: any = {
      user: { userid: 'g2f5341d3f', email: 'buyer@example.com' },
      cookies: { 'ovp-sessionid': 'sid-1' },
    };
    const res: any = { send: jest.fn(), cookie: jest.fn() };

    await controller.redirectToOldUrl(
      req,
      res,
      '127.0.0.1',
      'jest-ua',
      'sid-1',
      '1',
    );

    expect(authService.redirectToOldUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'sid-1',
        forceRefresh: true,
      }),
    );
  });
});
