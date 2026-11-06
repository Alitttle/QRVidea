import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const sourcePath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/tools/build-full-html.ts'
);

test('buildFullHtml source places footer after runtime scripts and before </body>', () => {
  const source = fs.readFileSync(sourcePath, 'utf8');
  const footerToken = 'buildSharePageFooterHtml(resolvedFooter)';
  const routeRuntimeToken = 'buildPresetRouteRuntimeScript()';
  const bodyCloseToken = "'</body>'";

  const footerIndex = source.indexOf(footerToken);
  const routeRuntimeIndex = source.indexOf(routeRuntimeToken);
  const bodyCloseIndex = source.indexOf(bodyCloseToken);

  assert.ok(footerIndex > -1);
  assert.ok(routeRuntimeIndex > -1);
  assert.ok(bodyCloseIndex > -1);
  assert.ok(footerIndex > routeRuntimeIndex);
  assert.ok(footerIndex < bodyCloseIndex);
});
