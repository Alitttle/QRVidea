/// <reference types="svelte" />
/// <reference types="vite/client" />

declare module '*.svelte' {
	import { SvelteComponent } from 'svelte'
	export default SvelteComponent
}

declare module 'subtitle' {
	export function parse(input: string): unknown
}

declare module '*.svg?raw' {
	const content: string
	export default content
}

interface Window {
	VodPlayer?: new (
		el: string | Element,
		options?: Record<string, unknown>,
		cb?: (player: unknown) => void
	) => unknown
	__KINGSWAY_PLAYER_SCRIPT__?: string
}
