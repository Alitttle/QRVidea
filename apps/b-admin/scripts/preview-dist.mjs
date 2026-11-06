import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve('dist');
const port = Number(process.env.VOD_PREVIEW_PORT || 8090);
const bindHost = process.env.VOD_PREVIEW_BIND_HOST || '0.0.0.0';
const publicHost =
  process.env.VOD_PREVIEW_PUBLIC_HOST ||
  Object.values(os.networkInterfaces())
    .flat()
    .find(
      (item) =>
        item &&
        item.family === 'IPv4' &&
        !item.internal &&
        !item.address.startsWith('169.254.')
    )?.address ||
  '127.0.0.1';
const apiHost =
  process.env.VOD_PREVIEW_API_HOST || `http://${publicHost}:30015`;
const runtimeConfig = {
  apiHost,
  playerScriptUrl: `http://${publicHost}:30088/vod-player.min.js`,
  watchDomain: `http://${publicHost}:30112`,
  adminDomain: `http://${publicHost}:${port}`,
  vodHlsDomain: `http://${publicHost}:30090`,
  rustfsPublicEndpoint: `http://${publicHost}:30900`,
  authCookieDomain: process.env.VOD_AUTH_COOKIE_DOMAIN || '',
  authCookieSameSite: process.env.VOD_AUTH_COOKIE_SAME_SITE || 'Lax',
  officialSiteUrl: process.env.VOD_OFFICIAL_SITE_URL || ''
};
const runtimeScript = `<script>window.__VOD_PRIVATE__=${JSON.stringify(
  runtimeConfig
)};</script>`;
const mimeTypes = {
  '.css': 'text/css;charset=utf-8',
  '.html': 'text/html;charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript;charset=utf-8',
  '.json': 'application/json;charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

http
  .createServer((request, response) => {
    const pathname = decodeURIComponent(
      new URL(request.url || '/', `http://127.0.0.1:${port}`).pathname
    );
    let file = path.join(root, pathname);
    if (pathname.endsWith('/')) {
      file = path.join(file, 'index.html');
    }
    try {
      if (!fs.statSync(file).isFile()) {
        file = path.join(root, 'index.html');
      }
    } catch {
      file = path.join(root, 'index.html');
    }

    let body = fs.readFileSync(file);
    if (file.endsWith('index.html')) {
      body = Buffer.from(
        body.toString().replace('<head>', `<head>${runtimeScript}`)
      );
    }
    response.writeHead(200, {
      'Content-Type':
        mimeTypes[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': file.endsWith('index.html')
        ? 'no-store, no-cache, must-revalidate'
        : 'no-cache, must-revalidate'
    });
    response.end(body);
  })
  .listen(port, bindHost, () => {
    console.log(`Preview: http://127.0.0.1:${port}`);
    if (publicHost !== '127.0.0.1') {
      console.log(`Network: http://${publicHost}:${port}`);
      console.log(`Watch: http://${publicHost}:30112`);
    }
    console.log(`API: ${apiHost}`);
  });
