import { buildResolveCustomPageResourceIdJs } from './customPageResourceId'

/**
 * 低代码页桥接脚本（内联注入）。无 token 时跳转专栏页由端上建 Web 游客。
 */
export function buildCustomPageBridgeScriptBody(apiBaseUrl: string): string {
  const API_BASE = JSON.stringify(apiBaseUrl.replace(/\/$/, ''))
  const resolveResourceIdFn = buildResolveCustomPageResourceIdJs()
  return `(function(){
${resolveResourceIdFn}
var PENDING_KEY='custom_page_pending_action';
var API_BASE=${API_BASE};
var subCache={};
var pendingReq={};
var prefetchTimer=null;
function normRid(rid){return(rid||'').trim()}
function getToken(){try{return localStorage.getItem('user_token')}catch(e){return null}}
function getReturnUrl(){return window.location.pathname+window.location.search+window.location.hash}
function toColumnPage(rid,action,returnUrl){
  var url='/column/'+encodeURIComponent(rid)+'?from_custom_page=1&custom_page_action='+encodeURIComponent(action)+'&custom_page_return='+encodeURIComponent(returnUrl);
  window.location.href=url
}
function readPending(){try{var raw=sessionStorage.getItem(PENDING_KEY);if(!raw){return null}return JSON.parse(raw)}catch(e){return null}}
function writePending(payload){try{sessionStorage.setItem(PENDING_KEY,JSON.stringify(payload))}catch(e){}}
function clearPending(){try{sessionStorage.removeItem(PENDING_KEY)}catch(e){}}
function fetchIsSubscribed(rid,token){
  if(!API_BASE){return Promise.resolve(false)}
  return fetch(API_BASE+'/video-column/'+encodeURIComponent(rid)+'/can-watch',{method:'GET',headers:{'Content-Type':'application/json','x-auth-token':token}})
    .then(function(res){return res.json().catch(function(){return null}).then(function(body){return{status:res.status,body:body}})})
    .then(function(r){if(r.status===401){try{localStorage.removeItem('user_token');localStorage.removeItem('user_info');localStorage.removeItem('guest_viewer_id')}catch(e){}return'auth'}
      var b=r.body;if(b&&b.statusCode===200&&b.data&&b.data.isSubscribed===true){return true}return false}).catch(function(){return false})
}
function getSubStatus(rid,token){
  if(subCache[rid]!==undefined){return Promise.resolve(subCache[rid])}
  if(pendingReq[rid]){return pendingReq[rid]}
  pendingReq[rid]=fetchIsSubscribed(rid,token).then(function(sub){if(sub==='auth'){subCache[rid]='auth'}else{subCache[rid]=(sub===true)}delete pendingReq[rid];return subCache[rid]}).catch(function(){delete pendingReq[rid];subCache[rid]=false;return false});
  return pendingReq[rid]
}
function prefetchRid(rid,token){if(!rid||!token)return;void getSubStatus(rid,token)}
function prefetchAll(){var token=getToken();if(!token)return;var seen={};try{document.querySelectorAll('[data-column-rid]').forEach(function(node){var rid=normRid(node.getAttribute('data-column-rid'));if(rid&&!seen[rid]){seen[rid]=1;prefetchRid(rid,token)}})}catch(e){}}
function schedulePrefetch(){if(prefetchTimer)clearTimeout(prefetchTimer);prefetchTimer=setTimeout(function(){prefetchTimer=null;prefetchAll()},50)}
function resumePendingIfNeeded(){
  var pending=readPending();if(!pending||!pending.rid){return}
  var token=getToken();if(!token){return}
  var rid=normRid(pending.rid);var action=pending.action||'play';var returnUrl=pending.returnUrl||getReturnUrl();clearPending();
  getSubStatus(rid,token).then(function(sub){if(sub===true){return}toColumnPage(rid,action,returnUrl)})
}
function getAction(el){var action=el.getAttribute('data-action');return action||'play'}
function handleNoTokenClick(rid,action,returnUrl,event){
  event.preventDefault();event.stopPropagation();writePending({rid:rid,action:action,returnUrl:returnUrl,createdAt:Date.now()});toColumnPage(rid,action,returnUrl)
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',function(){prefetchAll();schedulePrefetch()})}else{prefetchAll()}
try{new MutationObserver(function(){schedulePrefetch()}).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}
document.addEventListener('click',function(event){
  var rawTarget=event.target;if(!(rawTarget instanceof Element)){return}
  var el=rawTarget.closest('[data-require-auth][data-column-rid]');if(!el){return}
  var rid=normRid(el.getAttribute('data-column-rid'));if(!rid){return}
  var token=getToken();var action=getAction(el);var returnUrl=getReturnUrl();
  if(!token){handleNoTokenClick(rid,action,returnUrl,event);return}
  if(subCache[rid]===true){return}
  if(subCache[rid]===false){event.preventDefault();event.stopPropagation();toColumnPage(rid,action,returnUrl);return}
  if(subCache[rid]==='auth'){event.preventDefault();event.stopPropagation();writePending({rid:rid,action:action,returnUrl:returnUrl,createdAt:Date.now()});toColumnPage(rid,action,returnUrl);return}
  void getSubStatus(rid,token).then(function(sub){if(sub!==true){toColumnPage(rid,action,returnUrl)}})
},true);
resumePendingIfNeeded();
})();`
}
