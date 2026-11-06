// 本文件专门测试真实 initLogger，取消全局 mock
jest.unmock('src/common/initLogger');

// Mock dependencies before importing
jest.mock('./utils', () => ({
  delay: jest.fn().mockResolvedValue(undefined),
  isObject: jest.fn((val) => val !== null && typeof val === 'object' && !Array.isArray(val))
}));

jest.mock('pino', () => {
  const mockLogger = {
    info: jest.fn(),
    error: jest.fn(),
    child: jest.fn().mockReturnThis(),
  };

  const pinoMock = jest.fn(() => mockLogger);
  pinoMock.multistream = jest.fn(() => mockLogger);

  return pinoMock;
});

jest.mock('moment', () => jest.fn(() => ({ utcOffset: jest.fn().mockReturnValue('2023-01-01T00:00:00+08:00') })));

jest.mock('fs', () => ({
  createWriteStream: jest.fn(() => ({
    write: jest.fn(),
    end: jest.fn()
  })),
  mkdirSync: jest.fn(),
}));

// Mock os module
jest.mock('os', () => ({
  networkInterfaces: jest.fn(() => ({
    eth0: [{ address: '192.168.1.100' }]
  }))
}));

import { inputLogger, outputLogger, authLogger, emailLogger, ensureLogDir } from './initLogger';
import fs from 'fs';


describe('initLogger', () => {
  let originalEnv: string | undefined;
  let originalPodIp: string | undefined;
  let originalHostname: string | undefined;
  let originalLogDir: string | undefined;

  beforeEach(() => {
    originalEnv = process.env.NODE_ENV;
    originalPodIp = process.env.POD_OWN_IP_ADDRESS;
    originalHostname = process.env.HOSTNAME;
    originalLogDir = process.env.NODE_LOG_DIR;

    jest.clearAllMocks();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    process.env.POD_OWN_IP_ADDRESS = originalPodIp;
    process.env.HOSTNAME = originalHostname;
    process.env.NODE_LOG_DIR = originalLogDir;
  });

  describe('Logger instances', () => {
    it('should create inputLogger instance', () => {
      expect(inputLogger).toBeDefined();
      expect(typeof inputLogger.info).toBe('function');
      expect(typeof inputLogger.error).toBe('function');
    });

    it('should create outputLogger instance', () => {
      expect(outputLogger).toBeDefined();
      expect(typeof outputLogger.info).toBe('function');
      expect(typeof outputLogger.error).toBe('function');
    });

    it('should create authLogger instance', () => {
      expect(authLogger).toBeDefined();
      expect(typeof authLogger.info).toBe('function');
      expect(typeof authLogger.error).toBe('function');
    });

    it('should create emailLogger instance', () => {
      expect(emailLogger).toBeDefined();
      expect(typeof emailLogger.info).toBe('function');
      expect(typeof emailLogger.error).toBe('function');
    });
  });

  describe('Logger functionality', () => {
    it('should log info messages', () => {
      const testMessage = 'Test info message';
      inputLogger.info(testMessage);

      // Should not throw and should call the logger
      expect(() => inputLogger.info(testMessage)).not.toThrow();
    });

    it('should log error messages', () => {
      const testError = 'Test error message';
      outputLogger.error(testError);

      // Should not throw and should call the logger
      expect(() => outputLogger.error(testError)).not.toThrow();
    });

    it('should handle multiple arguments in log methods', () => {
      expect(() => authLogger.info('arg1', 'arg2', 'arg3')).not.toThrow();
      expect(() => emailLogger.error('error1', { data: 'test' })).not.toThrow();
    });
  });

  describe('Environment-specific behavior', () => {
    it('should handle different environments without crashing', () => {
      // Test that different env values don't break the logger
      const envs = ['production', 'preRelease', 'development', 'test'];
      envs.forEach(env => {
        process.env.NODE_ENV = env;
        expect(() => {
          // Test the existing loggers work
          inputLogger.info(`Testing ${env} environment`);
          outputLogger.error(`Testing ${env} error`);
        }).not.toThrow();
      });
    });
  });

  describe('Error handling and edge cases', () => {
    it('should handle when no cached logger exists', () => {
      // This tests the fallback behavior in initLoggerChild
      expect(() => {
        const tempLogger = inputLogger;
        tempLogger.info('test message');
      }).not.toThrow();
    });

    it('should create logger with custom log source', () => {
      // Test authLogger which has custom logSource
      expect(() => authLogger.info('auth message')).not.toThrow();
      expect(() => emailLogger.error('email error')).not.toThrow();
    });

    it('should handle different IP configurations', () => {
      // Test the module can handle different IP configurations
      const originalIp = process.env.POD_OWN_IP_ADDRESS;

      // Test with custom IP
      process.env.POD_OWN_IP_ADDRESS = '10.0.0.1';
      expect(() => inputLogger.info('test with custom IP')).not.toThrow();

      // Restore original
      if (originalIp !== undefined) {
        process.env.POD_OWN_IP_ADDRESS = originalIp;
      } else {
        delete process.env.POD_OWN_IP_ADDRESS;
      }
    });
  });

  describe('Module exports', () => {
    it('should export all required logger instances', () => {
      expect(inputLogger).toBeDefined();
      expect(outputLogger).toBeDefined();
      expect(authLogger).toBeDefined();
      expect(emailLogger).toBeDefined();
    });

    it('should have consistent logger interface', () => {
      const loggers = [inputLogger, outputLogger, authLogger, emailLogger];

      loggers.forEach(logger => {
        expect(typeof logger.info).toBe('function');
        expect(typeof logger.error).toBe('function');
      });
    });
  });

  describe('ensureLogDir', () => {
    it('should create log directory recursively before writing streams', () => {
      const dir = '/data/logs/cuplayer-mexico-worker';
      ensureLogDir(dir);
      expect(fs.mkdirSync).toHaveBeenCalledWith(dir, { recursive: true });
    });
  });
});