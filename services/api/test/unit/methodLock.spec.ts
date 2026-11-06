import { Redis } from 'ioredis';
import { RedisManager } from '../../src/common/initRedis';
import { Lock } from '../../src/common/decorators/methodLock';
import { portResult } from '../../src/common/common';

// Mock RedisManager first
jest.mock('../../src/common/initRedis', () => {
  // Create mock Redis instance inside the mock factory
  const mockRedis = {
    set: jest.fn().mockImplementation(() => Promise.resolve('OK')),
    del: jest.fn().mockImplementation(() => Promise.resolve(1)),
    disconnect: jest.fn(),
    status: 'ready' as const,
  } as unknown as jest.Mocked<Redis>;

  return {
    __esModule: true,
    RedisManager: {
      getInstance: jest.fn().mockReturnValue({
        init: jest.fn().mockReturnValue(mockRedis),
        getClient: jest.fn().mockReturnValue(mockRedis),
        reset: jest.fn(),
      }),
    },
    default: jest.fn().mockReturnValue(mockRedis),
  };
});

// Get the mocked Redis instance from the module
const mockRedis = RedisManager.getInstance().getClient() as jest.Mocked<Redis>;

describe('Lock Decorator', () => {
  let redisManager: ReturnType<typeof RedisManager.getInstance>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRedis.set.mockResolvedValue('OK');
    redisManager = RedisManager.getInstance();
  });

  afterEach(() => {
    redisManager.reset();
  });

  it('should throw error when first argument is not an object', async () => {
    class TestClass {
      @Lock({ ttl: 10, keys: ['id'] })
      async testMethod(arg: any) {
        return { status: 'success' };
      }
    }

    const instance = new TestClass();
    await expect(instance.testMethod('not-an-object')).rejects.toThrow(
      '使用Lock，第一个参数必须为对象',
    );
  });

  it('should acquire lock and release it on success', async () => {
    class TestClass {
      @Lock({ ttl: 10, keys: ['id'] })
      async testMethod(arg: any) {
        return { status: 'success' };
      }
    }

    const instance = new TestClass();
    const result = await instance.testMethod({ id: 123 });

    expect(mockRedis.set).toHaveBeenCalledWith(
      expect.stringContaining('testMethod_123'),
      'whatever',
      'EX',
      10,
      'NX',
    );
    expect(mockRedis.del).toHaveBeenCalled();
    expect(result.status).toBe('success');
  });

  it('should return busy message when lock cannot be acquired', async () => {
    mockRedis.set.mockResolvedValue(null);

    class TestClass {
      @Lock({ ttl: 10, keys: ['id'] })
      async testMethod(arg: any) {
        return { status: 'success' };
      }
    }

    const instance = new TestClass();
    const result = await instance.testMethod({ id: 123 });

    expect(result).toEqual(portResult.fail('系统繁忙'));
    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it('should handle nested object properties', async () => {
    class TestClass {
      @Lock({ ttl: 10, keys: ['user.id'] })
      async testMethod(arg: any) {
        return { status: 'success' };
      }
    }

    const instance = new TestClass();
    await instance.testMethod({ user: { id: 123 } });

    expect(mockRedis.set).toHaveBeenCalledWith(
      expect.stringContaining('testMethod_123'),
      'whatever',
      'EX',
      10,
      'NX',
    );
  });

  it('should release lock on error', async () => {
    class TestClass {
      @Lock({ ttl: 10, keys: ['id'] })
      async testMethod(arg: any) {
        throw new Error('Test error');
      }
    }

    const instance = new TestClass();
    await expect(instance.testMethod({ id: 123 })).rejects.toThrow(
      'Test error',
    );
    expect(mockRedis.del).toHaveBeenCalled();
  });

  it('should keep lock when toDelete is false and operation is successful', async () => {
    class TestClass {
      @Lock({ ttl: 10, keys: ['id'], toDelete: false })
      async testMethod(arg: any) {
        return { status: 'success' };
      }
    }

    const instance = new TestClass();
    await instance.testMethod({ id: 123 });

    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it('should delete lock when toDelete is false but operation fails', async () => {
    class TestClass {
      @Lock({ ttl: 10, keys: ['id'], toDelete: false })
      async testMethod(arg: any) {
        return { status: 'fail' };
      }
    }

    const instance = new TestClass();
    await instance.testMethod({ id: 123 });

    expect(mockRedis.del).toHaveBeenCalled();
  });
});
