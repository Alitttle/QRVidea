/**
 * 将字节转换为合适的单位（KB, MB, GB, TB）
 * @param {number} bytes - 要转换的字节数
 * @param {boolean} [si=false] - 是否使用SI标准（1000），默认false使用二进制标准（1024）
 * @param {number} [decimals=2] - 保留的小数位数，默认2位
 * @returns {string} 转换后的带单位字符串
 */
export function formatBytes(
  bytes: number | string,
  si: boolean = true,
  decimals: number = 2
): string {
  if (typeof bytes === 'string') {
    bytes = Number(bytes);
  }

  if (bytes === 0 || Object.is(NaN, bytes)) {
    return '0 B';
  }

  const unit: number = si ? 1000 : 1024;
  const units: string[] = si
    ? ['B', 'KB', 'MB', 'GB', 'TB']
    : ['B', 'KiB', 'MiB', 'GiB', 'TiB'];

  // 计算应该使用哪个单位
  const i: number = Math.floor(Math.log(bytes) / Math.log(unit));

  // 确保索引不超过单位数组长度
  const maxIndex: number = units.length - 1;
  const index: number = Math.min(i, maxIndex);

  // 计算值并保留指定小数位数
  const value: number = parseFloat(
    (bytes / Math.pow(unit, index)).toFixed(decimals)
  );

  return value + ' ' + units[index];
}

/**
 * 格式化时间, 将 1751278326349 格式化成 2025-06-30 17:39
 * @param time 时间戳
 * @returns 格式化后的时间
 */
export function formatTime(time: number | string) {
  // 如果时间戳是字符串，则转换为数字
  if (typeof time === 'string') {
    time = Number(time);
  }
  // 非法时间戳
  if (Object.is(time, NaN)) {
    return time;
  }
  const date = new Date(time);
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hour = date.getHours().toString().padStart(2, '0');
  const minute = date.getMinutes().toString().padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}`;
}
