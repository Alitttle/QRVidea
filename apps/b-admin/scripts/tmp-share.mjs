const CDP = 'http://127.0.0.1:9227';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch(CDP + '/json/list')).json();
const page = list.find((t) => t.type === 'page' && /8090/.test(t.url));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params) => new Promise((res) => { const n = ++seq; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : JSON.stringify(r).slice(0, 200); };
await send('Page.enable', {});
await send('Runtime.enable', {});
const target = process.argv[2];
await send('Page.navigate', { url: target });
await wait(32000);
const CHECK = `(function(){var img=document.querySelector(".share-view__card img");var empty=document.querySelector(".share-view__card--empty");var card=document.querySelector(".share-view__card");var body=(document.body.innerText||"").replace(/\s+/g," ").trim().slice(0,80);return JSON.stringify({hash:location.hash,hasCard:!!card,hasImg:!!img,natural:img?img.naturalWidth:0,expired:!!empty,body:body});})()`;
console.log('SHARE ' + JSON.stringify(await ev(CHECK)));
ws.close();

