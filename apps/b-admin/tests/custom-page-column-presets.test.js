import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const sourcePath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/content-presets.generated.js'
);

const loadColumnPresets = () => {
  const source = fs.readFileSync(sourcePath, 'utf8');
  const exportNames = [...source.matchAll(/export const (\w+)/g)].map(
    (match) => match[1]
  );
  const transformed = `${source.replace(/export const /g, 'const ')}

module.exports = { ${exportNames.join(', ')} };`;

  const context = {
    module: { exports: {} },
    exports: {}
  };

  vm.runInNewContext(transformed, context, { filename: sourcePath });
  return context.module.exports.columnPresets;
};

test('column presets include polyv-column and related hooks', () => {
  const columnPresets = loadColumnPresets();

  assert.ok(Array.isArray(columnPresets));
  assert.ok(columnPresets.length >= 1);

  const preset = columnPresets[0];
  assert.match(preset.html, /custom-page-preset-section/);
  assert.match(preset.html, /class="polyv-column-root"/);
  assert.match(preset.html, /data-gjs-type="polyv-column"/);
  assert.match(preset.html, /data-gjs-type="polyv-video"/);
  assert.match(preset.html, /class="[^"]*polyv-column-video[^"]*"/);
  assert.match(preset.html, /polyv-column-video-desc/);
  assert.match(preset.html, /polyv-column-pre/);
  assert.match(preset.html, /polyv-column-next/);
  assert.match(preset.html, /polyv-column-index/);
  assert.match(preset.html, /polyv-column-total/);
});
