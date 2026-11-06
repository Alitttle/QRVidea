export class FileSizeUtil {
  /**
   * 转换流量可读格式
   */
  static formatFileSize(size: number): string {
    return this.formatFileSizeWithMaxUnit(size, 't');
  }

  /**
   * 根据最大单位格式化字节数据
   * 返回单位有Byte, KB, MB, GB, TB
   * @param maxUnit 可选值为b, k, m, g, t
   */
  static formatFileSizeWithMaxUnit(size: number, maxUnit: string): string {
    if (size === 0) {
      return '0';
    }

    const unitMap: { [key: string]: number } = {
      b: 1,
      k: 2,
      m: 3,
      g: 4,
      t: 5,
    };

    if (!unitMap[maxUnit.toLowerCase()]) {
      return '0';
    }

    const isLessZero = size < 0;
    size = Math.abs(size);
    let hrSize: string;
    const b = size;
    const k = size / 1024.0;
    const m = size / 1024.0 / 1024.0;
    const g = size / 1024.0 / 1024.0 / 1024.0;
    const t = size / 1024.0 / 1024.0 / 1024.0 / 1024.0;

    const dec1 = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const dec2 = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });

    if (t >= 1 && unitMap[maxUnit.toLowerCase()] >= 5) {
      hrSize = this.isDouble(t)
        ? `${dec1.format(t)} TB`
        : `${dec2.format(t)} TB`;
    } else if (g >= 1 && unitMap[maxUnit.toLowerCase()] >= 4) {
      hrSize = this.isDouble(g)
        ? `${dec1.format(g)} GB`
        : `${dec2.format(g)} GB`;
    } else if (m >= 1 && unitMap[maxUnit.toLowerCase()] >= 3) {
      hrSize = this.isDouble(m)
        ? `${dec1.format(m)} MB`
        : `${dec2.format(m)} MB`;
    } else if (k >= 1 && unitMap[maxUnit.toLowerCase()] >= 2) {
      hrSize = this.isDouble(k)
        ? `${dec1.format(k)} KB`
        : `${dec2.format(k)} KB`;
    } else {
      hrSize = this.isDouble(b) ? `${dec1.format(b)} B` : `${dec2.format(b)} B`;
    }

    if (isLessZero) {
      hrSize = '-' + hrSize;
    }
    return hrSize;
  }

  private static isDouble(value: number): boolean {
    return value % 1 !== 0;
  }
}
