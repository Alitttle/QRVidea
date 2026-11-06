/**
 * 聚合页专栏块播放器：与 kingsway-front 栏目观看页一致，走本地/Kingsway VodPlayer
 * 和 `/vod/video-no-cache`，不请求 player.polyv.net。
 */

const LOCAL_VOD_PLAYER_SCRIPT = 'http://127.0.0.1:10401/vod-player.min.js';
const CDN_VOD_PLAYER_SCRIPT =
  'https://test-m-assets.kingswayvideo.com/cuplayer-vod-player/cu-dev/vod-player.min.js';

/** 必须直接读 import.meta.env.XXX，打包器才会替换；动态下标读不到本地 API_HOST。 */
function readApiHost(): string {
  try {
    return String(import.meta.env.API_HOST || '').trim();
  } catch {
    return '';
  }
}

function readPlayerScriptUrl(): string {
  try {
    return String(import.meta.env.VITE_PLAYER_SCRIPT_URL || '').trim();
  } catch {
    return '';
  }
}

/** 构建产物可能没有注入口 env，运行时注入的私有化地址必须优先。 */
function readRuntimeUrl(key: 'apiHost' | 'playerScriptUrl'): string {
  if (typeof window === 'undefined') return '';
  const runtime = window.__VOD_PRIVATE__ as
    | Record<string, unknown>
    | undefined;
  const value = runtime?.[key];
  return typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
}

/** 播放器脚本：优先用构建期 VITE_PLAYER_SCRIPT_URL（私有化本地 env 指向 nginx-vod 30088）；
 * 没有配置时才回退到本机 10401 / 云端 CDN。 */
export function getColumnPlayerScriptUrl(): string {
  const runtimeUrl = readRuntimeUrl('playerScriptUrl');
  if (runtimeUrl) return runtimeUrl;
  const configured = readPlayerScriptUrl().replace(/\/$/, '');
  if (configured) {
    return configured;
  }
  const apiHost = readApiHost();
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(apiHost)) {
    return LOCAL_VOD_PLAYER_SCRIPT;
  }
  return CDN_VOD_PLAYER_SCRIPT;
}

/** 播放器拉视频详情的 API 根地址，与管理端 API_HOST 一致。 */
export function getColumnPlayerApiDomain(): string {
  return (
    readRuntimeUrl('apiHost') ||
    readApiHost().replace(/\/$/, '') ||
    'https://test-mexico.kingswayvideo.com'
  );
}

/**
 * 浏览器侧 `loadColumnVodPlayer(wrap, vidRaw, resolution)`。
 * 脚本地址和 apiDomain 在生成时写入，供发布页与分类运行时直接拼接。
 */
export function buildLoadColumnVodPlayerSource(
  playerScriptUrl: string = getColumnPlayerScriptUrl(),
  apiDomain: string = getColumnPlayerApiDomain()
): string {
  return `function loadColumnVodPlayer(wrap, vidRaw, resolution) {
    var vid = vidRaw || '';
    if (vid && vid.indexOf('_') === -1) {
      vid = vid + '_' + vid.charAt(0);
    }
    if (!wrap || !vid) return;
    var PLAYER_SRC = ${JSON.stringify(playerScriptUrl)};
    var API_DOMAIN = ${JSON.stringify(apiDomain)};
    var parent = document.createElement('div');
    parent.style.cssText = 'width:100%;height:0;position:relative;';
    var parts = String(resolution || '1920x1080').split(',')[0].split('x');
    var width = Number(parts[0]) || 1920;
    var height = Number(parts[1]) || 1080;
    parent.style.paddingTop = ((height / width) * 100).toFixed(2) + '%';
    wrap.innerHTML = '';
    wrap.appendChild(parent);
    var cid = 'cp-col-pl-' + Math.random().toString(36).slice(2, 11);
    var pc = document.createElement('div');
    pc.id = cid;
    pc.style.cssText = 'width:100%;height:100%;position:absolute;inset:0;';
    parent.appendChild(pc);
    function mount(detail) {
      if (!window.VodPlayer) return;
      var el = document.getElementById(cid);
      if (!el) return;
      var options = {
        vid: vid,
        width: '100%',
        height: '100%',
        apiDomain: API_DOMAIN,
        disableDataReport: true,
        autoplay: false
      };
      if (detail) options.videoDetail = detail;
      new window.VodPlayer(el, options);
    }
    function fetchDetail(done) {
      var base = String(API_DOMAIN || '').replace(/\\/$/, '');
      if (!base) { done(null); return; }
      var url = base + '/vod/video-no-cache/' + encodeURIComponent(vid) + '.json';
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        if (xhr.status < 200 || xhr.status >= 300) { done(null); return; }
        try {
          var json = JSON.parse(xhr.responseText);
          done(json && json.statusCode === 200 && json.data ? json.data : null);
        } catch (e) { done(null); }
      };
      xhr.onerror = function () { done(null); };
      xhr.send();
    }
    function ensurePlayer(done) {
      if (window.VodPlayer) { done(); return; }
      var existing = document.querySelector('script[data-cp-vod-player="1"]');
      if (existing) {
        existing.addEventListener('load', function () { done(); });
        return;
      }
      var s = document.createElement('script');
      s.src = PLAYER_SRC;
      s.async = true;
      s.setAttribute('data-cp-vod-player', '1');
      s.onload = function () { done(); };
      document.head.appendChild(s);
    }
    ensurePlayer(function () { fetchDetail(function (detail) { mount(detail); }); });
  }`;
}
