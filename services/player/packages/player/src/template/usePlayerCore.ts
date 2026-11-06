import { getContext } from 'svelte'
import type PlayerCore from '@player/core/player-core'

export const playerCoreContextKey = Symbol('playerCoreContextKey')

export function usePlayerCore() {
  return getContext<PlayerCore>(playerCoreContextKey)
}