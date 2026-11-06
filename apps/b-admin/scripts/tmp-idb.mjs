const CDP = 'http://127.0.0.1:9227';
const list = await (await fetch(CDP + "/json/list")).json();
const pages = list.filter((t) => t.type === "page" && /8090/.test(t.url));
console.log("pages: " + pages.map((p) => p.url.slice(0, 60)).join(" | "));
for (const p of pages) {
  const ws = new WebSocket(p.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params) => new Promise((res) => { const n = ++seq; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
  await send("Runtime.enable", {});
  const r = await send("Runtime.evaluate", { expression: "(async function(){var out={};try{out.dbs=(await indexedDB.databases()).map(function(d){return d.name+\"@\"+d.version;});}catch(e){out.dbErr=String(e.message);}var rec=await new Promise(function(res){var rq=indexedDB.open(\"qrveo-local-share\",1);rq.onsuccess=function(){var db=rq.result;out.stores=Array.prototype.slice.call(db.objectStoreNames);var tx=db.transaction(\"payloads\",\"readonly\");var all=tx.objectStore(\"payloads\").getAllKeys();all.onsuccess=function(){out.keys=all.result;res(1);};all.onerror=function(){out.keyErr=String(all.error);res(1);};};rq.onerror=function(){out.openErr=String(rq.error);res(1);};rq.onblocked=function(){out.blocked=true;};setTimeout(function(){res(0);},4000);});out.settled=rec;return JSON.stringify(out);})()", returnByValue: true, awaitPromise: true });
  console.log("TAB " + p.url.slice(20, 60) + " => " + JSON.stringify(r.result && r.result.result && r.result.result.value));
  ws.close();
}
