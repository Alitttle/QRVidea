import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

for (const relative of ['public/trial-integration.js', 'dist/trial-integration.js']) {
  test(`A-site entry uses the shared session in ${relative}`, () => {
    const source = fs.readFileSync(path.join(root, relative), 'utf8');
    assert.match(
      source,
      /if \(hasHashFlag\('from'\) && sharedToken\) \{[\s\S]*?window\.localStorage\.setItem\(TOKEN_KEY, sharedToken\);[\s\S]*?window\.location\.reload\(\)/
    );
    assert.match(source, /qrveo-auth-route-loading/);
    assert.match(source, /bindAuthRouteTransition\(\)/);
    assert.match(source, /AUTH_COPY/);
    assert.match(source, /Derechos de autor ©/);
    assert.match(source, /existing\.querySelector\('p'\)/);
    assert.match(source, /finishEntryBootstrap\(\)/);
    assert.match(source, /qrveo-entry-booting/);
  });
}

test('A-site entry hides the B header until navigation migration completes', () => {
  const source = fs.readFileSync(
    path.join(root, 'public/qrveo-entry-bootstrap.js'),
    'utf8'
  );
  assert.match(source, /from=site-a/);
  assert.match(source, /qrveo-entry-booting/);
  assert.match(source, /\.app-container > \.app-header/);
});
