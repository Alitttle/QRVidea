import { type ValidatedVodPlayerOptions, type VodPlayerOptions } from '@/core/options'
import PlayerEvents from '@/core/player-events'
import type { Plugin } from '@/core/plugins/plugin'
import { PluginHost } from '@/core/plugin-host'
import { DataReportPlugin, type ReportType } from '@/plugins/data-report/data-report'
import { ErrorPanelPlugin } from '@/plugins/error-panel'
import { createPlayerStore, type PlayerStore } from '@/store/player'
import type { VideoDetail } from '@/types/video'
import KPlayer from '@kingsway/player'
import '@kingsway/player/css'
import { getNode } from '@packages/utils/js'
import { sendQos } from '@packages/utils/js/qos'
import { get } from 'svelte/store'
import { version } from '../../package.json'
import { createVodPhaseStore } from '@/core/phase'
import { getSubtitleList, setShopifyProductList } from '@/core/extras-facade'
import type { VodPlayerEvent, VodPlayerEventName } from '@/core/vod-events'
import type { ShopifyProduct, ShopifyProductList } from '@/types/video'
import { VIDEO_PASSWORD_REQUIRED_STATUS, resolveApiDomain } from '@/core/session'
import { pauseThroughPlayer, playThroughPlayer } from '@/core/playback-facade'
import { LayoutSync } from './layout-sync'
import { PasswordFlow } from './password-flow'
import { getLanguageTrackItem, handleResolvedVideoDetail, prepareBeforeMount, resolveOptions } from './resolve-detail'
import { hasEmbedCover, ShellMount } from './shell-mount'
import { isExtrasWidget, isShopWidget } from '@/core/plugins/plugin-split'

/**
 * Vod 编排器：构造、install 顺序、destroy 顺序、对外转发。
 * 详情 / 密码 / 布局 / 壳层见同目录 resolve-detail、password-flow、layout-sync、shell-mount。
 */
class VodPlayerCore {
  static version = version
  readonly version: string;
  rootWrap?: Element;
  player?: KPlayer
  private pluginHost = new PluginHost()
  private readonly layout = new LayoutSync()
  private readonly password = new PasswordFlow()
  private readonly shell = new ShellMount()
  get plugins(): Record<string, Plugin> {
    return this.pluginHost.plugins
  }
  /** 远程配置，仅传入 vid的时候才会有 */
  remoteConfig?: VideoDetail
  /** 播放器选项 */
  playerOptions?: ValidatedVodPlayerOptions
  /** 播放器状态 */
  store: PlayerStore
  /** 是否切换语言中 */
  isSwitchLanguageing = false;
  /** 播放器事件 */
  private playerEvents?: PlayerEvents;
  private __lazyInitObserver?: IntersectionObserver;
  private __destroyed = false;

  get controlSvelte() {
    return this.shell.controlSvelte
  }

  set controlSvelte(value) {
    this.shell.controlSvelte = value
  }

  readonly phase = createVodPhaseStore()

  constructor(domNode: string | Element, options?: VodPlayerOptions, callback?: (event: VodPlayerCore) => void) {
    this.version = version
    this.store = createPlayerStore()
    if (typeof performance !== 'undefined' && performance.mark) {
      performance.mark('kingsway:new')
    }

    prepareBeforeMount(this, options)
    const node = getNode(domNode)
    if (!node) {
      throw new Error(`Vod Container only supports string type or element. ${domNode}-${node}`)
    }

    const lazyCfg = this.playerOptions?.lazyInitUntilVisible
    if (lazyCfg && typeof IntersectionObserver !== 'undefined') {
      const ioInit: IntersectionObserverInit =
        lazyCfg === true
          ? { root: null, rootMargin: '0px 0px 320px 0px', threshold: 0.01 }
          : lazyCfg
      let started = false
      this.__lazyInitObserver = new IntersectionObserver((entries) => {
        if (started || !entries.some((e) => e.isIntersecting)) {
          return
        }
        started = true
        this.__lazyInitObserver?.disconnect()
        this.__lazyInitObserver = undefined
        this.__startPrimaryInit(domNode, callback)
      }, ioInit)
      this.__lazyInitObserver.observe(node)
      this.phase.transition('awaiting-visible')
      return
    }

    this.__startPrimaryInit(domNode, callback)
  }

  isDestroyed() {
    return this.__destroyed
  }

  isPluginInstalled(name: string) {
    return this.pluginHost.isInstalled(name)
  }

  /**
   * mount → preprocess → resolve（含拉数）；懒加载时在首次进入视口后调用。
   */
  private __startPrimaryInit(domNode: string | Element, callback?: (event: VodPlayerCore) => void) {
    this.phase.transition('resolving')
    this.mount(domNode)
    this.preprocessPlayer()
    this.kickSatellitesIfNeeded(this.playerOptions?.videoDetail)
    resolveOptions(this, this.password, this.playerOptions).then(async () => {
      if (this.__destroyed) {
        return
      }
      if (get(this.store.errorCode) === VIDEO_PASSWORD_REQUIRED_STATUS) {
        this.phase.transition('password')
        this.shell.restore(this.rootWrap)
        this.__markReady()
        callback?.(this)
        return
      }
      this.kickSatellitesIfNeeded(this.remoteConfig)
      await this.installChromeAndIife()
      if (this.__destroyed) {
        return
      }
      this.phase.transition('ready')
      this.shell.restore(this.rootWrap)
      this.__markReady()
      callback?.(this)
      void this.completeSatellites()
    }).catch((error: Error) => {
      if (this.__destroyed) {
        return
      }
      if (get(this.store.errorCode) === VIDEO_PASSWORD_REQUIRED_STATUS) {
        this.phase.transition('password')
        this.password.mount(this)
      } else {
        this.installErrorPanel()
        this.sendQos({
          message: `resolveOptions error: ${error.message}`,
        });
      }
      this.shell.restore(this.rootWrap)
      console.error(error);
    });
  }

  private __markReady() {
    if (typeof performance === 'undefined' || !performance.mark) {
      return
    }
    performance.mark('kingsway:ready')
    try {
      performance.measure('kingsway:new-to-ready', 'kingsway:new', 'kingsway:ready')
    } catch {
      // marks 可能被清掉，不影响播放
    }
  }

  private kickSatellitesIfNeeded(videoDetail?: VideoDetail) {
    if (this.__destroyed) {
      return
    }
    if (this.pluginHost.needsExtras(this.playerOptions, videoDetail)) {
      void this.pluginHost.ensureExtras()
    }
    if (this.pluginHost.needsShop(this.playerOptions, videoDetail)) {
      void this.pluginHost.ensureShop()
    }
  }

  private async installChromeAndIife() {
    await this.pluginHost.installChrome(this, this.playerOptions!, this.remoteConfig)
    if (this.__destroyed) {
      return
    }
    await this.pluginHost.installIifeWidgets(this, this.playerOptions!, this.remoteConfig)
  }

  private async completeSatellites() {
    await Promise.all([this.completeExtras(), this.completeShop()])
  }

  private async completeExtras() {
    if (this.__destroyed || !this.pluginHost.needsExtras(this.playerOptions, this.remoteConfig)) {
      return
    }
    await this.pluginHost.ensureExtras()
    if (this.__destroyed) {
      return
    }
    await this.pluginHost.installExtras(this, this.playerOptions!, this.remoteConfig)
  }

  private async completeShop() {
    if (this.__destroyed || !this.pluginHost.needsShop(this.playerOptions, this.remoteConfig)) {
      return
    }
    await this.pluginHost.ensureShop()
    if (this.__destroyed) {
      return
    }
    await this.pluginHost.installShop(this, this.playerOptions!, this.remoteConfig)
  }

  private installErrorPanel() {
    this.pluginHost.installOne(ErrorPanelPlugin.name, this, this.playerOptions, this.remoteConfig)
  }

  public getApiDomain() {
    return resolveApiDomain(this.playerOptions)
  }

  get renderIsMobile() {
    return get(this.store.layoutIsMobile)
  }

  /** 运行时切换/解锁移动端布局，不重建实例、不中断播放 */
  public setForceMobile(value?: boolean) {
    this.layout.setForceMobile(this, value)
  }

  /** 获取语言数据 */
  public getLanguageData() {
    return {
      languageTracks: get(this.store.languageTracks),
      currentLanguage: get(this.store.currentLanguage),
    };
  }

  /** 运行时再装业务挂件（admin / ready 回调后置 setter 依赖这条） */
  public async ensureExtraPlugin(name: string) {
    if (this.__destroyed) {
      return
    }
    if (isExtrasWidget(name)) {
      await this.pluginHost.ensureExtras()
      if (this.__destroyed) {
        return
      }
    }
    if (isShopWidget(name)) {
      await this.pluginHost.ensureShop()
      if (this.__destroyed) {
        return
      }
    }
    await this.pluginHost.installOne(name, this, this.playerOptions, this.remoteConfig)
    if (this.__destroyed) {
      return
    }
    return this.plugins[name]
  }

  /** 获取字幕列表 */
  public getSubtitleList() {
    return getSubtitleList(this)
  }

  /**
   * Shopify 商品轮播：实时更新商品列表（用于编辑预览/增删改排序）
   */
  public setShopifyProductList(list: ShopifyProduct[] | ShopifyProductList, total?: number) {
    setShopifyProductList(this, list, total)
  }

  public async verifyVideoPassword(password: string) {
    const options = this.playerOptions
    const videoDetail = await this.password.fetchVerifiedDetail(this, password)

    if (this.__destroyed) {
      return
    }

    this.password.remove()
    // 验证成功后，使用接口返回的完整数据完成第一次真正的播放器初始化。
    handleResolvedVideoDetail(this, this.password, videoDetail, options!)
    if (this.__destroyed) {
      return
    }
    this.kickSatellitesIfNeeded(this.remoteConfig)
    await this.installChromeAndIife()
    if (this.__destroyed) {
      return
    }
    this.phase.transition('ready')
    this.store.controlBarLocked.set(false)
    this.play()
    this.showControl()
    void this.completeSatellites()
  }

  public async switchLanguage(language: string, force = false) {
    if (!force && this.playerOptions?.switchLanguageIntercept) {
      const intercept = await this.playerOptions.switchLanguageIntercept(language);
      if (!intercept || this.__destroyed) {
        return;
      }
    }

    if (!force && (this.isSwitchLanguageing || language === get(this.store.currentLanguage))) {
      return;
    }

    const trackItem = getLanguageTrackItem(this, language);
    if (!this.player || !trackItem) {
      return;
    }

    this.store.currentLanguage.set(language);
    this.emit('switch-language', language);

    this.isSwitchLanguageing = true;

    const onTrackSwitched = () => {
      this.isSwitchLanguageing = false;
      this.player!.off('trackSwitched', onTrackSwitched);
    };
    this.player.on('trackSwitched', onTrackSwitched);

    this.player.switchTrack(trackItem.targetLanguage, trackItem.targetM3u8Url);
  }

  /**
   * @description: 预处理播放器，此时能获取到播放器实例
   */
  private preprocessPlayer() {
    const { preview: _preview } = this.playerOptions!
    this.pluginHost.createDefaults()
    if (this.playerOptions?.disableDataReport) {
      delete this.plugins[DataReportPlugin.name]
    }

    if (_preview) {
      this.store.preview.set(_preview!)
    }
  }

  public sendQos(data: Record<string, unknown>) {
    if (this.remoteConfig?.sourceVideoId) {
      data.vid = this.remoteConfig?.sourceVideoId;
    }
    sendQos(data);
  }

  /**
   * @description: 挂载
   */
  mount(domNode: string | Element) {
    const node = getNode(domNode)
    if (!node) {
      throw new Error(`Vod Container only supports string type or element. ${domNode}-${node}`)
    }
    const rootElement = node as HTMLElement;
    const keepHostCover = hasEmbedCover(this.playerOptions?.embedBackground)
    if (!keepHostCover) {
      this.shell.prepareRoot(rootElement)
    }

    this.rootWrap = node;

    this.player = new KPlayer(node, {
      ...this.playerOptions,
    });

    // remark 不建议
    this.store.playerCore.set(this.player);
    this.playerEvents = new PlayerEvents(this);
    this.shell.attachControl(this)

    this.layout.setupObserver(this)
    this.shell.initSlots(this.getRootElement())
    if (keepHostCover) {
      this.shell.hideInner(this.getRootElement())
    }
  }

  getTopRightPendant() {
    return this.shell.getTopRightPendant(this.getRootElement())
  }

  getRootElement() {
    return this.player!.getRootElement() as HTMLElement;
  }

  get paused() {
    return this.player!.paused;
  }

  set currentTime(value: number) {
    this.player!.currentTime = value
  }

  get currentTime() {
    return this.player!.currentTime
  }

  get isFullscreen() {
    return get(this.player!.store.isFullscreen);
  }

  /** 开始播放 */
  play() {
    playThroughPlayer({
      player: this.player,
      blocked: get(this.store.errorCode) === VIDEO_PASSWORD_REQUIRED_STATUS || this.password.isOpen,
      showControl: () => this.showControl(),
    })
  }

  /** 暂停 */
  pause() {
    pauseThroughPlayer(this.player)
  }

  /** 切换 HLS 前向缓冲：startup 首屏/邻屏，playing 正在播 */
  setHlsForwardBuffer(target: 'startup' | 'playing' | { maxBufferLength?: number; maxMaxBufferLength?: number }) {
    const player = this.player as
      | (KPlayer & { setHlsForwardBuffer?: (next: typeof target) => void })
      | undefined
    player?.setHlsForwardBuffer?.(target)
  }

  /** 进入全屏模式 */
  requestFullscreen() {
    this.player?.requestFullscreen()
  }

  /** 退出全屏模式 */
  exitFullscreen() {
    this.player?.exitFullscreen()
  }

  /** 显示控制栏 */
  showControl() {
    this.store.controlBarShow.set(true);
  }

  /** 上报数据 */
  reportData(type: ReportType) {
    if (this.plugins[DataReportPlugin.name]) {
      (this.plugins[DataReportPlugin.name] as DataReportPlugin).reportData(type);
    }
  }

  on(type: VodPlayerEventName, handler: (payload?: VodPlayerEvent[VodPlayerEventName]) => void) {
    this.player?.on(type as string, handler)
  }

  off(type: VodPlayerEventName, handler: (payload?: VodPlayerEvent[VodPlayerEventName]) => void) {
    this.player?.off(type as string, handler)
  }

  emit(event: VodPlayerEventName, data?: VodPlayerEvent[VodPlayerEventName]) {
    this.player?.emit(event as string, data);
  }

  destroy() {
    if (this.__destroyed) {
      return
    }
    this.phase.transition('destroyed')
    this.__destroyed = true;
    this.__lazyInitObserver?.disconnect();
    this.__lazyInitObserver = undefined;
    this.layout.destroy()
    this.shell.detachControl()
    this.password.remove()
    this.pluginHost.removeAll()
    this.playerEvents?.destroy()
    try {
      this.player?.destroy()
    } catch {
      // 半初始化销毁必须可重入
    }
    this.shell.restore(this.rootWrap)
  }
}

export default VodPlayerCore
