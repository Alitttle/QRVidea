import { changeProtocol, startsWithProtocol } from "@polyv/utils/es/net";
import { formatSeconds as _formatSeconds } from '@polyv/utils/es/date';

export const isIframe = window.parent !== window;

/**
 * 生成指定长度的随机字符串
 * @param number 随机字符长度，选传，默认为 8
 */
export function randomStr(number = 8): string {
  const str = 'ABCDEFGHJKMNPQRSTWXYZabcdefhijkmnprstwxyz2345678';
  let id = '';
  for (let i = 0; i < number; i++) {
    id += str.charAt(Math.floor(Math.random() * str.length));
  }
  return id;
}

/**
 * 格式化秒数
 * @param second 秒数
 */
export function formatSeconds(second: number) {
  return _formatSeconds(second, {
    segments: second >= 60 * 60 ? 3 : 2,
  });
}

export function getMaxMin(target: number, max: number, min: number): number {
  if (target > max) {
    return max;
  }
  if (target < min) {
    return min;
  }
  return target;
}

export function objectToStyle(styles: Record<string, string> | string): string {
  if (typeof styles === 'string') {
    return styles;
  }
  let styleText = '';

  for (const key in styles) {
    styleText += `${key}: ${styles[key]};`;
  }
  return styleText;
}

export function formatUrl(url: string) {
  if (!startsWithProtocol(url)) {
    let protocol = location.protocol.replace(':', '');
    if (!['https', 'http'].includes(protocol)) {
      protocol = 'https';
    }
    return changeProtocol(url, protocol);
  }
  return url;
}

/**
 * 获取事件对象中的坐标
 * @param event 事件对象
 */
export function getEventPosition(event: MouseEvent | TouchEvent): {
  clientX: number;
  clientY: number;
} {
  if (event instanceof MouseEvent) {
    return {
      clientX: event.clientX,
      clientY: event.clientY,
    };
  }

  const touch = event.touches[0] || event.changedTouches[0] || event.targetTouches[0];
  const touchX = touch.pageX;
  const touchY = touch.pageY;

  return {
    clientX: touchX,
    clientY: touchY,
  };
}

/**
 * 保留小数位
 * @param number
 * @param accuracy 精度，选传，默认为 2
 */
export function numberToFixed(number: number, accuracy = 2): number {
  return Number(number.toFixed(accuracy));
}

export function convertNewlinesToBr(str: string) {
  return str.replace(/\n/g, '<br/>');
}
