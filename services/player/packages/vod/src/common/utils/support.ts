import { canPlayNativeHls } from '@player/core/codec/native-hls'

/** 是否走原生 m3u8。Apple WebKit + canPlayType。 */
export function supportOriginalM3u8() {
  return canPlayNativeHls()
}
