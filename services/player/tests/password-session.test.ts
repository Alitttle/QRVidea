import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
const hooks = registerHooks({
  resolve(name, context, next) {
    let source;
    if (name === '@/common/utils/language-config') source = 'export const findLanguageConfig = () => undefined;';
    if (name === '@packages/utils/js/request') source = 'export default {get: (...args) => globalThis.__sessionRequest.get(...args), post: (...args) => globalThis.__sessionRequest.post(...args)};';
    if (source) return {url:'data:text/javascript,'+encodeURIComponent(source),shortCircuit:true};
    return next(name, context);
  },
  load(url, context, next) {
    if (url.endsWith('/core/session.ts')) return {format:'module-typescript',source:readFileSync(new URL(url),'utf8').replace('import.meta.env.VITE_API_DOMAIN', "''"),shortCircuit:true};
    return next(url, context);
  }
});
const session = await import('../packages/vod/src/core/session.ts'); hooks.deregister();
test('runtime API configuration preserves the same-origin gateway or an explicit HTTPS prefix', () => {
  assert.equal(session.resolveApiDomain({ apiDomain: '/backend-api' }), '/backend-api');
  assert.equal(session.buildVideoDetailUrl('video-1', { apiDomain: '/backend-api' }), '/backend-api/vod/video/video-1.json');
  assert.equal(session.buildVideoDetailUrl('video-1', { apiDomain: 'https://videa.qrveo.com/backend-api' }, true), 'https://videa.qrveo.com/backend-api/vod/video-no-cache/video-1');
});
function fixture(detail) {
  const stored = new Map([['password_success_video-1','true']]);
  globalThis.window = {localStorage:{getItem:key=>stored.get(key)||null,setItem:(key,value)=>stored.set(key,value),removeItem:key=>stored.delete(key)}};
  const urls = [];
  globalThis.__sessionRequest = {get:async url=>{urls.push(url);return {statusCode:200,data:detail};},post:async()=>({statusCode:200,data:{...detail,passwordRequired:false,sourceVideoUrl:'https://media.test/verified.mp4'}})};
  return {stored,urls};
}
test('a forged local verification flag cannot clear the server password requirement or select no-cache', async()=>{
  const detail = {passwordRequired:true,sourceVideoUrl:'',m3u8Url:'',player:{passwordRequired:true}};
  const f=fixture(detail);
  const result=await session.requestRemoteVideoDetail('video-1',{apiDomain:'https://api.test'});
  assert.equal(result.passwordRequired,true);assert.equal(result.player.passwordRequired,true);assert.equal(result.sourceVideoUrl,'');
  assert.equal(f.urls[0],'https://api.test/vod/video/video-1.json');
});
test('published password-free details remain playable without a management session',async()=>{
  const detail={passwordRequired:false,sourceVideoUrl:'https://media.test/public.mp4',player:{}};fixture(detail);
  assert.deepEqual(await session.requestRemoteVideoDetail('video-1',{apiDomain:'https://api.test'}),detail);
});
test('successful server password verification supplies the media for initialization',async()=>{
  fixture({passwordRequired:true,player:{}});
  const result=await session.verifyRemoteVideoPassword({apiDomain:'https://api.test',videoId:'video-1',password:'correct'});
  assert.equal(result.passwordRequired,false);assert.equal(result.sourceVideoUrl,'https://media.test/verified.mp4');
});
test('an expired server response clears local verification and remains an error',async()=>{
  const f=fixture({});globalThis.__sessionRequest.get=async()=>({statusCode:403,message:'Prueba finalizada'});
  await assert.rejects(session.requestRemoteVideoDetail('video-1',{apiDomain:'https://api.test'}),error=>error.statusCode===403);
  assert.equal(f.stored.has('password_success_video-1'),false);
});
