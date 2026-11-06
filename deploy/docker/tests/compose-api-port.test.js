import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('compose api sets PORT=3000 to match host mapping 30015:3000', () => {
  const yml = fs.readFileSync(
    path.join(root, 'docker-compose/docker-compose.yml'),
    'utf8'
  );
  assert.match(yml, /PORT:\s*"3000"/);
  assert.match(yml, /"30015:3000"/);
});

test('init-db grants app user on polyv and polyv_analytics', () => {
  const sh = fs.readFileSync(path.join(root, 'scripts/init-db.sh'), 'utf8');
  assert.match(sh, /GRANT ALL PRIVILEGES ON polyv\.\*/);
  assert.match(sh, /GRANT ALL PRIVILEGES ON polyv_analytics\.\*/);
});

test('mysql init grants app user on all three databases', () => {
  const grant = fs.readFileSync(
    path.join(root, 'docker-compose/init-mysql/02-grant-app-user.sh'),
    'utf8'
  );
  assert.match(grant, /GRANT ALL PRIVILEGES ON polyv\.\*/);
  assert.match(grant, /GRANT ALL PRIVILEGES ON cuplayer\.\*/);
  assert.match(grant, /GRANT ALL PRIVILEGES ON polyv_analytics\.\*/);
});
