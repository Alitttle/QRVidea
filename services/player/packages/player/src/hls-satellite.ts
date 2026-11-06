import HlsCodec from './core/codec/hls'

;(window as Window & { __KingswayHlsCodec?: typeof HlsCodec }).__KingswayHlsCodec = HlsCodec
