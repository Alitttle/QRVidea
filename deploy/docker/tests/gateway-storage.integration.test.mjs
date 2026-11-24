import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';

const nginx = process.env.QRVEO_TEST_NGINX_BIN;
if (!nginx) throw Error('Set QRVEO_TEST_NGINX_BIN to an isolated nginx executable');
const vodSource = await readFile(new URL('../docker-compose/nginx-vod.conf', import.meta.url), 'utf8');
const send = (port, path, options = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, path, method: options.method || 'GET', headers: options.headers || {} }, async res => {
    const chunks = []; for await (const chunk of res) chunks.push(chunk);
    resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
  }); req.on('error', reject); req.end(options.body);
});

for (const filename of ['storage-locations.conf', 'storage-locations.videa.conf']) {
const source = await readFile(new URL(`../../nginx/${filename}`, import.meta.url), 'utf8');
test(`${filename}: real nginx preserves scoped storage POST, signatures, encoded paths and Range; never redirects to login`, async () => {
  const calls = [];
  const upstream = createServer(async (req, res) => {
    const parts = []; for await (const part of req) parts.push(part);
    calls.push({ path: req.url, method: req.method, headers: req.headers, body: Buffer.concat(parts) });
    if (req.method === 'POST') { res.writeHead(204); res.end(); }
    else if (req.headers.range) { res.writeHead(206, { 'Content-Range': 'bytes 2-5/10', 'Accept-Ranges': 'bytes' }); res.end('2345'); }
    else { res.writeHead(403, { 'Content-Type': 'application/xml' }); res.end('<Error><Code>AccessDenied</Code></Error>'); }
  });
  upstream.listen(0, '127.0.0.1'); await once(upstream, 'listening');
  const upstreamPort = upstream.address().port;
  const reserve = createServer(); reserve.listen(0, '127.0.0.1'); await once(reserve, 'listening');
  const port = reserve.address().port; await new Promise(resolve => reserve.close(resolve));
  const directory = await mkdtemp(join(tmpdir(), 'qrveo-nginx-gateway-'));
  let child;
  try {
    await mkdir(join(directory, 'logs'));
    await mkdir(join(directory, 'temp'));
    assert.match(source, /proxy_pass http:\/\/127\.0\.0\.1:(30900|43900);/);
    const fragment = source.replace(/proxy_pass http:\/\/127\.0\.0\.1:\d+;/, `proxy_pass http://127.0.0.1:${upstreamPort};`);
    const guard = vodSource.match(/if \(\$http_x_qrveo_media_internal[^\n]+/)?.[0];
    assert.ok(guard, 'nginx-vod must deny requests without an internal token');
    const configuredGuard = guard.replace('__MEDIA_INTERNAL_TOKEN__', 'isolated_nginx_media_internal_token_123456');
    const conf = `pid nginx.pid; error_log logs/error.log; events { worker_connections 32; } http { access_log off; server { listen 127.0.0.1:${port}; client_max_body_size 10m; ${fragment} location /controlled/ { ${configuredGuard} proxy_pass http://127.0.0.1:${upstreamPort}; } location / { return 404; } } }`;
    await writeFile(join(directory, 'nginx.conf'), conf);
    const prefix = directory.replaceAll('\\', '/') + '/';
    execFileSync(nginx, ['-p', prefix, '-c', 'nginx.conf', '-t'], { windowsHide: true });
    child = spawn(nginx, ['-p', prefix, '-c', 'nginx.conf', '-g', 'daemon off; master_process off;'], { windowsHide: true, stdio: 'ignore' });
    for (let i = 0; ; i++) { try { await send(port, '/ready'); break; } catch (error) { if (i === 40) throw error; await new Promise(resolve => setTimeout(resolve, 50)); } }
    const form = new FormData(); form.append('policy', 'scoped-test-policy'); form.append('key', 'tenant/grant/a b.mp4'); form.append('file', new Blob(['test-content']), 'a.mp4');
    const encoded = new Request('http://example.test', { method: 'POST', body: form });
    const body = Buffer.from(await encoded.arrayBuffer());
    for (const bucket of ['vod-upload', 'vod-material', 'vod-mp4']) for (const suffix of ['', '/']) {
      const response = await send(port, '/' + bucket + suffix, { method: 'POST', body, headers: { Host: 'videa.qrveo.com:443', 'Content-Type': encoded.headers.get('content-type'), 'Content-Length': body.length } });
      assert.equal(response.status, 204); const call = calls.at(-1);
      assert.equal(call.path, '/' + bucket + suffix); assert.equal(call.headers.host, 'videa.qrveo.com:443'); assert.deepEqual(call.body, body);
    }
    // The observed production server has a 10 MB default; the storage override must win.
    const largeBody = Buffer.alloc(11 * 1024 ** 2, 65);
    const largeUpload = await send(port, '/vod-upload', { method: 'POST', body: largeBody, headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': largeBody.length } });
    assert.equal(largeUpload.status, 204);
    assert.equal(calls.at(-1).body.length, largeBody.length);
    const path = '/vod-mp4/tenant/a%20b%2Fc.mp4?X-Amz-Signature=test%2Bvalue&partNumber=1';
    const ranged = await send(port, path, { headers: { Host: 'videa.qrveo.com', Range: 'bytes=2-5', Authorization: 'AWS4-HMAC-SHA256 test-placeholder' } });
    assert.equal(ranged.status, 206); assert.equal(ranged.body.toString(), '2345'); assert.equal(ranged.headers['content-range'], 'bytes 2-5/10');
    assert.equal(calls.at(-1).path, path); assert.equal(calls.at(-1).headers.authorization, 'AWS4-HMAC-SHA256 test-placeholder');
    const denied = await send(port, '/vod-upload/tenant/private.mp4'); assert.equal(denied.status, 403); assert.match(denied.body.toString(), /AccessDenied/); assert.equal(denied.headers.location, undefined);
    const count = calls.length; assert.equal((await send(port, '/vod-upload-other')).status, 404); assert.equal(calls.length, count);
    assert.equal((await send(port, '/controlled/index.m3u8')).status, 403);
    assert.equal((await send(port, '/controlled/index.m3u8', { headers: { 'X-QRVeo-Media-Internal': 'wrong' } })).status, 403);
    assert.equal(calls.length, count, 'denied HLS requests must not reach storage');
    assert.equal((await send(port, '/controlled/index.m3u8', { headers: { 'X-QRVeo-Media-Internal': 'isolated_nginx_media_internal_token_123456', Range: 'bytes=2-5' } })).status, 206);
  } finally {
    if (child && child.exitCode === null) { const exited = once(child, 'exit'); child.kill(); await exited; }
    await new Promise(resolve => upstream.close(resolve));
    assert.ok(directory.startsWith(join(tmpdir(), 'qrveo-nginx-gateway-')));
    await rm(directory, { recursive: true, force: true });
  }
});
}
