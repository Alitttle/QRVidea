import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of } from 'rxjs';
import { RedisLockInterceptor } from './redis-lock.interceptor';
import { RedisLockService } from './redis-lock.service';
import { REDIS_LOCK_KEY } from './redis-lock.decorator';
import { REDIS_LOCK_ADVANCED_KEY } from './redis-lock-advanced.decorator';

describe('RedisLockInterceptor', () => {
  let interceptor: RedisLockInterceptor;
  let mockRedisLockService: any;
  let mockReflector: any;
  let mockExecutionContext: any;
  let mockCallHandler: any;

  beforeEach(async () => {
    mockRedisLockService = {
      withLock: jest.fn(),
    };

    mockReflector = {
      get: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisLockInterceptor,
        {
          provide: RedisLockService,
          useValue: mockRedisLockService,
        },
        {
          provide: Reflector,
          useValue: mockReflector,
        },
      ],
    }).compile();

    interceptor = module.get<RedisLockInterceptor>(RedisLockInterceptor);

    mockExecutionContext = {
      switchToHttp: () => ({
        getRequest: () => ({
          body: { albumId: 'album123', userId: 'user123' },
        }),
      }),
      getHandler: jest.fn(),
    };

    mockCallHandler = {
      handle: () => of('test result'),
    };
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should execute without lock when no decorator is present', async () => {
    mockReflector.get.mockReturnValue(undefined);

    const result = await interceptor.intercept(mockExecutionContext, mockCallHandler);

    expect(mockRedisLockService.withLock).not.toHaveBeenCalled();
    expect(result).toBeDefined();
  });

  it('should execute with simple lock decorator', async () => {
    const lockOptions = {
      key: 'album_group_rank:{albumId}',
      ttl: 30,
      retryTimes: 0,
      retryDelay: 100,
    };

    mockReflector.get
      .mockReturnValueOnce(lockOptions) // REDIS_LOCK_KEY
      .mockReturnValueOnce(undefined); // REDIS_LOCK_ADVANCED_KEY

    mockRedisLockService.withLock.mockResolvedValue('test result');

    const result = await interceptor.intercept(mockExecutionContext, mockCallHandler);

    expect(mockRedisLockService.withLock).toHaveBeenCalledWith(
      'album_group_rank:album123',
      expect.any(Function),
      30000,
      0,
      100,
    );
    expect(result).toBe('test result');
  });

  it('should execute with advanced lock decorator', async () => {
    const lockOptions = {
      keyBuilder: (args: any) => `custom_key:${args.albumId}:${args.userId}`,
      ttl: 60,
      retryTimes: 2,
      retryDelay: 200,
    };

    mockReflector.get
      .mockReturnValueOnce(undefined) // REDIS_LOCK_KEY
      .mockReturnValueOnce(lockOptions); // REDIS_LOCK_ADVANCED_KEY

    mockRedisLockService.withLock.mockResolvedValue('test result');

    const result = await interceptor.intercept(mockExecutionContext, mockCallHandler);

    expect(mockRedisLockService.withLock).toHaveBeenCalledWith(
      'custom_key:album123:user123',
      expect.any(Function),
      60000,
      2,
      200,
    );
    expect(result).toBe('test result');
  });

  it('should throw HttpException when lock acquisition fails', async () => {
    const lockOptions = {
      key: 'test_key',
      ttl: 30,
      errorMessage: 'Custom error message',
    };

    mockReflector.get
      .mockReturnValueOnce(lockOptions)
      .mockReturnValueOnce(undefined);

    mockRedisLockService.withLock.mockRejectedValue(
      new Error('操作繁忙，请稍后重试')
    );

    await expect(
      interceptor.intercept(mockExecutionContext, mockCallHandler)
    ).rejects.toThrow('Custom error message');
  });

  it('should build lock key correctly with placeholders', () => {
    const keyTemplate = 'user:{userId}:operation:{operation}';
    const args = { userId: '123', operation: 'create' };

    // 使用反射访问私有方法进行测试
    const buildLockKey = (interceptor as any).buildLockKey.bind(interceptor);
    const result = buildLockKey(keyTemplate, args);

    expect(result).toBe('user:123:operation:create');
  });

  it('should throw error when required parameter is missing', () => {
    const keyTemplate = 'user:{userId}:operation:{operation}';
    const args = { userId: '123' }; // 缺少 operation 参数

    const buildLockKey = (interceptor as any).buildLockKey.bind(interceptor);

    expect(() => buildLockKey(keyTemplate, args)).toThrow(
      '参数 operation 未找到，无法构建锁键名'
    );
  });
});
