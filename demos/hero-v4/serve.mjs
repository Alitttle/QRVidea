import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, sep, extname} from 'node:path';
import {networkInterfaces} from 'node:os';
import {createGzip} from 'node:zlib';
import {pipeline} from 'node:stream/promises';

const root = fileURLToPath(new URL('./hero-demo', import.meta.url));
const port = Number(process.argv[2] || 4390);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg',
  '.jpeg':'image/jpeg','.pdf':'application/pdf','.mp4':'video/mp4','.webm':'video/webm',
  '.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
const server = http.createServer(async (req,res) => {
  function end(code, headers = {}) { res.writeHead(code, headers); res.end(); }
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, {Allow:'GET, HEAD'});
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/' || url.pathname === '/hero-demo') return end(302,{Location:'/hero-demo/' + url.search});
    if (url.pathname === '/favicon.ico') return end(204);
    if (!url.pathname.startsWith('/hero-demo/')) return end(404);
    const name = decodeURIComponent(url.pathname.slice('/hero-demo/'.length)) || 'index.html';
    if (!/^[\w./-]+$/.test(name) || name.split('/').some(segment => segment.startsWith('.'))) return end(404);
    const path = resolve(root, name);
    const mime = types[extname(path)];
    if (!path.startsWith(root + sep) || !mime) return end(404);
    const file = await stat(path);
    if (!file.isFile()) return end(404);
    const headers = {'Content-Type': mime, 'X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Cache-Control':'no-cache'};
    const range = req.headers.range;
    let start = 0, finish = file.size - 1;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!m || (!m[1] && !m[2])) return end(416, {'Content-Range':'bytes */' + file.size});
      if (m[1]) { start = Number(m[1]); if (m[2]) finish = Math.min(finish,Number(m[2])); }
      else start = Math.max(0,file.size-Number(m[2]));
      if (start > finish || start >= file.size) return end(416, {'Content-Range':'bytes */' + file.size});
      headers['Content-Range'] = 'bytes ' + start + '-' + finish + '/' + file.size;
    }
    const zip = !range && /\bgzip\b/.test(req.headers['accept-encoding'] || '') &&
      (mime.startsWith('text/') || mime === 'image/svg+xml') && file.size > 1200;
    if (zip) { headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; }
    else headers['Content-Length'] = finish - start + 1;
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(path,{start,end:finish});
    if (zip) await pipeline(stream,createGzip(),res);
    else await pipeline(stream,res);
  } catch (e) {
    if (!res.headersSent) end(e.code === 'ENOENT' ? 404 : 400);
    else res.destroy();
  }
});
server.on('error', e => { console.error(e.message); process.exitCode = 1; });
server.listen(port,'0.0.0.0',() => {
  console.log('QRVidea Hero Demo (Ctrl+C para detener)');
  console.log('http://127.0.0.1:' + port + '/hero-demo/');
  for (const entries of Object.values(networkInterfaces())) {
    for (const ip of entries || []) if (ip.family === 'IPv4' && !ip.internal) console.log('http://' + ip.address + ':' + port + '/hero-demo/');
  }
});
