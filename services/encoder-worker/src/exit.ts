import logger from './log';

export let isExited = false;

export default (message: string) => {
  if (isExited) {
    return;
  }
  logger.info({ type: 'exit', message });
  isExited = true;
  process.exit();
};

export function getIsExited() {
  return isExited;
}
