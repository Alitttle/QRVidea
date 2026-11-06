/**
 * WS5 交付面 —— 提醒任务必须挂在 worker（3011）上，且是 **D20/§11.4 的单阶段一个 cron**
 *
 * 断言口径的唯一来源：docs/execution-plan.md **§11.4**（它明写取代 §5.3 与 §10.3）+ CONTEXT.md **D20**。
 *
 * ══ §11.4 契约 ══
 *  - **只有一个**提醒相关的 `@Cron`，表达式 `0 3 * * *`（**凌晨 3 点整**，不是 3:30），
 *    且带 `timeZone: 'Asia/Shanghai'`（容器 TZ 常是 UTC，不写会提前 8 小时跑）；
 *  - 这一个 cron **既扫描又发送**（一次执行内完成）：分页取集合 → 每批 ≤20 批量取 PCS
 *    （SPACE / TRAFFIC 各一轮）→ 精判 → 命中即发 → 写 `notification_log`；
 *  - 两阶段（`30 3 * * *` 只扫描写 pending + `0 9 * * *` 只发送）**已全部作废**，不得残留；
 *    第一轮的 `0 0 10 * * *`（10:00 又扫又发）同样不得残留；
 *  - 任务只能在 worker：主服务（3010）与 worker（3011）是两个独立部署。
 *
 * ══ 命名无关的三个手法（沿用上一轮验证有效的做法）══
 *  ① `@Cron` 的注册信息用**源码解析**（@nestjs/schedule 的元数据 key 属内部实现，不适合当契约），
 *     按 cron 表达式反查方法名 → 不绑定实现给方法起什么名字；
 *  ② 用 Proxy 记录 cron 真实调了 NotificationService 的哪些方法（不绑定入口方法名）；
 *  ③ 「哪个 cron 是提醒任务」用**方法体里是否引用 notificationService** 判定，而不是靠方法名。
 *
 * 单阶段「既扫描又发送」的**行为**断言在 src/notification/notification.service.spec.ts 里
 * （本文件只锁 cron 的个数、表达式、时区、挂载位置与异常吞噬）。
 */
import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { TasksService } from './corn';
import { WorkerModule, WORKER_DEFAULT_ENTITIES } from './worker.module';
import { NotificationService } from '../notification/notification.service';
import { NotificationModule } from '../notification/notification.module';
import { NotificationLog } from '../notification/entity/notification-log.entity';
import { workerLogger } from '../common/initLogger';

const cornSource = readFileSync(join(__dirname, 'corn.ts'), 'utf8');

/** 源码级断言只看代码行：注释里写「已去掉两阶段」是允许的，代码里残留才是问题 */
const cornCode = cornSource
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
  .join('\n');

type CronMethod = {
  /** 原始表达式（可能是 5 段或 6 段） */
  expression: string;
  methodName: string;
  /** @Cron(...) 括号里的全部内容（含 options，用于断言 timeZone） */
  decorator: string;
  /** 方法体源码（用于判定「这个 cron 是不是提醒任务」） */
  body: string;
};

/** 从 startIndex（指向 `{`）开始做花括号配对，返回 `{...}` 全段；跳过字符串与注释 */
const extractBalancedBlock = (source: string, startIndex: number): string => {
  let depth = 0;
  let index = startIndex;
  let quote: string | null = null;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (quote) {
      if (char === '\\') {
        index += 2;
        continue;
      }
      if (char === quote) {
        quote = null;
      }
      index += 1;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      index += 1;
      continue;
    }
    if (char === '/' && next === '/') {
      index = source.indexOf('\n', index);
      if (index < 0) break;
      index += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      index = source.indexOf('*/', index);
      if (index < 0) break;
      index += 2;
      continue;
    }
    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startIndex, index + 1);
      }
    }
    index += 1;
  }
  return source.slice(startIndex);
};

/** 解析 corn.ts 里所有 `@Cron(...) async xxx() {...}` */
const parseCronMethods = (): CronMethod[] => {
  const result: CronMethod[] = [];
  const pattern = /@Cron\(([\s\S]*?)\)\s*(?:\r?\n\s*)async\s+(\w+)\s*\(/g;
  let matched: RegExpExecArray | null;
  while ((matched = pattern.exec(cornSource)) !== null) {
    const expression = matched[1].match(/['"`]([^'"`]+)['"`]/)?.[1];
    if (!expression) {
      continue;
    }
    // 方法体：从签名右括号之后的第一个 `{` 开始配对
    const signatureEnd = cornSource.indexOf(')', pattern.lastIndex);
    const bodyStart = cornSource.indexOf('{', signatureEnd);
    result.push({
      expression,
      methodName: matched[2],
      decorator: matched[1],
      body: bodyStart > 0 ? extractBalancedBlock(cornSource, bodyStart) : '',
    });
  }
  return result;
};

/** 5 段（分 时 日 月 周）或 6 段（秒 分 时 日 月 周）都归一成 5 段，方便比较 */
const normalizeExpression = (expression: string): string => {
  const fields = expression.trim().split(/\s+/);
  return (fields.length === 6 ? fields.slice(1) : fields).join(' ');
};

/** 提醒相关的 cron = 方法体里调了 notificationService 的 cron（不靠方法名猜） */
const notificationCrons = (): CronMethod[] =>
  parseCronMethods().filter((method) => /notificationService\s*\./.test(method.body));

/** 用 Proxy 记录 cron 方法真实调了 NotificationService 的哪些方法（不绑定方法名） */
const buildRecordingService = () => {
  const called: string[] = [];
  const recorder = new Proxy(
    {},
    {
      get: (_target, property) => {
        if (typeof property !== 'string' || property === 'then') {
          return undefined;
        }
        called.push(property);
        return jest.fn().mockResolvedValue({ triggerDate: '2026-09-10' });
      },
    },
  );
  return { called, recorder };
};

/** 不管 cron 调的是哪个入口，一律抛错（命名无关地验证「异常被吞掉 + 记日志」） */
const buildFailingService = () =>
  new Proxy(
    {},
    {
      get: (_target, property) =>
        typeof property !== 'string' || property === 'then'
          ? undefined
          : jest.fn().mockRejectedValue(new Error('db down')),
    },
  );

const buildTasksServiceWith = (notificationService: unknown): TasksService => {
  const service = Object.create(TasksService.prototype) as TasksService;
  (service as any).notificationService = notificationService;
  return service;
};

/** Nest 的 @Module 元数据（MODULE_METADATA.* 就是这几个字符串 key） */
const moduleMetadata = (target: unknown, key: string): unknown[] =>
  (Reflect.getMetadata(key, target as object) ?? []) as unknown[];

describe('worker 提醒任务（WS5 / §11.4 单阶段一个 cron）', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('① 只有一个提醒 cron，且是 03:00（不是 03:30、不是 09:00）', () => {
    it('corn.ts 里引用 notificationService 的 cron **只有一个**', () => {
      const crons = notificationCrons();
      const described = crons.map(
        (cron) => `${cron.expression} → ${cron.methodName}`,
      );

      // 失败时 jest 会把「现在有哪几个提醒 cron」直接打在 diff 里
      expect(described).toHaveLength(1);
    });

    it('那个 cron 的表达式是 0 3 * * *（凌晨 3 点整，每日一次）', () => {
      const cron = notificationCrons()[0];

      expect(cron).toBeDefined();
      expect(normalizeExpression(cron.expression)).toBe('0 3 * * *');
      const [minute, hour, day, month, week] = normalizeExpression(
        cron.expression,
      ).split(' ');
      expect({ minute, hour, day, month, week }).toEqual({
        minute: '0',
        hour: '3',
        day: '*',
        month: '*',
        week: '*',
      });
    });

    it('带 timeZone: Asia/Shanghai（容器 TZ 常是 UTC，不写会提前 8 小时跑）', () => {
      const cron = notificationCrons()[0];

      expect(cron).toBeDefined();
      expect(cron.decorator).toMatch(/timeZone:\s*['"]Asia\/Shanghai['"]/);
    });

    it('两阶段的旧 cron（30 3 * * * / 0 9 * * *）与第一轮的 10:00 cron 都不得残留', () => {
      const expressions = parseCronMethods().map((method) =>
        normalizeExpression(method.expression),
      );

      for (const forbidden of ['30 3 * * *', '0 9 * * *', '0 10 * * *']) {
        expect({ forbidden, expressions }).toEqual({
          forbidden,
          expressions: expressions.filter((item) => item !== forbidden),
        });
      }
      // 源码（剔除注释行）里也不得留着这两个表达式字符串
      expect(cornCode).not.toMatch(/['"`]30 3 \* \* \*['"`]/);
      expect(cornCode).not.toMatch(/['"`]0 9 \* \* \*['"`]/);
    });

    it('cron 里只调用 NotificationService 的**一个**入口（单阶段：一次执行内既扫描又发送）', async () => {
      const { called, recorder } = buildRecordingService();

      await (buildTasksServiceWith(recorder) as any)[
        notificationCrons()[0].methodName
      ]();

      expect(called.length).toBeGreaterThan(0);
      expect(new Set(called).size).toBe(1);
      // 源码级同一条：corn.ts 里出现的 `notificationService.xxx` 只有一个不同的方法名
      const entries = [
        ...new Set(
          [...cornCode.matchAll(/notificationService\s*\.\s*(\w+)/g)].map(
            (match) => match[1],
          ),
        ),
      ];
      expect(entries).toHaveLength(1);
    });

    it('cron 方法体自己不碰渠道 / 微信（发送逻辑在 NotificationService 里）', () => {
      const body = notificationCrons()[0].body;

      expect(body).toMatch(/notificationService\s*\./);
      expect(body).not.toMatch(/AppletSubscribeChannel/);
      expect(body).not.toMatch(/api\.weixin\.qq\.com/);
      expect(body).not.toMatch(/NOTIFICATION_CHANNEL/);
    });

    it('任务内部异常被吞掉并记日志（定时任务不能因为一次失败停摆）', async () => {
      const cron = notificationCrons()[0];
      const service = buildTasksServiceWith(buildFailingService());

      await expect((service as any)[cron.methodName]()).resolves.toBeUndefined();
      expect(workerLogger.error).toHaveBeenCalled();
    });
  });

  describe('② 任务挂在 worker（3011），不在主服务（3010）', () => {
    it('TasksService 只由 WorkerModule 提供（AppModule 里没有它）', () => {
      const workerProviders = moduleMetadata(WorkerModule, 'providers');

      expect(workerProviders).toContain(TasksService);
      // 主服务不跑定时任务：app.module.ts 里不得出现 TasksService
      const appModuleSource = readFileSync(
        join(__dirname, '..', 'app.module.ts'),
        'utf8',
      );
      expect(appModuleSource).not.toMatch(/TasksService/);
      expect(appModuleSource).not.toMatch(/from\s+['"]\.\/worker\/corn['"]/);
    });

    it('NotificationModule 在 WorkerModule 的依赖图里，且导出 NotificationService', () => {
      const workerImports = moduleMetadata(WorkerModule, 'imports');

      expect(workerImports).toContain(NotificationModule);
      expect(moduleMetadata(NotificationModule, 'exports')).toContain(
        NotificationService,
      );
    });

    it('TasksService 的构造参数里能拿到 NotificationService（依赖定位见 corn.spec.ts）', () => {
      const paramTypes = (Reflect.getMetadata(
        'design:paramtypes',
        TasksService,
      ) ?? []) as unknown[];

      expect(paramTypes).toContain(NotificationService);
    });

    it('notification_log 实体已注册进 worker 的 default 连接（否则 worker 里注入不到仓储）', () => {
      expect(WORKER_DEFAULT_ENTITIES).toContain(NotificationLog);
    });
  });
});
