import fs from 'node:fs';
const CDP = 'http://127.0.0.1:9227';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const D = '"';
const list = await (await fetch(CDP + '/json/list')).json();
const page = list.find((t) => t.type === 'page' && /8090/.test(t.url)) || list[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params) => new Promise((res) => { const n = ++seq; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) return { error: String(r.result.exceptionDetails.text).slice(0, 200) };
  return r.result && r.result.result ? r.result.result.value : null;
};
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__errs=[];window.addEventListener(' + String.fromCharCode(39) + 'error' + String.fromCharCode(39) + ',function(e){window.__errs.push(String(e.message).slice(0,200));});window.addEventListener(' + String.fromCharCode(39) + 'unhandledrejection' + String.fromCharCode(39) + ',function(e){window.__errs.push(' + String.fromCharCode(39) + 'rej: ' + String.fromCharCode(39) + '+String((e.reason&&e.reason.stack)||e.reason).slice(0,300));});' });
await send('Page.navigate', { url: 'http://127.0.0.1:8090/?v=big2#/' });
await wait(30000);
await ev('(function(){var tabs=Array.prototype.slice.call(document.querySelectorAll(' + D + '.gen-tab' + D + '));var t=tabs.filter(function(x){return /图像|Image/.test(x.textContent)})[0];if(t)t.click();return 1;})()');
await wait(800);
const pick = '(async function(){var c=document.createElement(' + D + 'canvas' + D + ');c.width=1600;c.height=1600;var x=c.getContext(' + D + '2d' + D + ');var d=x.createImageData(c.width,c.height);for(var i=0;i<d.data.length;i+=4){d.data[i]=(i/4)%251;d.data[i+1]=(i/7)%247;d.data[i+2]=(i/11)%241;d.data[i+3]=255;}x.putImageData(d,0,0);var blob=await new Promise(function(r){c.toBlob(r,' + D + 'image/png' + D + ')});var file=new File([blob],' + D + 'big.png' + D + ',{type:' + D + 'image/png' + D + '});var input=document.querySelector(' + D + '.gen-file-input' + D + ');var dt=new DataTransfer();dt.items.add(file);input.files=dt.files;input.dispatchEvent(new Event(' + D + 'change' + D + ',{bubbles:true}));return JSON.stringify({bytes:blob.size});})()';
console.log('PICK ' + JSON.stringify(await ev(pick)));
await wait(9000);
console.log('ERRS ' + JSON.stringify(await ev('JSON.stringify(window.__errs||[])')));
console.log('RESULT ' + JSON.stringify(await ev('(function(){var res=document.querySelector(' + D + '.gen-result' + D + ');var code=res?res.querySelector(' + D + 'code' + D + '):null;var img=document.querySelector(' + D + '.gen-preview img' + D + ');return JSON.stringify({hasResult:!!res,payload:code?code.textContent.slice(0,60):null,previewImg:!!img});})()')));
ws.close();
