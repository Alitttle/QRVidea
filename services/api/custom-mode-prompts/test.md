# NestJS 测试规范与最佳实践

## 测试类型

### 1. 单元测试 (Unit Testing)
- **位置**: `src/**/*.spec.ts`
- **目的**: 测试单个类或服务的功能，隔离外部依赖
- **特点**: 使用 Mock 模拟所有外部依赖
- **规则**: Service 的单元测试文件应放在与 Service 文件相同的目录下，命名为 `service.spec.ts`。例如：
  - `src/auth/auth.service.ts` 的测试文件应为 `src/auth/auth.service.spec.ts`
  - `src/user/user.service.ts` 的测试文件应为 `src/user/user.service.spec.ts`

### 2. 集成测试 (Integration Testing)
- **位置**: `test/integration/**/*.spec.ts`
- **目的**: 测试多个组件之间的交互，使用真实的外部服务（如数据库、Redis）
- **特点**: 测试真实的 I/O 操作和配置

### 3. 端到端测试 (E2E Testing)
- **位置**: `test/e2e/**/*.e2e-spec.ts`
- **目的**: 测试完整的 API 端点和业务流程
- **特点**: 使用 Supertest 模拟 HTTP 请求

## 单元测试规范

### 基本结构
```typescript
describe('ServiceName', () => {
  let service: ServiceName;
  let dependencyMock: jest.Mocked<DependencyType>;

  beforeEach(async () => {
    // 创建 mock 对象
    dependencyMock = {
      methodName: jest.fn(),
    } as any;

    // 使用 TestingModule 创建测试模块
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServiceName,
        {
          provide: DependencyName,
          useValue: dependencyMock,
        },
      ],
    }).compile();

    service = module.get<ServiceName>(ServiceName);
  });

  // 基础测试：确保服务已定义
  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // 功能测试：按功能分组
  describe('methodName', () => {
    it('should do something', async () => {
      // Arrange
      const input = { /* ... */ };
      dependencyMock.someMethod.mockResolvedValue(expectedResult);

      // Act
      const result = await service.methodName(input);

      // Assert
      expect(result).toEqual(expectedResult);
      expect(dependencyMock.someMethod).toHaveBeenCalledWith(expectedParams);
    });
  });
});
```

### Mock 策略

#### 1. 手动创建 Mock 对象
```typescript
// 用于简单的依赖
const redisMock = {
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
} as any;
```

#### 2. 使用 jest.mock 模拟整个模块
```typescript
// 用于复杂的模块或需要在导入时就模拟的情况
jest.mock('../../src/common/initRedis', () => ({
  RedisManager: {
    getInstance: jest.fn().mockReturnValue({
      getClient: jest.fn().mockReturnValue(mockRedis),
    }),
  },
}));
```

#### 3. IORedis 特殊处理
```typescript
// NestJS IORedis 模块使用特定的注入令牌
providers: [
  {
    provide: 'default_IORedisModuleConnectionToken',
    useValue: redisMock,
  },
]
```

### 测试模式

#### 1. 错误场景优先
```typescript
// 先测试各种错误情况
it('should return error when input is invalid', async () => {
  const result = await service.method({ invalid: true });
  expect(result).toEqual(portResult.error('错误信息'));
});

// 最后测试成功场景
it('should successfully complete operation', async () => {
  // ...
});
```

#### 2. 边界条件测试
```typescript
it('should handle empty input', async () => { /* ... */ });
it('should handle null values', async () => { /* ... */ });
it('should handle maximum values', async () => { /* ... */ });
```

#### 3. 异步操作测试
```typescript
// 使用 async/await
it('should handle async operation', async () => {
  mockService.asyncMethod.mockResolvedValue(result);
  const response = await service.method();
  expect(response).toEqual(result);
});

// 测试 Promise rejection
it('should handle errors', async () => {
  mockService.asyncMethod.mockRejectedValue(new Error('Failed'));
  await expect(service.method()).rejects.toThrow('Failed');
});
```

## 集成测试规范

### 基本结构
```typescript
describe('Integration Test Name', () => {
  let redis: Redis;
  let service: ServiceName;

  beforeEach(async () => {
    // 创建真实的连接
    redis = new Redis({
      host: 'localhost',
      port: 6379,
    });

    // 初始化服务
    service = new ServiceName(redis);

    // 清理测试数据
    await redis.flushall();
  });

  afterEach(async () => {
    // 清理并关闭连接
    await redis.flushall();
    await redis.quit();
  });

  it('should perform real operation', async () => {
    // 测试真实的 I/O 操作
    const result = await service.realOperation();
    expect(result).toBeDefined();
    
    // 验证副作用
    const stored = await redis.get('key');
    expect(stored).toBe('expected');
  });
});
```

## 测试装饰器

对于自定义装饰器的测试：

```typescript
describe('Decorator Name', () => {
  it('should modify method behavior', async () => {
    class TestClass {
      @CustomDecorator(options)
      async method(args) {
        return result;
      }
    }

    const instance = new TestClass();
    const result = await instance.method(args);
    
    // 验证装饰器行为
    expect(mockDependency.someMethod).toHaveBeenCalled();
    expect(result).toEqual(expected);
  });
});
```

## 常用断言模式

### 1. 基础断言
```typescript
expect(value).toBeDefined();
expect(value).toBe(expected);
expect(value).toEqual(expected);
expect(value).toBeTruthy();
expect(value).toBeFalsy();
```

### 2. Mock 验证
```typescript
// 验证是否被调用
expect(mock.method).toHaveBeenCalled();
expect(mock.method).toHaveBeenCalledTimes(1);
expect(mock.method).toHaveBeenCalledWith(arg1, arg2);

// 验证未被调用
expect(mock.method).not.toHaveBeenCalled();
```

### 3. 异步断言
```typescript
// Promise resolve
await expect(promise).resolves.toBe(value);

// Promise reject
await expect(promise).rejects.toThrow('error message');
```

### 4. 数组和对象断言
```typescript
expect(array).toContain(item);
expect(array).toHaveLength(3);
expect(object).toHaveProperty('key', 'value');
expect(object).toMatchObject({ key: 'value' });
```

## 最佳实践

### 1. 测试命名规范
- 使用 `should` 开头描述期望行为
- 明确说明测试场景和预期结果
- 例如: `should return error when input is invalid`

### 2. AAA 模式
```typescript
it('should test something', () => {
  // Arrange - 准备测试数据和环境
  const input = { /* ... */ };
  mockService.method.mockResolvedValue(expected);

  // Act - 执行被测试的操作
  const result = service.method(input);

  // Assert - 验证结果
  expect(result).toEqual(expected);
});
```

### 3. 测试隔离
- 每个测试应该独立运行
- 使用 `beforeEach` 和 `afterEach` 确保测试环境干净
- 避免测试之间的依赖

### 4. Mock 清理
```typescript
beforeEach(() => {
  jest.clearAllMocks(); // 清除所有 mock 的调用记录
});
```

### 5. 测试覆盖率
- 测试所有公共方法
- 覆盖正常流程和异常流程
- 测试边界条件
- 验证错误处理

### 6. 使用测试数据构建器
```typescript
// 创建测试数据的辅助函数
const createTestUser = (overrides = {}) => ({
  id: 1,
  name: 'Test User',
  email: 'test@example.com',
  ...overrides,
});
```

## 调试技巧

### 1. 使用 console.log 调试
```typescript
it('should debug', async () => {
  const result = await service.method();
  console.log('Result:', result); // 临时调试
  expect(result).toBeDefined();
});
```

### 2. 只运行特定测试
```typescript
// 只运行这个测试
it.only('should run only this test', () => {});

// 跳过这个测试
it.skip('should skip this test', () => {});
```

### 3. 运行特定测试文件
```bash
npm test -- auth.service.spec.ts
```

## 项目特定模式

### 1. portResult 模式
项目中使用统一的响应格式：
```typescript
expect(result).toEqual(portResult.success());
expect(result).toEqual(portResult.fail('错误信息'));
expect(result).toEqual(portResult.error('系统错误'));
```

### 2. Redis 操作测试
```typescript
// Mock Redis 操作
redisMock.set.mockResolvedValue('OK');
redisMock.set.mockResolvedValue(null); // 模拟失败

// 验证 Redis 调用
expect(redisMock.set).toHaveBeenCalledWith(
  key,
  value,
  'EX',
  ttl,
  'NX'
);
```

### 3. 时间相关测试
```typescript
// 模拟过期时间
const expiredTime = Date.now() - 1200001; // 超过20分钟
const validTime = Date.now() - 60000; // 1分钟前
```

## 测试配置

### Jest 配置（jest.config.js）
```javascript
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    '**/*.(t|j)s',
  ],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};
```

### 测试脚本（package.json）
```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:debug": "node --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand",
    "test:e2e": "jest --config ./test/jest-e2e.json"
  }
}
```

## 常见问题与解决方案

### 1. 依赖注入失败：`@InjectRedis()`

- **问题现象**: 单元测试启动时，出现类似 `Nest can't resolve dependencies of the XxxService` 的错误，提示找不到 `default_IORedisModuleConnectionToken`。

- **根本原因**: `CataService` 等服务使用 `@InjectRedis()` 装饰器（来自 `@nestjs-modules/ioredis` 库）注入 Redis 实例。当不指定连接名时，该装饰器默认使用 `'default_IORedisModuleConnectionToken'`作为注入令牌。测试模块中必须提供一个拥有相同令牌的 Provider，否则 Nest 无法创建服务实例。

- **解决方案**: 在 `Test.createTestingModule` 的 `providers` 数组中，使用正确的字符串令牌来提供 Redis 的 mock 实例。

- **正确示例**:
  ```typescript
  import { Test, TestingModule } from '@nestjs/testing';
  import { YourService } from './your.service';
  import { Redis } from 'ioredis';

  describe('YourService', () => {
    let service: YourService;
    let redisMock: jest.Mocked<Redis>;

    beforeEach(async () => {
      redisMock = {
        get: jest.fn(),
        set: jest.fn(),
        // ...根据需要 mock 其他方法
      } as any;

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          YourService,
          {
            // 使用正确的字符串令牌
            provide: 'default_IORedisModuleConnectionToken',
            useValue: redisMock,
          },
        ],
      }).compile();

      service = module.get<YourService>(YourService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });
  });
  ```
- **错误的做法**:
  - 尝试从 `@nestjs-modules/ioredis` 导入 `getRedisToken` 函数（该函数不存在）。
  - 使用不完整或错误的令牌字符串，如 `'IORedisModuleConnectionToken'`。
