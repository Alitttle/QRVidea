import fs from 'node:fs';
const CDP = 'http://127.0.0.1:9227';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function connect(url) {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    let seq = 0;
    const pending = new Map();
    ws.onopen = () => resolve({
      ws,
      send(method, params) {
        return new Promise((res) => {
          const n = ++seq;
          pending.set(n, res);
          ws.send(JSON.stringify({ id: n, method, params }));
        });
      }
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    };
  });
}
const ev = async (c, expression) => {
  const r = await c.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) return { error: String(r.result.exceptionDetails.text).slice(0, 160) };
  return r.result && r.result.result ? r.result.result.value : null;
};
const makeBigPng = '(async function(){var c=document.createElement("canvas");c.width=2000;c.height=2000;var x=c.getContext("2d");var d=x.createImageData(c.width,c.height);for(var i=0;i<d.data.length;i+=4){d.data[i]=(i/4)%251;d.data[i+1]=(i/7)%247;d.data[i+2]=(i/11)%241;d.data[i+3]=255;}x.putImageData(d,0,0);var blob=await new Promise(function(r){c.toBlob(r,"image/png")});return JSON.stringify({bytes:blob.size});})()'
const pickFile = '(async function(){var c=document.createElement("canvas");c.width=2000;c.height=2000;var x=c.getContext("2d");var d=x.createImageData(c.width,c.height);for(var i=0;i<d.data.length;i+=4){d.data[i]=(i/4)%251;d.data[i+1]=(i/7)%247;d.data[i+2]=(i/11)%241;d.data[i+3]=255;}x.putImageData(d,0,0);var blob=await new Promise(function(r){c.toBlob(r,"image/png")});var file=new File([blob],"big.png",{type:"image/png"});var input=document.querySelector(".gen-file-input");var dt=new DataTransfer();dt.items.add(file);input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));return JSON.stringify({bytes:blob.size});})()'
const readResult = '(function(){var code=document.querySelector(".gen-result__payload code");var note=document.querySelector(".gen-result__note");var chips=Array.prototype.slice.call(document.querySelectorAll(".gen-result__actions .gen-chip")).map(function(b){return b.textContent.trim()});return JSON.stringify({payload:code?code.textContent:null,note:note?note.textContent.slice(0,30):null,chips:chips});})()'
const tabToImage = '(function(){var tabs=Array.prototype.slice.call(document.querySelectorAll(".gen-tab"));var t=tabs.filter(function(x){return /图像|Image/.test(x.textContent)})[0];if(!t)return "no tab";t.click();return "ok";})()'

const list = await (await fetch(CDP + '/json/list')).json();
const existing = list.find((t) => t.type === 'page' && /8090/.test(t.url));
const target = existing || await (await fetch(CDP + '/json/new?url=about:blank', { method: 'PUT' })).json();
const main = await connect(target.webSocketDebuggerUrl);
await main.send('Page.enable');
await main.send('Runtime.enable');
await main.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
await main.send('Page.navigate', { url: 'http://127.0.0.1:8090/?v=big1#/' });
await wait(30000);
console.log('TAB ' + JSON.stringify(await ev(main, tabToImage)));
console.log('PICK ' + JSON.stringify(await ev(main, pickFile)));
await wait(6000);
console.log('RESULT ' + JSON.stringify(await ev(main, readResult)));
const payload = await ev(main, '(function(){var c=document.querySelector(".gen-result__payload code");return c?c.textContent:"";})()');
console.log('PAYLOAD ' + JSON.stringify(payload));
if (payload && /^http/.test(payload)) {
  const t2 = await (await fetch(CDP + '/json/new?url=' + encodeURIComponent(payload), { method: 'PUT' })).json();
  await wait(6000);
  const second = await connect(t2.webSocketDebuggerUrl);
  const check = await ev(second, '(function(){var img=document.querySelector(".share-view__card img");var empty=document.querySelector(".share-view__card--empty");return JSON.stringify({hasImg:!!img,natural:img?img.naturalWidth:0,expired:!!empty});})()');
  console.log('NEW_TAB ' + JSON.stringify(check));
}
main.ws.close();

