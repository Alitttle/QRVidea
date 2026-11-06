import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const sourcePath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/content-presets.generated.js'
);

const loadVideoPresets = () => {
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
  return context.module.exports.videoPresets;
};

test('video presets expose about ten curated layouts', () => {
  const videoPresets = loadVideoPresets();

  assert.ok(Array.isArray(videoPresets));
  assert.equal(videoPresets.length, 10);
});

test('each video preset contains a recognizable polyv video component', () => {
  const videoPresets = loadVideoPresets();

  for (const preset of videoPresets) {
    assert.match(preset.id, /^video-\d{2}$/);
    assert.ok(preset.previewTitle);
    assert.ok(preset.previewText);
    assert.match(preset.html, /class="polyv-video-wrapper"/);
    assert.match(preset.html, /data-gjs-type="polyv-video"/);
  }
});

test('video presets cover both landscape and portrait layouts', () => {
  const videoPresets = loadVideoPresets();
  const html = videoPresets.map((preset) => preset.html).join('\n');

  assert.match(html, /data-resolution="1920x1080"/);
  assert.match(html, /data-resolution="1080x1920"/);
});
