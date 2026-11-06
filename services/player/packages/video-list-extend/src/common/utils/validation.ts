/**
 * 验证索引是否有效
 */
export function isValidIndex(index: number, arrayLength: number): boolean {
	return index >= 0 && index < arrayLength
}

/**
 * 获取有效的索引，如果无效则返回默认值
 */
export function getValidIndex(
	index: number,
	arrayLength: number,
	fallback: number = 0
): number {
	return isValidIndex(index, arrayLength) ? index : fallback
}

