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
