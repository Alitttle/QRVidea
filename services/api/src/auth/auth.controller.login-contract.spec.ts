import 'reflect-metadata';
import { INestApplication, RequestMethod } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { ManageAuthGuard } from './guards/manage.guard';
import { LoginDto } from './dto/auth.dto';
import { portResult } from '../common/common';

// The former applet-token route is retired. Exercise the current login and status contract.
describe('current login and authenticated status HTTP contract', () => {
  let app: INestApplication;
  let controller: AuthController;
  const login = jest.fn();
  const redis = { get: jest.fn(), expire: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController], providers: [{ provide: AuthService, useValue: { login } }],
    }).overrideGuard(ManageAuthGuard).useValue(new ManageAuthGuard(redis as never)).compile();
    controller = module.get(AuthController);
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => {
    jest.resetAllMocks();
    redis.get.mockResolvedValue(null);
    redis.expire.mockResolvedValue(1);
  });
  afterAll(async () => { await app?.close(); });

  it('keeps POST auth/login public so an anonymous user can log in', () => {
    const handler = AuthController.prototype.login;
    expect(Reflect.getMetadata('path', AuthController)).toBe('auth');
    expect(Reflect.getMetadata('path', handler)).toBe('login');
    expect(Reflect.getMetadata('method', handler)).toBe(RequestMethod.POST);
    expect(Reflect.getMetadata('__guards__', handler)).toBeUndefined();
    expect(Reflect.getMetadata('__guards__', AuthController)).toBeUndefined();
  });

  it('forwards the login DTO and service token result unchanged', async () => {
    const dto = { email: 'login@example.test', password: 'TestPass123' } as LoginDto;
    const result = portResult.success('', { token: 'unit-token' });
    login.mockResolvedValue(result);
    expect(await controller.login(dto)).toBe(result);
    expect(login).toHaveBeenCalledWith(dto);
  });

  it('preserves a failed login response without manufacturing a token', async () => {
    const result = portResult.fail('Invalid credentials');
    login.mockResolvedValue(result);
    const response = await request(app.getHttpServer()).post('/auth/login').send({ email: 'login@example.test', password: 'bad' }).expect(201);
    expect(response.body).toEqual(result);
    expect(response.body.data?.token).toBeUndefined();
  });

  it('rejects anonymous and expired sessions instead of reporting logged=true', async () => {
    await request(app.getHttpServer()).get('/auth/login/login-status').expect(403);
    await request(app.getHttpServer()).get('/auth/login/login-status').set('x-auth-token', 'expired').expect(403);
    expect(redis.expire).not.toHaveBeenCalled();
  });

  it('rejects a viewer token as a management session', async () => {
    redis.get.mockResolvedValue(JSON.stringify({ userid: 'viewer-id', jwtType: 'viewer' }));
    await request(app.getHttpServer()).get('/auth/login/login-status').set('x-auth-token', 'viewer-token').expect(403);
    expect(redis.expire).not.toHaveBeenCalled();
  });

  it('reports logged=true only for a valid management session', async () => {
    redis.get.mockResolvedValue(JSON.stringify({ userid: 'owner', jwtType: 'manage' }));
    const response = await request(app.getHttpServer()).get('/auth/login/login-status').set('x-auth-token', 'valid-token').expect(200);
    expect(response.body.data).toEqual({ logged: true });
    expect(redis.get).toHaveBeenCalledWith('valid-token');
    expect(redis.expire).toHaveBeenCalledWith('valid-token', expect.any(Number));
  });
});
