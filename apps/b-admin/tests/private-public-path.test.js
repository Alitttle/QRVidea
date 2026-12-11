import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

test('private build entry loads the theme, layout and scripts below /app/', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'qrvidea-entry-'));
  const dist = path.join(fixture, 'dist');
  const entry = path.join(dist, 'index.html');
  t.after(() => {
    if (fs.existsSync(entry)) fs.unlinkSync(entry);
    if (fs.existsSync(dist)) fs.rmdirSync(dist);
    fs.rmdirSync(fixture);
  });
  fs.mkdirSync(dist);
  const main = '/app/assets/js/index.built.js';
  const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  fs.writeFileSync(
    entry,
    template.replace('</head>', `<script src="${main}"></script></head>`)
  );
  const normalize = () =>
    execFileSync(
      process.execPath,
      [path.join(root, 'scripts/apply-private-base.mjs')],
      {
        cwd: fixture,
        env: { ...process.env, VITE_ADMIN_BASE_PATH: '/app/' }
      }
    );
  normalize();
  const html = fs.readFileSync(entry, 'utf8');
  for (const file of [
    'qrveo-entry-bootstrap.js',
    'qrveo-home-layout.css',
    'qrveo-solution-heroes.css',
    'qrveo-a-theme.css',
    'trial-integration.js',
    'images/qrvidea.svg'
  ]) {
    assert.ok(html.includes(`"/app/${file}`), `${file} must load below /app/`);
    assert.ok(
      !html.includes(`"/${file}`),
      `${file} must not load from the website root`
    );
  }
  assert.ok(html.includes(`src="${main}"`));
  assert.ok(
    html.includes('src="https://player.polyv.net/script/polyvplayer.min.js"')
  );
  normalize();
  assert.equal(fs.readFileSync(entry, 'utf8'), html);
});

test('private environment template points API/WEB to local compose ports', () => {
  const content = fs.readFileSync(
    path.join(root, 'env/.env.private.example'),
    'utf8'
  );
  assert.match(content, /API_HOST\s*=\s*http:\/\/127\.0\.0\.1:30015/);
  assert.match(content, /WEB_DOMAIN\s*=\s*http:\/\/127\.0\.0\.1:30081/);
  assert.match(
    content,
    /VITE_PLAYER_SCRIPT_URL\s*=\s*http:\/\/127\.0\.0\.1:30088\/vod-player\.min\.js/
  );
  assert.match(content, /ASSETS_ENV\s*=\s*private/);
});

test('package.json has build:private for Docker private image', () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8')
  );
  assert.match(pkg.scripts['build:private'], /ASSETS_ENV=private/);
  assert.match(pkg.scripts['build:private'], /polyv build -m private/);
});

test('Dockerfile runs build:private not build:prod', () => {
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /pnpm run build:private/);
  assert.match(dockerfile, /rm -f env\/\.env\.local/);
  assert.doesNotMatch(
    dockerfile,
    /pnpm run build:prod/,
    'private image must not use cloud CDN build:prod'
  );
});

test('.dockerignore excludes env/.env.local so it cannot override private', () => {
  const ignore = fs.readFileSync(path.join(root, '.dockerignore'), 'utf8');
  assert.match(ignore, /env\/\.env\.local/);
  assert.doesNotMatch(
    ignore,
    /^\.env\.\*$/m,
    'broad .env.* would drop env/.env.private from Docker context'
  );
});
