/** 提取配置中可用于字幕预览开关控制的布尔字段 */
type PreviewBooleanKeys<T> = {
	[K in keyof T]-?: T[K] extends boolean | undefined ? K : never
}[keyof T]

/** 提取受字幕预览影响字段的原始值快照，用于退出预览时恢复 */
export function createPreviewSnapshot<T extends object, K extends PreviewBooleanKeys<T>>(
	config: Partial<T>,
	keys: readonly K[]
): Partial<Pick<T, K>> {
	const snapshot = {} as Partial<Pick<T, K>>

	for (const key of keys) {
		snapshot[key] = config[key] as Partial<Pick<T, K>>[K]
	}

	return snapshot
}

/** 在字幕预览模式下，将受影响字段统一压成 false */
export function applyPreviewDisabled<T extends object, K extends PreviewBooleanKeys<T>>(
	config: Partial<T>,
	keys: readonly K[]
): Partial<T> {
	const nextConfig = { ...config } as Partial<T>

	for (const key of keys) {
		;(nextConfig as Partial<Record<K, boolean>>)[key] = false
	}

	return nextConfig
}
