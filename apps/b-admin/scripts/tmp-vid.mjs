const CDP = 'http://127.0.0.1:9227';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function newTab(url) {
  const u = CDP + '/json/new?url=' + encodeURIComponent(url);
  return (await fetch(u, { method: 'PUT' })).json();
}
function attach(target) {
  return new Promise((resolve) => {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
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
async function evaluate(client, expression) {
  const r = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) return { error: String(r.result.exceptionDetails.text).slice(0, 160) };
  return r.result && r.result.result ? r.result.result.value : null;
}
const list = await (await fetch(CDP + '/json/list')).json();
const existing = list.find((t) => t.type === 'page' && /8090/.test(t.url));
const main = await attach(existing || await newTab('about:blank'));
await main.send('Page.enable', {});
await main.send('Runtime.enable', {});
await main.send('Page.navigate', { url: 'http://127.0.0.1:8090/?v=share1#/' });
await wait(30000);
const SWITCH = `(function(){var tabs=[].slice.call(document.querySelectorAll(".gen-tab"));var t=tabs.filter(function(x){return /图像|Image/.test(x.textContent)})[0];if(!t)return "no tab";t.click();return "ok";})()`;
console.log('TAB ' + JSON.stringify(await evaluate(main, SWITCH)));
await wait(700);
const PICK = `(async function(){var c=document.createElement("canvas");c.width=1800;c.height=1800;var x=c.getContext("2d");var d=x.createImageData(c.width,c.height);for(var i=0;i<d.data.length;i+=4){d.data[i]=(i/4)%251;d.data[i+1]=(i/7)%247;d.data[i+2]=(i/11)%241;d.data[i+3]=255;}x.putImageData(d,0,0);var blob=await new Promise(function(r){c.toBlob(r,"image/png")});var file=new File([blob],"shot.png",{type:"image/png"});var input=document.querySelector(".gen-file-input");var dt=new DataTransfer();dt.items.add(file);input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));return JSON.stringify({bytes:blob.size});})()`;
console.log('PICK ' + JSON.stringify(await evaluate(main, PICK)));
await wait(9000);
const PAYLOAD = `(function(){var c=document.querySelector(".gen-result__payload code");return c?c.textContent:"";})()`;
const payload = await evaluate(main, PAYLOAD);
console.log('PAYLOAD ' + JSON.stringify(payload));
if (payload && /^http/.test(payload)) {
  const t2 = await newTab(payload);
  await wait(35000);
  const c2 = await attach(t2);
  const CHECK = `(function(){var img=document.querySelector(".share-view__card img");var empty=document.querySelector(".share-view__card--empty");var card=document.querySelector(".share-view__card");return JSON.stringify({hash:location.hash,hasCard:!!card,hasImg:!!img,natural:img?img.naturalWidth:0,expired:!!empty,cardText:card?(card.innerText||"").replace(/\s+/g," ").trim().slice(0,60):null});})()`;
  console.log('SHARE_TAB ' + JSON.stringify(await evaluate(c2, CHECK)));
  c2.ws.close();
}
main.ws.close();

