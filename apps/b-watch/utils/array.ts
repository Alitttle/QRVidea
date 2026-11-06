/**
 * 将数组分组
 * @param arr 数组
 * @param groupLen 每组数量
 * @returns 分组后的数组
 */
export function setArrGroup<T>(arr: T[] = [], groupLen = 3) {
  const groups: T[][] = [];
  arr.forEach((item, index) => {
    let group;
    if (groups.length > 0) {
      group = groups[groups.length - 1];
    } else {
      groups.push([]);
      group = groups[0];
    }
    if ((index + 1) % groupLen === 0) {
      group.push(item);
      if (index + 1 < arr.length) {
        groups.push([]);
      }
    } else {
      group.push(item);
    }
  });
  return groups;
}
