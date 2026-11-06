/**
 * Video Widget preset runtime helpers.
 * Run: node --experimental-strip-types --test --test-timeout=15000 tests/video-widgets-runtime.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVideoWidgetRuntimeScript,
  buildVideoWidgetPresetHtml,
  parseVideoWidgetKind,
  getClipBounds,
  resolveClipInsertAt,
  CLIP_HTML,
  VIDEO_WIDGET_EDITOR_CSS,
  VIDEO_WIDGET_CSS,
  VW_STORIES_MIN,
  VW_STORIES_MAX,
  VW_CAROUSEL_MIN,
  VW_CAROUSEL_MAX,
  VW_GRID_MIN,
  VW_GRID_MAX,
  VW_FLOAT_COUNT
} from '../src/pages/custom-page/plugins/video-widgets.ts';

test(
  'parseVideoWidgetKind accepts known kinds only',
  { timeout: 15000 },
  () => {
    assert.equal(parseVideoWidgetKind('stories'), 'stories');
    assert.equal(parseVideoWidgetKind('carousel'), 'carousel');
    assert.equal(parseVideoWidgetKind('grid'), 'grid');
    assert.equal(parseVideoWidgetKind('float'), 'float');
    assert.equal(parseVideoWidgetKind('other'), null);
    assert.equal(parseVideoWidgetKind(null), null);
  }
);

test('clip bounds match product decision', { timeout: 15000 }, () => {
  assert.deepEqual(getClipBounds('stories'), {
    min: VW_STORIES_MIN,
    max: VW_STORIES_MAX
  });
  assert.deepEqual(getClipBounds('carousel'), {
    min: VW_CAROUSEL_MIN,
    max: VW_CAROUSEL_MAX
  });
  assert.deepEqual(getClipBounds('grid'), {
    min: VW_GRID_MIN,
    max: VW_GRID_MAX
  });
  assert.deepEqual(getClipBounds('float'), {
    min: VW_FLOAT_COUNT,
    max: VW_FLOAT_COUNT
  });
});

test('CLIP_HTML is a cover clip slot', { timeout: 15000 }, () => {
  assert.match(CLIP_HTML, /cp-vw__clip/);
  assert.match(CLIP_HTML, /nav-list/);
  assert.match(CLIP_HTML, /not-link/);
  assert.match(CLIP_HTML, /cp-vw__cover/);
  assert.match(CLIP_HTML, /cp-vw__placeholder/);
  assert.match(CLIP_HTML, /双击配置视频/);
  assert.match(CLIP_HTML, /REPLAY/);
  assert.match(CLIP_HTML, /data-vid=""/);
  assert.match(CLIP_HTML, /data-cp-vw-empty="1"/);
  assert.match(CLIP_HTML, /data:image\/gif;base64/);
  assert.doesNotMatch(CLIP_HTML, /xiaoai\.png/);
});

test(
  'buildVideoWidgetPresetHtml emits marker and default clip counts',
  { timeout: 15000 },
  () => {
    const stories = buildVideoWidgetPresetHtml('stories');
    assert.match(stories, /data-cp-video-widget="stories"/);
    assert.equal((stories.match(/cp-vw__clip/g) || []).length, 4);

    const carousel = buildVideoWidgetPresetHtml('carousel');
    assert.match(carousel, /data-cp-video-widget="carousel"/);
    assert.equal((carousel.match(/cp-vw__clip/g) || []).length, 3);

    const grid = buildVideoWidgetPresetHtml('grid');
    assert.match(grid, /data-cp-video-widget="grid"/);
    assert.equal((grid.match(/cp-vw__clip/g) || []).length, 6);

    const float = buildVideoWidgetPresetHtml('float');
    assert.match(float, /data-cp-video-widget="float"/);
    assert.equal((float.match(/cp-vw__clip/g) || []).length, 1);
  }
);

test(
  'resolveClipInsertAt inserts after current clip',
  { timeout: 15000 },
  () => {
    assert.equal(resolveClipInsertAt(3, 0), 1);
    assert.equal(resolveClipInsertAt(3, 1), 2);
    assert.equal(resolveClipInsertAt(3, 2), 3);
    assert.equal(resolveClipInsertAt(3, -1), 3);
    assert.equal(resolveClipInsertAt(0, 0), 0);
  }
);

test(
  'stories/carousel tracks hide scrollbar but stay scrollable',
  { timeout: 15000 },
  () => {
    assert.match(VIDEO_WIDGET_CSS, /scrollbar-width:\s*none/);
    assert.match(VIDEO_WIDGET_CSS, /::-webkit-scrollbar/);
    assert.match(VIDEO_WIDGET_CSS, /\.cp-vw--carousel \.cp-vw__track/);
  }
);

test(
  'stories/carousel expose horizontal scroll affordance',
  { timeout: 15000 },
  () => {
    assert.match(VIDEO_WIDGET_CSS, /cp-vw--scrollable/);
    assert.match(VIDEO_WIDGET_CSS, /cp-vw__scroll-btn/);
    assert.match(VIDEO_WIDGET_CSS, /cp-vw__scroll-btn--prev/);
    assert.match(VIDEO_WIDGET_CSS, /cp-vw__scroll-btn--next/);
    assert.doesNotMatch(VIDEO_WIDGET_CSS, /cp-vw--can-scroll-left/);
    assert.doesNotMatch(VIDEO_WIDGET_CSS, /cp-vw--scrollable::before/);
    const script = buildVideoWidgetRuntimeScript();
    assert.match(script, /ensureScrollAffordance/);
    assert.match(script, /cp-vw--hint-nudge/);
    assert.match(script, /scrollBy/);
  }
);

test(
  'empty clips use REPLAY placeholder like other video presets',
  { timeout: 15000 },
  () => {
    assert.match(VIDEO_WIDGET_CSS, /cp-vw__placeholder/);
    assert.match(
      VIDEO_WIDGET_CSS,
      /color-mix\(in srgb, var\(--cp-theme-primary[^)]*\) 82%, black\)/
    );
    assert.match(VIDEO_WIDGET_CSS, /var\(--cp-theme-text-strong/);
    assert.match(
      VIDEO_WIDGET_CSS,
      /\.cp-vw__clip\[data-cover\]:not\(\[data-cover=''\]\) > \.cp-vw__placeholder/
    );
  }
);

test(
  'carousel and grid clips show a centered play affordance',
  { timeout: 15000 },
  () => {
    assert.match(VIDEO_WIDGET_CSS, /\.cp-vw--carousel \.cp-vw__clip::after/);
    assert.match(VIDEO_WIDGET_CSS, /\.cp-vw--grid \.cp-vw__clip::after/);
    assert.match(VIDEO_WIDGET_CSS, /M8 5v14l11-7z/);
    assert.match(VIDEO_WIDGET_CSS, /:has\(\.cp-vw__player-host\)::after/);
  }
);

test(
  'floating video is fixed to bottom-left on canvas and publish',
  { timeout: 15000 },
  () => {
    assert.match(VIDEO_WIDGET_CSS, /position:\s*fixed\s*!important/);
    assert.match(VIDEO_WIDGET_CSS, /left:\s*16px\s*!important/);
    assert.match(VIDEO_WIDGET_CSS, /top:\s*auto\s*!important/);
    assert.match(
      VIDEO_WIDGET_CSS,
      /bottom:\s*calc\(16px \+ env\(safe-area-inset-bottom[^)]*\)\)\s*!important/
    );
    assert.match(VIDEO_WIDGET_CSS, /cp-vw--float-above-nav/);
    const floatHtml = buildVideoWidgetPresetHtml('float');
    assert.doesNotMatch(floatHtml, /position:\s*relative/);
  }
);

test(
  'stories toolbar is editor-only on the widget root',
  { timeout: 15000 },
  () => {
    assert.match(VIDEO_WIDGET_EDITOR_CSS, /cp-vw--toolbar-visible/);
    assert.match(VIDEO_WIDGET_EDITOR_CSS, /\.cp-vw--stories/);
    assert.match(VIDEO_WIDGET_EDITOR_CSS, /cp-vw-toolbar/);
    assert.match(
      VIDEO_WIDGET_EDITOR_CSS,
      /\.cp-vw--stories \.cp-vw__clip > \.cp-route-actions/
    );
    assert.match(VIDEO_WIDGET_CSS, /\.cp-vw-toolbar[\s\S]*display:\s*none/);
  }
);

test(
  'buildVideoWidgetRuntimeScript includes List Preview and Feed',
  { timeout: 15000 },
  () => {
    const script = buildVideoWidgetRuntimeScript();
    assert.match(script, /data-cp-video-widget/);
    assert.match(script, /cp-vw__clip/);
    assert.match(script, /polyvVideoPlayer/);
    assert.match(script, /df:\s*1/);
    assert.match(script, /cp-vw-feed/);
    assert.match(script, /stories/);
    assert.match(script, /carousel/);
    assert.match(script, /grid/);
    assert.match(script, /float/);
    assert.match(script, /mouseenter/);
    assert.match(script, /touchend/);
    assert.match(script, /ignoreOpenUntil/);
    assert.match(script, /pointerdown/);
    assert.match(script, /bindFeedClose/);
  }
);

test('feed close button stacks above player layers', { timeout: 15000 }, () => {
  assert.match(VIDEO_WIDGET_CSS, /\.cp-vw-feed__close[\s\S]*z-index:\s*10050/);
});
