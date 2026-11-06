/**
 * 域名审核的枚举状态。
 * @author HuangYF
 */
export enum DomainStatus {
  /**
   * 待审核。
   */
  UNAUDITED = 'UNAUDITED',

  /**
   * 通过。
   */
  PASS = 'PASS',

  /**
   * 未通过。
   */
  FAIL = 'FAIL',
}

/**
 * 域名状态的中文描述映射
 */
export const DomainStatusText: Record<DomainStatus, string> = {
  [DomainStatus.UNAUDITED]: '待审核',
  [DomainStatus.PASS]: '通过',
  [DomainStatus.FAIL]: '未通过',
};

/**
 * 根据值获取枚举对象
 * @param value 值
 * @returns 枚举对象
 */
export function getDomainStatusByValue(value: string): DomainStatus {
  const status = Object.values(DomainStatus).find(
    (status) => status.toLowerCase() === value.toLowerCase(),
  );

  if (!status) {
    throw new Error(`value值非法，没有对应的枚举对象, value=${value}`);
  }

  return status;
}
