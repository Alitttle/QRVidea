import { writable, type Writable } from 'svelte/store'

/** 点播实例相位。只描述现状，不改事件/密码/自动播语义。 */
export type VodPhase = 'created' | 'awaiting-visible' | 'resolving' | 'password' | 'ready' | 'destroyed'

export interface VodPhaseStore {
	phase: Writable<VodPhase>
	transition: (next: VodPhase) => void
}

const allowed: Record<VodPhase, VodPhase[]> = {
	created: ['awaiting-visible', 'resolving', 'destroyed'],
	'awaiting-visible': ['resolving', 'destroyed'],
	resolving: ['password', 'ready', 'destroyed'],
	password: ['ready', 'destroyed'],
	ready: ['destroyed'],
	destroyed: []
}

export function createVodPhaseStore(): VodPhaseStore {
	const phase = writable<VodPhase>('created')

	return {
		phase,
		transition(next: VodPhase) {
			phase.update((current) => {
				if (current === next || allowed[current].includes(next)) {
					return next
				}
				return current
			})
		}
	}
}
