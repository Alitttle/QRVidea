import type { PlayerEvent } from '@kingsway/player'

/** 点播在 PlayerEvent 之上的事件。未知事件名运行时仍可转发。 */
export type VodPlayerEvent = PlayerEvent & {
	'switch-language': string
	'subtitle-switch': boolean
	'subtitle-loaded': unknown
}

export type VodPlayerEventName = keyof VodPlayerEvent
