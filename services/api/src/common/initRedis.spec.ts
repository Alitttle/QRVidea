import { RedisManager, checkRedisStatus } from './initRedis';
import { Redis } from 'ioredis';
import apollo from '../config/runtime-settings';

// Mock dependencies
jest.mock('ioredis', () => ({
  Redis: jest.fn()
}));
jest.mock('../config/runtime-settings');
jest.mock('./initLogger');
jest.mock('./utils');

describe('RedisManager', () => {
  let mockRedis: jest.Mocked<Redis>;
  let mockApollo: jest.Mocked<typeof apollo>;

  beforeEach(() => {
    // Clear the singleton instance
    (RedisManager as any).instance = undefined;

    mockRedis = {
      status: 'ready',
      quit: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    } as any;

    (Redis as jest.MockedClass<typeof Redis>).mockImplementation(() => mockRedis);

    mockApollo = apollo as jest.Mocked<typeof apollo>;
    mockApollo.getRedisSetting = jest.fn().mockReturnValue({
      port: 6379,
      host: '127.0.0.1'
    });
    mockApollo.on = jest.fn();

    jest.clearAllMocks();
  });

  afterEach(() => {
    // Reset singleton
    (RedisManager as any).instance = undefined;
  });

  describe('getInstance', () => {
    it('should create a singleton instance', () => {
      const instance1 = RedisManager.getInstance();
      const instance2 = RedisManager.getInstance();

      expect(instance1).toBe(instance2);
      expect(instance1).toBeInstanceOf(RedisManager);
    });
  });

  describe('init', () => {
    it('should create a new Redis client with given options', () => {
      const manager = RedisManager.getInstance();
      const options = { port: 6379, host: 'localhost' };

      const client = manager.init(options);

      expect(Redis).toHaveBeenCalledWith({
        host: 'localhost',
        port: 6379,
      });
      expect(client).toBe(mockRedis);
    });

    it('should create Redis client with sentinel options', () => {
      const manager = RedisManager.getInstance();
      const options = {
        host: 'redis-0',
        port: 6379,
        password: 'secret',
        sentinels: [
          { host: 'sentinel-0', port: 26379 },
          { host: 'sentinel-1', port: 26379 },
        ],
        masterName: 'mymaster',
      };

      manager.init(options);

      expect(Redis).toHaveBeenCalledWith({
        sentinels: options.sentinels,
        name: 'mymaster',
        password: 'secret',
      });
    });

    it('should return existing client if already initialized', () => {
      const manager = RedisManager.getInstance();
      const options = { port: 6379, host: 'localhost', password: '' };

      const client1 = manager.init(options);
      const client2 = manager.init({
        port: 6380,
        host: 'different',
        password: '',
      });

      expect(client1).toBe(client2);
      expect(Redis).toHaveBeenCalledTimes(1);
    });
  });

  describe('getClient', () => {
    it('should return null when no client is initialized', () => {
      const manager = RedisManager.getInstance();

      expect(manager.getClient()).toBeNull();
    });

    it('should return the initialized client', () => {
      const manager = RedisManager.getInstance();
      const options = { port: 6379, host: 'localhost' };

      manager.init(options);

      expect(manager.getClient()).toBe(mockRedis);
    });
  });

  describe('updateConfig', () => {
    it('should not update if config is the same', async () => {
      const manager = RedisManager.getInstance();
      const options = { port: 6379, host: '127.0.0.1' };

      manager.init(options);
      mockApollo.getRedisSetting.mockReturnValue(options);

      await manager.updateConfig();

      expect(mockRedis.quit).not.toHaveBeenCalled();
      expect(Redis).toHaveBeenCalledTimes(1);
    });

    it('should update config when settings change', async () => {
      const manager = RedisManager.getInstance();
      const oldOptions = { port: 6379, host: '127.0.0.1', password: '' };
      const newOptions = {
        port: 6380,
        host: 'redis.example.com',
        password: '',
      };

      manager.init(oldOptions);
      mockApollo.getRedisSetting.mockReturnValue(newOptions);

      const newClient = await manager.updateConfig();

      expect(mockRedis.quit).toHaveBeenCalled();
      expect(Redis).toHaveBeenCalledWith({
        host: 'redis.example.com',
        port: 6380,
      });
      expect(newClient).toBe(mockRedis);
    });

    it('should handle case when no client exists', async () => {
      const manager = RedisManager.getInstance();
      const newOptions = { port: 6379, host: 'localhost', password: '' };

      mockApollo.getRedisSetting.mockReturnValue(newOptions);

      const client = await manager.updateConfig();

      expect(mockRedis.quit).not.toHaveBeenCalled();
      expect(client).toBe(mockRedis);
    });
  });

  describe('reset', () => {
    it('should disconnect and reset client', () => {
      const manager = RedisManager.getInstance();
      const options = { port: 6379, host: 'localhost' };

      manager.init(options);
      manager.reset();

      expect(mockRedis.disconnect).toHaveBeenCalled();
      expect(manager.getClient()).toBeNull();
    });

    it('should handle case when no client exists', () => {
      const manager = RedisManager.getInstance();

      expect(() => manager.reset()).not.toThrow();
      expect(manager.getClient()).toBeNull();
    });
  });
});

describe('checkRedisStatus', () => {
  let mockRedis: jest.Mocked<Redis>;

  beforeEach(() => {
    // Clear the singleton instance
    (RedisManager as any).instance = undefined;

    mockRedis = {
      status: 'ready',
    } as any;

    (Redis as jest.MockedClass<typeof Redis>).mockImplementation(() => mockRedis);

    const mockApollo = apollo as jest.Mocked<typeof apollo>;
    mockApollo.getRedisSetting = jest.fn().mockReturnValue({
      port: 6379,
      host: '127.0.0.1'
    });

    jest.clearAllMocks();
  });

  afterEach(() => {
    // Reset singleton
    (RedisManager as any).instance = undefined;
  });

  it('should throw error when Redis client not initialized', () => {
    expect(() => checkRedisStatus()).toThrow('Redis client not initialized');
  });

  it('should complete when Redis client is ready', async () => {
    const manager = RedisManager.getInstance();
    manager.init({ port: 6379, host: 'localhost' });
    mockRedis.status = 'ready';

    await expect(checkRedisStatus()).resolves.toBeUndefined();
  });

  it('should wait and retry when Redis client is not ready', async () => {
    const manager = RedisManager.getInstance();
    manager.init({ port: 6379, host: 'localhost' });

    // Mock delay function
    const { delay } = require('./utils');
    delay.mockResolvedValue(undefined);

    let callCount = 0;
    Object.defineProperty(mockRedis, 'status', {
      get: () => {
        callCount++;
        return callCount >= 3 ? 'ready' : 'connecting';
      }
    });

    await checkRedisStatus();

    expect(delay).toHaveBeenCalledWith(500);
    expect(callCount).toBeGreaterThanOrEqual(3);
  });
});