import type VodPlayerCore from '@/core/vod-player-core'
import Plugin from './plugin'
import SwitchLanguage from '@/views/SwitchLanguage/SwitchLanguage.svelte';
import SwitchLanguageMobile from '@/views/SwitchLanguage/SwitchLanguageMobile.svelte';
import { get } from 'svelte/store'

class SwitchLanguagePlugin extends Plugin {
  static name = 'switch-language-plugin'
  switchLanguageComponent?: SwitchLanguage | SwitchLanguageMobile;
  container?: HTMLDivElement
  private unsub?: () => void
  private lastIsMobile?: boolean

  constructor() {
    super()
  }

  /**
   * @description: 安装插件
   * @param {VodPlayerCore} core
   * @return {void}
   */  
  install(core: VodPlayerCore) {
    const tracks = get(core.store.languageTracks)
    if (tracks.length < 2 && !core.playerOptions?.needSwitchLanguageButton) {
      return
    }
    this.container = document.createElement('div')
    this.unsub = core.store.layoutIsMobile.subscribe((isMobile) => {
      if (this.lastIsMobile === isMobile && this.switchLanguageComponent) {
        return
      }
      this.lastIsMobile = isMobile
      this.switchLanguageComponent?.$destroy()
      const Ctor = isMobile ? SwitchLanguageMobile : SwitchLanguage
      this.switchLanguageComponent = new Ctor({
        target: core.getRootElement(),
        props: {
          core
        }
      });
    })
  }

  /**
   * @description: 移除插件
   * @return {void}
   */  
  remove() {
    this.unsub?.()
    this.unsub = undefined
    this.switchLanguageComponent?.$destroy()
    this.switchLanguageComponent = undefined
    this.container = undefined
  }
}

export default SwitchLanguagePlugin
