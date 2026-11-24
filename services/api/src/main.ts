import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { inputLogger, outputLogger } from './common/initLogger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { ValidationPipe } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as express from 'express';
import cookieParser from 'cookie-parser';
import { isObject } from './common/utils';
import {
  isBenignNetworkError,
  isBenignStderrMessage,
} from './common/benign-error';
import { applySwaggerCircularDependencyPatch } from './common/swagger-circular-dependency-patch';
import config from './config';
import { resolveCorsOriginOption } from './config/cors-origin';
import { publicPlayerCorsOptions } from './media/public-player-cors';
import { assertPrivateLicenseOrExit } from './license/assert-private-license';
import { resolveMaterialPreviewPageRedirect } from './material/material-preview-page-redirect';

interface ExtendedError extends Error {
  code?: string;
  statusCode?: number;
  status?: number;
}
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

// 排除接口的 info 打印
const excludeInfo = [
  '/health/check-status',
  '/manage/discovery/heartbeat',
  '/actuator/health',
];

// OAuth callbacks contain an authorization code and a browser proof in the query.
const googleOAuthPaths = new Set(['/auth/login/google', '/oauth2/redirect/google']);

/**
 * 获取客户端 IP 地址
 * 考虑代理和负载均衡的情况
 */
function getClientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['x-real-ip'] as string) ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    (req as unknown as { ip?: string }).ip ||
    'unknown'
  );
}

// 错误捕捉相关函数
const middleCallback = (() => {
  return {
    errFun(error: Error, req: Request, res: Response, next: NextFunction) {
      if (googleOAuthPaths.has(req.path.replace(/\/$/, '').toLowerCase())) {
        return next(error);
      }
      const ip = getClientIp(req);
      const source: unknown =
        JSON.stringify(req.query) === '{}' ? (req.body as unknown) : req.query;
      const data: Record<string, unknown> = isObject(source) ? source : {};
      const msg = error.message;
      const path = req.path;
      const matType = path.match(/[^/]+/);
      const type = matType ? matType[0] : '';
      if (isBenignNetworkError(error)) {
        outputLogger.warn({
          data,
          msg,
          path,
          matType,
          type,
          error,
          ip,
        });
      } else {
        outputLogger.error({
          data,
          msg,
          path,
          matType,
          type,
          error,
          ip,
        });
      }
      next(error);
    },
    middleFun(req: Request, res: Response, next: NextFunction) {
      const path: string = req.path || '';
      const logRequest = !googleOAuthPaths.has(path.replace(/\/$/, '').toLowerCase());
      const ip = getClientIp(req);
      if (logRequest && !excludeInfo.includes(path)) {
        inputLogger.info({
          body: req.body as unknown,
          query: req.query as unknown,
          path,
          type: 'api',
          status: 'start',
          ip,
        });
      }
      req.on('error', (error: unknown) => {
        if (!logRequest) return;
        const errCode = isObject(error)
          ? (error as { code?: string }).code
          : undefined;
        if (errCode === 'ECONNRESET') {
          outputLogger.info({
            type: 'middleFunReq',
            error: error,
            body: req.body as unknown,
            query: req.query as unknown,
            path,
            user: req.user as unknown,
            ip,
          });
          return;
        }
        outputLogger.error({
          type: 'middleFunReq',
          error: error,
          body: req.body as unknown,
          query: req.query as unknown,
          path,
          user: req.user as unknown,
          ip,
        });
      });
      res.on('error', (error: unknown) => {
        if (!logRequest) return;
        outputLogger.error({
          type: 'middleFunRes',
          error: error,
          body: req.body as unknown,
          query: req.query as unknown,
          path,
          user: req.user as unknown,
          ip,
        });
      });
      res.on('finish', () => {
        if (logRequest && !excludeInfo.includes(path)) {
          inputLogger.info({
            body: req.body as unknown,
            query: req.query as unknown,
            path,
            type: 'api',
            user: req.user as unknown,
            status: 'end',
            ip,
          });
        }
      });
      next();
    },
  };
})();

async function bootstrap() {
  assertPrivateLicenseOrExit();

  // 禁用 NestJS 默认的 body parser，手动配置以支持大文件上传
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  // Stripe Webhook 需要 raw body 验签（私有化关闭支付时不挂载）
  if (config.deployMode !== 'private' && config.billingEnabled !== false) {
    app.use(
      '/billing/webhook/stripe',
      express.raw({ type: 'application/json' }),
      (req: Request, _res: Response, next: NextFunction) => {
        (req as Request & { rawBody?: Buffer }).rawBody = req.body as Buffer;
        next();
      },
    );
  }

  // 网宿点播日志回调：保留原始 body（与 global-live-server 录制回调一致）
  app.use(
    '/cdn/wangsu/vod/log/callback',
    express.raw({ type: '*/*', limit: '50mb' }),
  );

  // 手动配置 body parser，支持大文件上传（50MB）
  // 注意：对于 multipart/form-data，multer 会处理，这些中间件不会拦截
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  app.use((req: Request, res: Response, next: NextFunction) =>
    middleCallback.middleFun(req, res, next),
  );
  app.use(cookieParser());
  app.use((req: Request, res: Response, next: NextFunction) => {
    const target = resolveMaterialPreviewPageRedirect({
      method: req.method,
      path: req.path,
      accept: req.headers.accept,
      hasAuthToken: Boolean(req.headers['x-auth-token']),
      watchOrigin: config.watchDomain,
    });
    if (!target) {
      next();
      return;
    }
    res.redirect(302, target);
  });

  // Public embeds use no credentials, including published pages with an opaque origin.
  // Authenticated routes keep the configured origin allowlist.
  app.enableCors((req: Request, callback) => callback(null, publicPlayerCorsOptions(req) || {
    origin: resolveCorsOriginOption(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token'],
  }));

  // 配置全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 去除在类上不存在的属性
      transform: true, // 自动转换类型
      forbidNonWhitelisted: true, // 禁止非白名单属性
      transformOptions: {
        enableImplicitConversion: true, // 允许隐式转换
      },
    }),
  );

  // 配置静态文件服务
  app.useStaticAssets(join(__dirname, '..', 'public'));

  // 全局错误处理中间件
  app.use(
    (err: ExtendedError, req: Request, res: Response, next: NextFunction) => {
      // 处理 413 错误（请求实体过大）
      if (err.statusCode === 413 || err.status === 413) {
        return res.status(413).json({
          statusCode: 413,
          message:
            '请求实体过大，请检查服务器配置（Nginx client_max_body_size 或应用 body size 限制）',
          error: 'Payload Too Large',
        });
      }
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          statusCode: 400,
          message: '文件大小超过限制',
          error: 'Bad Request',
        });
      }
      if (err.message === '只允许上传图片文件') {
        return res.status(400).json({
          statusCode: 400,
          message: err.message,
          error: 'Bad Request',
        });
      }
      if (err.message === 'Multipart: Boundary not found') {
        return res.status(400).json({
          statusCode: 400,
          message: '请求格式错误，请确保使用 multipart/form-data 格式',
          error: 'Bad Request',
        });
      }
      next(err);
    },
  );

  app.use(
    (err: ExtendedError, req: Request, res: Response, next: NextFunction) =>
      middleCallback.errFun(err, req, res, next),
  );

  if (!env || ['development', 'test', 'local'].includes(env)) {
    applySwaggerCircularDependencyPatch();

    const options = new DocumentBuilder()
      .setTitle('cuplayer API')
      .setDescription('the api for cuplayer server nestjs')
      .setVersion('1.0')
      .addTag('cuplayer')
      .addApiKey(
        {
          type: 'apiKey',
          in: 'header',
          name: 'x-auth-token', // 与 ManageAuthGuard 里读取的 header 一致
          description: '管理后台 token',
        },
        'manage-token', // 这是 security name，后面给装饰器用
      )
      .addApiKey(
        {
          type: 'apiKey',
          in: 'header',
          name: 'x-auth-token', // 与 ViewerAuthGuard 里读取的 header 一致
          description: '观众 token',
        },
        'viewer-token', // 这是 security name，后面给装饰器用
      )
      .addApiKey(
        {
          type: 'apiKey',
          in: 'header',
          name: 'x-auth-token', // 与 SuperAdminGuard 里读取的 header 一致
          description: '超级管理员 token',
        },
        'super-admin-token', // 这是 security name，后面给装饰器用
      )
      .build();
    const document = SwaggerModule.createDocument(app, options);
    SwaggerModule.setup('api', app, document);
  }

  const port = process.env.PORT || 3015;
  await app.listen(port);
  outputLogger.info(
    `Application is running on: http://localhost:${port}, env: ${env}`,
  );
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
  })(
    process.stderr.write.bind(process.stderr) as unknown as (
      ...args: unknown[]
    ) => unknown,
  );
}
