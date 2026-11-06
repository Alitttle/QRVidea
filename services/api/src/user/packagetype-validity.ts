/**
 * packagetype.datetype：1=天，2=月，3=年
 * 与 addvalidity 组合计算套餐有效期增量。
 * addvalidity 无效时回退为 1 年（兼容历史写死逻辑）。
 */
export function addPackagetypeValidity(
  base: Date,
  options: {
    addvalidity?: number | null;
    datetype?: number | null;
  },
): Date {
  const amount = Number(options.addvalidity ?? 0);
  const datetype = Number(options.datetype ?? 0);
  const result = new Date(base.getTime());

  if (!(amount > 0)) {
    result.setFullYear(result.getFullYear() + 1);
    return result;
  }

  switch (datetype) {
    case 1:
      result.setDate(result.getDate() + amount);
      break;
    case 2:
      result.setMonth(result.getMonth() + amount);
      break;
    case 3:
      result.setFullYear(result.getFullYear() + amount);
      break;
    default:
      result.setFullYear(result.getFullYear() + 1);
      break;
  }

  return result;
}
