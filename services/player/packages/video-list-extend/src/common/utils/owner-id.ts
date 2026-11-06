/**
 * 生成组件级别的唯一 ownerId，用于隔离 PreviewService 状态
 */
export function generateOwnerId(prefix: string): string {
	return `${prefix}-${Math.random().toString(36).slice(2)}`
}
