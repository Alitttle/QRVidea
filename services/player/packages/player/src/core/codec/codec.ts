/*
 * @Date: 2024-04-07 10:56:52
 * @Description: 解码器抽象类
 */
import type { HlsBufferTarget } from './hls-buffer'

abstract class Codec {
  abstract type: string;
  abstract setVideoSource(path: string): void
  abstract switchTrack(name: string, url: string): void;
  setForwardBuffer(target: HlsBufferTarget) {
    void target
  }
  destroy() {}
}

export default Codec
export type { Codec }