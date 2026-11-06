import KingswayPlayer from './src/kingsway-player'

export type { PlayerOptions } from './src/core/options'
export type { PlayerEvent } from './src/core/event-types';
export type { HlsBufferProfile, HlsBufferTarget, HlsForwardBuffer } from './src/core/codec/hls-buffer'
export { isAbrMasterM3u8 } from './src/core/utils/m3u8'
export * from './src/types/player'
export default KingswayPlayer