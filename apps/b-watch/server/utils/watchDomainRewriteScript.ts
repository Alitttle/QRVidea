import type { PlatformWatchRewriteConfig } from './platformWatchConfig'

function buildRewriteUrlJs(config: PlatformWatchRewriteConfig, currentHost: string): string {
  const watchBaseUrls = JSON.stringify(config.watchBaseUrls)
  const playerWatchHosts = JSON.stringify(config.playerWatchHosts)
  const hostLiteral = JSON.stringify(currentHost)
  const customWatchBase = JSON.stringify(`https://${currentHost}`)

  return `(function(){
  var host=${hostLiteral};
  var customWatchBase=${customWatchBase};
  var watchBaseUrls=${watchBaseUrls};
  var playerWatchHosts=${playerWatchHosts};
  window.WATCH_DOMAIN=customWatchBase;
  window.PLAYER_WATCH_DOMAIN=host;

  // 私有化 http 部署：用当前页协议，勿强制 https
  var pageProtocol=(typeof location!=='undefined'&&location.protocol)||'https:';

  function rewriteUrl(url){
    if(!url||typeof url!=='string')return url;
    var trimmed=url.trim();
    if(!/^https?:\\/\\//i.test(trimmed))return url;
    var parsed;
    try{parsed=new URL(trimmed)}catch(e){return url}
    var hostname=parsed.hostname.toLowerCase();
    var isPlayerHost=playerWatchHosts.indexOf(hostname)>=0;
    var isWatchHost=false;
    for(var i=0;i<watchBaseUrls.length;i++){
      try{
        if(new URL(watchBaseUrls[i]).hostname.toLowerCase()===hostname){isWatchHost=true;break}
      }catch(e){}
    }
    if(!isPlayerHost&&!isWatchHost)return url;
    if(parsed.pathname.indexOf('/front/video/view')===0||parsed.pathname.indexOf('/front/video/preview')===0){
      if(isPlayerHost||isWatchHost){
        parsed.protocol=pageProtocol;
        parsed.host=host;
        return parsed.toString();
      }
    }
    if(parsed.pathname.indexOf('/column/')===0&&isWatchHost){
      parsed.protocol=pageProtocol;
      parsed.host=host;
      return parsed.toString();
    }
    return url;
  }

  function patchAnchor(el){
    if(!el||!el.getAttribute)return;
    var href=el.getAttribute('href');
    if(!href)return;
    var next=rewriteUrl(href);
    if(next!==href)el.setAttribute('href',next);
  }

  function patchDom(){
    var nodes=document.querySelectorAll('a[href],[href]');
    for(var i=0;i<nodes.length;i++){patchAnchor(nodes[i])}
  }

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',patchDom);
  }else{
    patchDom();
  }
})();`
}

export function buildWatchDomainRewriteScript(options: {
  currentHost: string
  platformConfig: PlatformWatchRewriteConfig
}): string {
  return `<script>${buildRewriteUrlJs(options.platformConfig, options.currentHost)}</script>`
}

export function injectScriptAfterBodyOpen(html: string, script: string): string {
  const bodyOpenRegex = /<body[^>]*>/i
  if (bodyOpenRegex.test(html)) {
    return html.replace(bodyOpenRegex, (match) => `${match}${script}`)
  }
  return `${script}${html}`
}
