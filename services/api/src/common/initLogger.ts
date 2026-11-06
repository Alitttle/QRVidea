import { delay, isObject } from './utils';
import pino, { LoggerOptions } from 'pino';
import moment from 'moment';
import path from 'path';
import os from 'os';
import fs from 'fs';

const env = String(process.env.NODE_ENV);
let ip = process.env.POD_OWN_IP_ADDRESS;
if (!ip) {
  const netInfo = os.networkInterfaces(); //网络信息
  ip = netInfo?.eth0?.[0]?.address;
}

const loggerMap = new Map<string, pino.Logger>();
const basic = { io: 'output', logSource: 'server' };
const hostName = process.env.HOSTNAME;
const logDir = process.env.NODE_LOG_DIR || path.join(__dirname, '../../logs');

const loggerOptions: LoggerOptions = {
  mixin() {
    return {
      version: '1.0.0',
      name: 'polyv-cuplayer',
      logType: 'biz',
      currentTime: moment(new Date()).utcOffset('+08:00').format(),
    };
  },
  // timestamp: () => `,"time":"${moment(new Date()).utcOffset("+08:00")}"`,
  timestamp: () => `,"time":${Date.now()}`,
  hooks: {
    logMethod: function (args, method, _level) {
      if (args.length > 0) {
        if (isObject(args[0])) {
          if (args[0].error) {
            const obj =
              args[0].error instanceof Error
                ? printErrorLog(args[0].error)
                : {
                    errorMessage:
                      isObject(args[0].error) && args[0].error.message
                        ? args[0].error.message
                        : '',
                  };
            for (const key in obj) {
              args[0][
                `error${key.replace(/^[a-zA-Z]/, (v) => v.toUpperCase())}`
              ] = obj[key];
            }
          }
          if (JSON.stringify(args[0]) === '{}') {
            return;
          }
          args[0] = JSON.stringify({
            env,
            msg: args[0],
            type: String(args[0].type),
          });
        } else {
          args[0] = JSON.stringify({ env, msg: args[0] });
        }
      }
      // 错误日志仅落盘，不再外发钉钉告警
      method.apply(this, args);
    },
  },
};

// 错误栈函数名日志打印 - 不要使用匿名函数
function printErrorLog(e: Error): { [key: string]: unknown } | null {
  const stackStr = typeof e.stack === 'string' ? e.stack : '';
  const names = stackStr.match(/at (.*?) /g) || [];
  if (names.length === 0) {
    return null;
  }

  const nameStr = names[0];
  if (!nameStr || typeof nameStr !== 'string') {
    return null;
  }

  const stackName = nameStr.replace('at ', '')?.trim() || '';
  if (!stackName) {
    return null;
  }

  const result: { stack?: string; message: string; type: string } = {
    stack: e.stack,
    message: e.message,
    type: '',
  };
  if (stackName?.indexOf('Object.') !== -1) {
    const funcName = stackName?.replace(/Object\./g, '') || '';
    if (!funcName) {
      return null;
    }
    result.type = funcName;
  } else {
    result.type = stackName;
  }
  return result;
}

let logger = initLogger();

(async function () {
  if (env !== 'production' && env !== 'preRelease') {
    return;
  }
  while (true) {
    await delay(24 * 60 * 60 * 1000);
    logger = initLogger();
    Array.from(loggerMap.keys()).forEach((key) => {
      const [logSource, io] = key.split('_');
      const result = logger.child({ ...basic, logSource, io });
      loggerMap.set(key, result);
    });
  }
})();

function initLogger() {
  return env === 'production' || env === 'preRelease'
    ? pino(loggerOptions, pino.multistream(getStreams(), { dedupe: true }))
    : pino(loggerOptions);
  // return pino(loggerOptions);
}

function createLogDir(dir: string = logDir): void {
  fs.mkdirSync(dir, { recursive: true });
}

function getStreams(): pino.StreamEntry[] {
  createLogDir(logDir);
  const time = getTime();
  const infoUrl = `${logDir}/info_${ip}_${hostName}_${time}.log`; // 日志文件地址
  const errorUrl = `${logDir}/error_${ip}_${hostName}_${time}.log`; // 错误日志文件地址
  return [
    // 日志文件位置
    { level: 'info', stream: fs.createWriteStream(infoUrl) },
    { level: 'error', stream: fs.createWriteStream(errorUrl) },
  ];
}

function getTime() {
  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const d = date.getDate();
  const hours = date.getHours();
  const getZero = (num: number) => {
    return num < 10 ? `0${num}` : num;
  };
  return `${year}${getZero(month)}${getZero(d)}${getZero(hours)}`;
}

function initLoggerChild(options: {
  io: 'input' | 'output';
  logSource?: string;
}) {
  const { logSource = 'normal', io } = options;
  const key = `${logSource}_${io}`;
  const result = loggerMap.get(key) || logger.child({ ...basic, ...options });
  loggerMap.set(key, result);
  return {
    info: function (...args: unknown[]) {
      const cacheLogger = loggerMap.get(key);
      if (cacheLogger) {
        return cacheLogger.info(args.length === 1 ? args[0] : args);
      }
    },
    error: function (...args: unknown[]) {
      const cacheLogger = loggerMap.get(key);
      if (cacheLogger) {
        return cacheLogger.error(args.length === 1 ? args[0] : args);
      }
    },
    warn: function (...args: unknown[]) {
      const cacheLogger = loggerMap.get(key);
      if (cacheLogger) {
        return cacheLogger.warn(args.length === 1 ? args[0] : args);
      }
    },
  };
}

export const inputLogger = initLoggerChild({ io: 'input' });
export const outputLogger = initLoggerChild({ io: 'output' });
export const authLogger = initLoggerChild({ io: 'output', logSource: 'auth' });
export const emailLogger = initLoggerChild({
  io: 'output',
  logSource: 'email',
});
export const workerLogger = initLoggerChild({
  io: 'output',
  logSource: 'worker',
});
export const healthLogger = initLoggerChild({
  io: 'output',
  logSource: 'health',
});

/** 写日志前确保目录存在；导出供单测覆盖 */
export const ensureLogDir = createLogDir;
