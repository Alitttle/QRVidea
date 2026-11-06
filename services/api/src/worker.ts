import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker/worker.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { WorkerAPIModule } from './worker/worker-api.module';
import { outputLogger, workerLogger } from './common/initLogger';
import { assertPrivateLicenseOrExit } from './license/assert-private-license';
import {
  isBenignNetworkError,
  isBenignStderrMessage,
} from './common/benign-error';

const env = process.env.NODE_ENV;

function logProcessError(
  type: string,
  payload: Record<string, unknown>,
  error: unknown,
) {
  if (isBenignNetworkError(error)) {
    outputLogger.warn({ type, ...payload, error });
    return;
  }
  outputLogger.error({ type, ...payload, error });
}

async function bootstrap() {
  assertPrivateLicenseOrExit();

  await NestFactory.createApplicationContext(WorkerModule);
  console.debug(`Worker is running`);
  const app = await NestFactory.create<NestExpressApplication>(WorkerAPIModule);

  await app.listen(3016);
  if (env === 'production' || env === 'preRelease') {
    workerLogger.error({ msg: `${env} worker 启动成功` });
  }
}
bootstrap();

process.on('uncaughtException', function (error: Error, origin: string) {
  logProcessError('uncaughtException', { origin }, error);
});

process.on('unhandledRejection', (error) => {
  logProcessError('unhandledRejection', {}, error);
});

const originalConsoleError = console.error; // 保存原始的console.error方法

console.error = function (...args: unknown[]) {
  // 在这里可以对控制台错误进行处理
  outputLogger.error({ type: 'consoleError', error: args[0] });
  // 比如记录错误到日志文件
  originalConsoleError.apply(console, args); // 调用原始的console.error方法打印错误信息
};

const originalConsoleLog = console.log;

console.log = function (...args: unknown[]) {
  if (env !== 'production') {
    originalConsoleLog(...args);
  }
};

if (env === 'production' || env === 'preRelease') {
  // Redirect process stdout and stderr
  // @ts-expect-error - process.stdout.write signature override
  process.stdout.write = (function (write: (...args: unknown[]) => unknown) {
    return function (handlerString: unknown, encoding?: unknown, fd?: unknown) {
      if (!isBenignStderrMessage(handlerString)) {
        outputLogger.info({ type: 'stdout.write', handlerString });
      }
      write(handlerString, encoding, fd);
    };
  })(process.stdout.write.bind(process.stdout));

  // @ts-expect-error - process.stderr.write signature override
  process.stderr.write = (function (write: (...args: unknown[]) => unknown) {
    return function (handlerString: unknown, encoding?: unknown, fd?: unknown) {
      if (!isBenignStderrMessage(handlerString)) {
        outputLogger.info({ type: 'stderr.write', handlerString });
      }
      write(handlerString, encoding, fd);
    };
  })(process.stderr.write.bind(process.stderr));
}
