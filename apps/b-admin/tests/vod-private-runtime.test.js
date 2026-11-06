/**
 * 私有化运行时 URL：window.__VOD_PRIVATE__ 优先于构建期 env
 */
import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

describe('vod-private-runtime source contracts', () => {
  it('request uses resolveApiHost', () => {
    const src = readFileSync(
      path.join(rootDir, 'src/request/index.ts'),
      'utf8'
    );
    assert.match(src, /resolveApiHost/);
    assert.doesNotMatch(
      src,
      /new BaseRestfulAPI\(import\.meta\.env\.API_HOST\)/
    );
  });

  it('build env reads import.meta.env.API_HOST statically', () => {
    const src = readFileSync(
      path.join(rootDir, 'src/utils/vod-private-runtime.ts'),
      'utf8'
    );
    // web-cli DefinePlugin 只替换 import.meta.env.XXX 静态属性；
    // 动态 env[key] 会被替换成空对象，导致本地 API_HOST 丢失。
    assert.match(src, /API_HOST:\s*import\.meta\.env\.API_HOST/);
    assert.doesNotMatch(src, /const\s+env\s*=\s*\(/);
  });

  it('common.ts uses runtime helpers for player/watch/api', () => {
    const src = readFileSync(path.join(rootDir, 'src/tools/common.ts'), 'utf8');
    assert.match(src, /resolvePlayerScriptUrl/);
    assert.match(src, /resolveWatchDomain/);
    assert.match(src, /resolveApiHost/);
  });

  it('Dockerfile uses player script placeholder', () => {
    const df = readFileSync(path.join(rootDir, 'Dockerfile'), 'utf8');
    assert.match(df, /__VOD_PLAYER_SCRIPT_URL__/);
    assert.match(df, /40-vod-private-runtime\.sh/);
    assert.doesNotMatch(
      df,
      /sed -i 's#https:\/\/player\.polyv\.net.*127\.0\.0\.1:30088/
    );
  });

  it('entrypoint script injects window.__VOD_PRIVATE__', () => {
    const sh = readFileSync(
      path.join(rootDir, 'docker-entrypoint.d/40-vod-private-runtime.sh'),
      'utf8'
    );
    assert.match(sh, /window\.__VOD_PRIVATE__/);
    assert.match(sh, /VOD_API_HOST/);
    assert.match(sh, /VOD_PLAYER_SCRIPT_URL/);
    assert.match(sh, /__VOD_PLAYER_SCRIPT_URL__/);
  });
});

describe('entrypoint substitution (shell dry-run)', () => {
  it('replaces placeholder and injects runtime json', async () => {
    const { mkdtempSync, writeFileSync, readFileSync: rf, rmSync } =
      await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { spawnSync } = await import('node:child_process');

    const dir = mkdtempSync(path.join(tmpdir(), 'vod-admin-rt-'));
    const index = path.join(dir, 'index.html');
    writeFileSync(
      index,
      '<!doctype html><html><head><script src="__VOD_PLAYER_SCRIPT_URL__"></script></head><body><div id="app"></div></body></html>\n'
    );

    const script = path.join(
      rootDir,
      'docker-entrypoint.d/40-vod-private-runtime.sh'
    );
    const r = spawnSync('sh', [script], {
      env: {
        ...process.env,
        VOD_HTML_ROOT: dir,
        VOD_API_HOST: 'http://43.1.2.3',
        VOD_PLAYER_SCRIPT_URL: 'http://43.1.2.4/vod-player.min.js',
        VOD_WATCH_DOMAIN: 'http://43.1.2.5'
      },
      encoding: 'utf8'
    });
    assert.equal(r.status, 0, r.stderr || r.stdout);

    const html = rf(index, 'utf8');
    assert.match(html, /http:\/\/43\.1\.2\.4\/vod-player\.min\.js/);
    assert.doesNotMatch(html, /__VOD_PLAYER_SCRIPT_URL__/);
    assert.match(html, /window\.__VOD_PRIVATE__/);
    assert.match(html, /"apiHost":"http:\/\/43\.1\.2\.3"/);
    assert.match(html, /"playerScriptUrl":"http:\/\/43\.1\.2\.4\/vod-player\.min\.js"/);
    // 注入须紧跟 <head>，且早于 player script / </head>
    const runtimeAt = html.indexOf('window.__VOD_PRIVATE__');
    const headOpenAt = html.toLowerCase().indexOf('<head');
    const playerAt = html.indexOf('vod-player.min.js');
    const headCloseAt = html.toLowerCase().indexOf('</head>');
    assert.ok(runtimeAt > headOpenAt, 'runtime after <head>');
    assert.ok(runtimeAt < headCloseAt, 'runtime before </head>');
    assert.ok(playerAt < 0 || runtimeAt < playerAt, 'runtime before player script');

    rmSync(dir, { recursive: true, force: true });
  });

  it('injects correctly when index.html is minified on one line', async () => {
    const { mkdtempSync, writeFileSync, readFileSync: rf, rmSync } =
      await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { spawnSync } = await import('node:child_process');

    const dir = mkdtempSync(path.join(tmpdir(), 'vod-admin-rt-min-'));
    const index = path.join(dir, 'index.html');
    writeFileSync(
      index,
      '<!doctype html><html><head><script src="__VOD_PLAYER_SCRIPT_URL__"></script></head><body><div id="app"></div></body></html>'
    );
    const script = path.join(
      rootDir,
      'docker-entrypoint.d/40-vod-private-runtime.sh'
    );
    const r = spawnSync('sh', [script], {
      env: {
        ...process.env,
        VOD_HTML_ROOT: dir,
        VOD_API_HOST: 'http://api.example',
        VOD_PLAYER_SCRIPT_URL: 'http://player.example/vod-player.min.js',
        VOD_WATCH_DOMAIN: 'http://watch.example'
      },
      encoding: 'utf8'
    });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const html = rf(index, 'utf8');
    assert.match(
      html,
      /^<!doctype html><html><head><script>window\.__VOD_PRIVATE__/i
    );
    assert.ok(
      html.indexOf('window.__VOD_PRIVATE__') < html.indexOf('vod-player.min.js')
    );
    rmSync(dir, { recursive: true, force: true });
  });
});
