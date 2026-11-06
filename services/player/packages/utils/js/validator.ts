/*
 * @Date: 2024-02-26 23:50:56
 * @Description: 自定义校验器（class-validator扩展）
 */

/**
 * @description: 判断是否是节点
 * @param {unknown} value
 * @return {boolean}
 */
export function isNode(value: unknown) {
	return value instanceof Node
}
