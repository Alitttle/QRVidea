import VodPlayer from './src/vod-player'
import '@/common/styles/base.scss'

export type { VodPlayerOptions } from './src/core/options'
export type { EmbedGoogleSeoEntry } from './src/core/embed-google-seo'
export { injectEmbedGoogleSEO } from './src/core/embed-google-seo'
export { TriggerMethod } from './src/interface'
export { initEmbed, initVideoSlideEmbed } from './src/vod-player'

export default VodPlayer