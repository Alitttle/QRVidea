import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

test('polyv.config.mjs resolves private publicPath to /', () => {
  const src = fs.readFileSync(path.join(root, 'polyv.config.mjs'), 'utf8');
  assert.match(src, /env === 'private'/);
  assert.match(src, /return '\/'/);
  assert.match(
    src,
    /deployMode === 'private' \|\| assetsEnv === 'private'/
  );
  assert.match(src, /useLocal:\s*isDev \|\| isPrivateDeploy/);
  assert.match(src, /export function resolveAdminPublicBase/);
});

test('env/.env.private points API/WEB to local compose ports', () => {
  const content = fs.readFileSync(
    path.join(root, 'env/.env.private'),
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
