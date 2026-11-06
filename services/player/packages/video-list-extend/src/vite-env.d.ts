/// <reference types="svelte" />
/// <reference types="vite/client" />

// 兜底：如果某些 TS 环境未正确带上 vite/client，也能识别静态资源导入
declare module '*.png' {
	const src: string
	export default src
}
