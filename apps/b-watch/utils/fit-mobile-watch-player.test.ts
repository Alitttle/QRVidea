import test from "node:test";
import assert from "node:assert/strict";
import {
  MOBILE_WATCH_PLAYER_SIZE_SELECTORS,
  applyContainPlayerBoxStyle,
  isDocumentFullscreen,
  isLandscapeVideo,
  resetMobileWatchPlayerSize,
} from "./fit-mobile-watch-player.ts";

test("landscape when first resolution is wider than tall", () => {
  assert.equal(
    isLandscapeVideo({ resolutions: [{ width: 1280, height: 720 }] }),
    true,
  );
  assert.equal(
    isLandscapeVideo({ resolutions: [{ width: 720, height: 1280 }] }),
    false,
  );
  assert.equal(isLandscapeVideo({ resolutions: [] }), false);
  assert.equal(isLandscapeVideo(null), false);
  assert.equal(isLandscapeVideo(undefined), false);
});

test("applyContainPlayerBoxStyle clears leftover pixel sizes", () => {
  const style = {
    width: "1280px",
    height: "720px",
    maxWidth: "844px",
    maxHeight: "390px",
  };
  applyContainPlayerBoxStyle({ style });
  assert.equal(style.width, "100%");
  assert.equal(style.height, "100%");
  assert.equal(style.maxWidth, "100%");
  assert.equal(style.maxHeight, "100%");
});

test("resetMobileWatchPlayerSize skips while fullscreen", () => {
  const style = {
    width: "844px",
    height: "390px",
    maxWidth: "",
    maxHeight: "",
  };
  const node = { style, matches: () => false };
  const root = {
    querySelectorAll: () => [node],
  } as unknown as ParentNode;

  resetMobileWatchPlayerSize(root, { isFullscreen: true });
  assert.equal(style.width, "844px");

  resetMobileWatchPlayerSize(root, { isFullscreen: false });
  assert.equal(style.width, "100%");
  assert.equal(style.height, "100%");
});

test("isDocumentFullscreen covers standard and webkit prefixes", () => {
  assert.equal(
    isDocumentFullscreen({ fullscreenElement: null, webkitFullscreenElement: null }),
    false,
  );
  assert.equal(
    isDocumentFullscreen({
      fullscreenElement: {} as Element,
      webkitFullscreenElement: null,
    }),
    true,
  );
});

test("size selectors cover player wrap video and poster", () => {
  assert.deepEqual(MOBILE_WATCH_PLAYER_SIZE_SELECTORS, [
    ".kplayer",
    ".kplayer-video-wrap",
    "video",
    ".kplayer-poster",
  ]);
});
