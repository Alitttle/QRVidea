/**
 * 轮播 +：新增 slide 后打开素材库选图。
 * Run: node --test --test-timeout=15000 tests/carousel-plus-opens-assets.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const carouselPath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/plugins/carousel.ts'
);
const materialPath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/plugins/material-select-handler.ts'
);

const carouselSource = fs.readFileSync(carouselPath, 'utf8');
const materialSource = fs.readFileSync(materialPath, 'utf8');

test(
  'addSlide opens image assets picker for new slide',
  { timeout: 15000 },
  () => {
    assert.match(carouselSource, /openImagePickerForSlide/);
    assert.match(carouselSource, /open-material-dialog/);
    assert.match(carouselSource, /component:\s*imgComp/);
  }
);

test(
  'material select locks carousel slide cover styles',
  { timeout: 15000 },
  () => {
    assert.match(materialSource, /componentIsCarouselSlideImage/);
    assert.match(materialSource, /object-fit': 'cover'/);
    assert.match(materialSource, /isCarouselSlideImage/);
  }
);

test(
  'material select reveals carousel slide after image pick',
  {
    timeout: 15000
  },
  () => {
    assert.match(carouselSource, /scheduleRevealCarouselSlideContainingImage/);
    assert.match(
      materialSource,
      /scheduleRevealCarouselSlideContainingImage\(selectedComponent\)/
    );
  }
);
