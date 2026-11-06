/**
 * Carousel preset runtime helpers.
 * Run: node --experimental-strip-types --test --test-timeout=15000 tests/carousel-runtime.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCarouselRuntimeScript,
  parseCarouselInterval,
  CAROUSEL_DEFAULT_INTERVAL_MS,
  CAROUSEL_MIN_SLIDES,
  CAROUSEL_MAX_SLIDES,
  SLIDE_HTML
} from '../src/pages/custom-page/plugins/carousel.ts';

test(
  'parseCarouselInterval falls back for invalid values',
  { timeout: 15000 },
  () => {
    assert.equal(parseCarouselInterval(null), CAROUSEL_DEFAULT_INTERVAL_MS);
    assert.equal(parseCarouselInterval(''), CAROUSEL_DEFAULT_INTERVAL_MS);
    assert.equal(parseCarouselInterval('abc'), CAROUSEL_DEFAULT_INTERVAL_MS);
    assert.equal(parseCarouselInterval('500'), CAROUSEL_DEFAULT_INTERVAL_MS);
    assert.equal(parseCarouselInterval('3000'), 3000);
    assert.equal(parseCarouselInterval('4500'), 4500);
  }
);

test('slide count bounds match product decision', { timeout: 15000 }, () => {
  assert.equal(CAROUSEL_MIN_SLIDES, 2);
  assert.equal(CAROUSEL_MAX_SLIDES, 10);
});

test('SLIDE_HTML is a nav-list cover slide', { timeout: 15000 }, () => {
  assert.match(SLIDE_HTML, /cp-carousel__slide/);
  assert.match(SLIDE_HTML, /nav-list/);
  assert.match(SLIDE_HTML, /object-fit:\s*cover/);
  assert.match(SLIDE_HTML, /<img\b/);
});

test(
  'buildCarouselRuntimeScript includes key behaviors',
  { timeout: 15000 },
  () => {
    const script = buildCarouselRuntimeScript();
    assert.match(script, /data-cp-carousel/);
    assert.match(script, /cp-carousel__track/);
    assert.match(script, /cp-carousel__dot/);
    assert.match(script, /setInterval/);
    assert.match(script, /touchstart/);
    assert.match(script, /suppressClick/);
    assert.match(script, /cp-carousel-toolbar/);
    assert.ok(script.includes(String(CAROUSEL_DEFAULT_INTERVAL_MS)));
  }
);
