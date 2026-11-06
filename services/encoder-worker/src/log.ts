import winston from 'winston';
import os from 'os';
import { LOGGER_FILE_PREFIX, LOG_DIR } from './constants';

const logger = winston.createLogger({
  defaultMeta: {
    hostname: os.hostname(),
  },
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: `${LOGGER_FILE_PREFIX}-error.log`, level: 'error', dirname: LOG_DIR }),
    new winston.transports.File({ filename: `${LOGGER_FILE_PREFIX}-info.log`, dirname: LOG_DIR })
  ]
});

export default logger.child({ source: 'Server' });