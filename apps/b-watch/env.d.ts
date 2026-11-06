declare interface ImportMetaEnv {
  /** 接口域名（服务端） */
  NUXT_SERVICE_API_DOMAIN: string;
  /** 接口 referer（服务端） */
  NUXT_SERVICE_API_REFEER: string;
  /** 专栏观看端 API 根地址（客户端 apiFetch） */
  NUXT_PUBLIC_API_BASE_URL: string;
  /** 播放器脚本 URL（私有化指向自托管 kingsway-player） */
  NUXT_PUBLIC_PLAYER_SCRIPT_URL?: string;
  /** HLS 切片域名（私有化 nginx-vod；未设置则用云端默认） */
  NUXT_PUBLIC_VOD_HLS_DOMAIN?: string;
}

declare interface Window {
  ssrData?: any;
}
