# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development
- `npm run dev` - Start development server (uses local environment with SWC compiler)
- `npm run start:dev` - Start in watch mode (standard NestJS development)
- `npm run dev-worker` - Start worker process in development mode
- `npm run build` - Build both main and worker applications
- `npm run start:prod` - Start production server

### Testing
- `npm test` - Run all tests using Jest with SWC
- `npm run test:watch` - Run tests in watch mode
- `npm run test:cov` - Run tests with coverage report
- `npm run unit --name=filename` - Run specific unit test file
- `npm run test:service --type=auth` - Run service-specific tests
- `npm run test:e2e` - Run end-to-end tests
- `npm run test-ignore` - Run tests ignoring integration tests

### Code Quality
- `npm run lint` - Run ESLint with auto-fix and TypeScript type checking
- `npm run format` - Format code with Prettier

### Deployment
- `npm run pm2-dev` - Deploy to development using PM2 (both main and worker)

## Project Architecture

### Database Architecture
This project uses a **triple-database architecture**:

1. **Polyv Database (polyv)** - Legacy Polyv VOD system data
   - READ-ONLY operations preferred
   - Contains core user, video, and system data
   - Avoid modifying existing table structures

2. **Cuplayer Database (default)** - Cuplayer-specific data
   - New features should use this database
   - Migrated from Java version, contains historical data
   - Safe to add new tables, but modify existing tables carefully

3. **Analytics Database (analytics)** - Analytics and reporting data
   - Used for video monthly statistics and analytics
   - Separate database for reporting workloads

### Configuration Management
Uses **Apollo Configuration Center** for centralized configuration:
- Redis connection settings
- Aliyun services configuration  
- WeChat applet settings
- Database credentials for all three databases
- Environment-specific overrides

Configuration hot-reloads automatically when Apollo settings change.

### Core Modules

#### Authentication & Authorization
- `src/auth/` - JWT-based authentication, SMS verification, WeChat login
- Session management with Redis store
- Multi-provider registration (email, phone, WeChat)

#### User Management  
- `src/user/` - User entity management across both databases
- Union user concept bridging Polyv and Cuplayer users
- Support for different user types (CC users, regular users)

#### Video Management
- `src/video/` - Video upload, management, categorization
- Integration with Polyv API for video operations
- Dynamic entity factory pattern for different video table structures
- Monthly analytics tracking

#### External Integrations
- `src/aliyun-sms/` - Aliyun SMS service for verification codes
- `src/cos/` - Tencent Cloud Object Storage integration
- `src/polyv-api/` - Polyv API service wrapper
- `src/ali-oss/` - Aliyun OSS service

### Key Patterns

#### Redis Scripts
Lua scripts in `src/common/redis-scripts/` for atomic operations:
- Rate limiting with expiry
- Distributed locking
- Custom atomic operations

#### Dynamic Entity Factories  
`src/common/polyv-factory.ts` creates TypeORM entities dynamically based on configuration, allowing flexible table structures.

#### Configuration Pattern
Environment-specific configs in `src/config/` with Apollo integration for runtime updates.

#### Error Handling
Standardized response format using `portResult` pattern:
- `portResult.success(data)`
- `portResult.fail(message)`  
- `portResult.error(message)`

## Testing Conventions

### Test File Locations
- **Unit tests**: `src/**/*.spec.ts` (alongside source files)
- **Integration tests**: `test/integration/**/*.spec.ts`
- **E2E tests**: `test/**/*.e2e-spec.ts`

### Testing Patterns
- Use `jest.mock()` for module-level mocking
- Mock all external dependencies (Redis, databases, APIs)
- Follow AAA pattern: Arrange, Act, Assert
- Test error scenarios before success scenarios
- Use `portResult` pattern for response assertions

### Mock Patterns
```typescript
// Redis mocking
const redisMock = {
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
} as any;

// NestJS IORedis injection token
{
  provide: 'default_IORedisModuleConnectionToken',
  useValue: redisMock,
}
```

## Unit Test Coverage Strategy

### Current Status
- **Overall Coverage**: 59.07% (Target: 80%+)
- **Coverage Report**: Run `npm run test:cov` to generate detailed reports
- **Coverage Directory**: `./coverage/` contains HTML reports for detailed analysis

### Priority Testing Strategy

#### 🔴 **Priority 1: Critical Business Logic (0-25% coverage)**
Focus on core business functionality that directly impacts user security and main workflows:

**Authentication Module** (`src/auth/`):
- `auth.controller.ts` (0% coverage) - **CRITICAL**: User registration, login, password reset
- `auth.service.ts` (73% coverage) - Missing: WeChat login flows, session management  
- `guards/*.ts` (0-44% coverage) - Security guards for route protection

**User Management** (`src/user/`):
- `user.service.ts` (25% coverage) - User CRUD operations, email validation
- Database entity operations and dual-database queries

**Video Management** (`src/video/`):
- `video.service.ts` (23% coverage) - Video upload, status tracking, callback handling
- `video.controller.ts` (69% coverage) - Upload APIs and error handling

**External API Integration**:
- `polyv-api.service.ts` (15% coverage) - Third-party API calls, error handling

#### 🟡 **Priority 2: Infrastructure & Configuration (0-50% coverage)**
Essential for system stability and configuration management:

**Configuration Management**:
- `app.module.ts` (0% coverage) - Application bootstrap and module wiring
- `common/apollo/` (20-60% coverage) - Dynamic configuration updates
- `common/initRedis.ts` (0% coverage) - Redis connection management
- `common/polyv-factory.ts` (0% coverage) - Dynamic entity creation

**Utility Functions**:
- `common/utils.ts` (69% coverage) - Core utility functions
- `common/decorators/` (50-97% coverage) - Method locks and validation decorators

#### 🟢 **Priority 3: Well-Tested Modules (80%+ coverage)**
Maintain and enhance existing good coverage:
- `aliyun-sms.service.ts` (100% coverage) - Continue maintaining
- `cos.service.ts` (100% coverage) - Continue maintaining  
- `common/sign-api.util.ts` (100% coverage) - Continue maintaining

### Testing Implementation Guidelines

#### 1. **Unit Test Standards**
```typescript
// Standard test structure for services
describe('ServiceName', () => {
  let service: ServiceName;
  let mockDependency: jest.Mocked<DependencyType>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ServiceName,
        { provide: DependencyName, useValue: createMockDependency() }
      ],
    }).compile();
    
    service = module.get<ServiceName>(ServiceName);
    mockDependency = module.get(DependencyName);
  });

  // Test success scenarios
  describe('methodName - success cases', () => {
    it('should handle valid input correctly', async () => {
      // Arrange
      const input = { valid: 'data' };
      mockDependency.method.mockResolvedValue(expectedResult);
      
      // Act  
      const result = await service.methodName(input);
      
      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual(expectedData);
    });
  });

  // Test error scenarios
  describe('methodName - error cases', () => {
    it('should handle invalid input gracefully', async () => {
      // Test error handling
    });
  });
});
```

#### 2. **Controller Test Standards**
```typescript
// Standard controller test structure
describe('ControllerName', () => {
  let controller: ControllerName;
  let service: jest.Mocked<ServiceName>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [ControllerName],
      providers: [
        { provide: ServiceName, useValue: createMockService() }
      ],
    }).compile();
    
    controller = module.get<ControllerName>(ControllerName);
    service = module.get(ServiceName);
  });

  // Test each endpoint
  describe('POST /endpoint', () => {
    it('should return success response for valid request', async () => {
      // Test HTTP endpoint behavior
    });
    
    it('should return error response for invalid request', async () => {
      // Test validation and error responses
    });
  });
});
```

#### 3. **Integration Test Standards**
```typescript
// Integration tests for complex workflows
describe('Integration: User Registration Flow', () => {
  // Test complete workflows involving multiple services
  it('should complete full registration with SMS verification', async () => {
    // Test end-to-end user registration
  });
});
```

### Coverage Targets & Milestones

#### Short-term Goals (2-4 weeks):
- **Authentication Module**: 85%+ coverage
- **User Service**: 80%+ coverage  
- **Video Service**: 75%+ coverage
- **Overall Project**: 70%+ coverage

#### Medium-term Goals (1-2 months):
- **All Controllers**: 85%+ coverage
- **All Services**: 80%+ coverage
- **Core Business Logic**: 90%+ coverage
- **Overall Project**: 80%+ coverage

#### Long-term Maintenance:
- **New Features**: Require 85%+ coverage before merge
- **Critical Bug Fixes**: Include regression tests
- **Refactoring**: Maintain or improve existing coverage
- **Overall Project**: Maintain 80%+ coverage

### Testing Tools & Configuration

#### Coverage Analysis:
```bash
# Generate coverage report
npm run test:cov

# View detailed HTML report
open coverage/lcov-report/index.html

# Check coverage for specific files
npm test -- --coverage --collectCoverageFrom="src/auth/**/*.ts"
```

#### Coverage Exclusions:
Current Jest configuration excludes:
- `src/**/*.spec.ts` - Test files
- `src/**/*.d.ts` - Type definition files  
- `src/main.ts` - Application bootstrap

#### Testing Commands:
- `npm test` - Run all tests with open handle detection
- `npm run test:watch` - Run tests in watch mode for development
- `npm run test:cov` - Generate coverage report with force exit
- `npm run unit --name=filename` - Run specific unit test file
- `npm run test:service --type=auth` - Run service-specific tests

### Code Quality Gates

#### Pre-commit Requirements:
- All new services must have >80% test coverage
- All new controllers must have >85% test coverage
- Critical business logic (auth, payments, data) must have >90% coverage
- No decrease in overall project coverage percentage

#### Review Checklist:
- [ ] Unit tests cover all public methods
- [ ] Error scenarios are tested
- [ ] External dependencies are properly mocked
- [ ] Integration tests cover critical workflows
- [ ] Tests follow established patterns and conventions

## Environment Setup

### Local Development
- Environment: `NODE_ENV=local`
- Uses local Redis (127.0.0.1:6379) 
- Mock/test configurations for external services
- Swagger API docs available at `/api`

### Database Connections
Configure three databases in your environment:
- Default connection: Cuplayer database
- 'polyv' connection: Polyv database
- 'analytics' connection: Analytics database

### Required Services
- MySQL 5.7+
- Redis 6.0+
- Apollo Configuration Center access

## Development Notes

### When Adding New Features
1. Prefer creating new tables in the Cuplayer database
2. Use the established `portResult` response pattern
3. Add appropriate Redis caching where beneficial
4. Follow the existing authentication/authorization patterns
5. Write comprehensive tests following the established patterns

### Worker Process
The project includes a separate worker process:
- Configured in `nest-cli-worker.json`
- Built with `npm run build` (builds both main and worker)
- Started with `npm run dev-worker` for development
- PM2 deployment handles both processes

### Custom Mode Support
This project includes custom development mode prompts in `custom-mode-prompts/`:
- Use `/test` commands for generating tests
- Follow established testing patterns and conventions
- Reference test.md for comprehensive testing guidelines

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **polyv-cuplayer-node** (8729 symbols, 18035 relationships, 300 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> If any GitNexus tool warns the index is stale, run `npx gitnexus analyze` in terminal first.

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `gitnexus_impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `gitnexus_detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `gitnexus_query({query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `gitnexus_context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `gitnexus_impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `gitnexus_rename` which understands the call graph.
- NEVER commit changes without running `gitnexus_detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `gitnexus://repo/polyv-cuplayer-node/context` | Codebase overview, check index freshness |
| `gitnexus://repo/polyv-cuplayer-node/clusters` | All functional areas |
| `gitnexus://repo/polyv-cuplayer-node/processes` | All execution flows |
| `gitnexus://repo/polyv-cuplayer-node/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->
