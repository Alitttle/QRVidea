/**
 * Direct /videos/{vid} share links must not enter related-video feed.
 * Run: node --test --test-timeout=10000 tests/standalone-video-watch.test.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  parseChannelBoxId,
  shouldEnableMobileVideoFeed,
} from "../views/video-page/hooks/standalone-video-watch.ts";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("parseChannelBoxId ignores missing and non-numeric query", () => {
  assert.equal(parseChannelBoxId(undefined), undefined);
  assert.equal(parseChannelBoxId(""), undefined);
  assert.equal(parseChannelBoxId("abc"), undefined);
  assert.equal(parseChannelBoxId("12"), 12);
  assert.equal(parseChannelBoxId(["34"]), 34);
});

test("standalone video share does not enable mobile feed", () => {
  assert.equal(shouldEnableMobileVideoFeed(undefined), false);
  assert.equal(shouldEnableMobileVideoFeed(Number.NaN), false);
  assert.equal(shouldEnableMobileVideoFeed(12), true);
});

test("mobile swiper skips related feed and disables swipe for a single video", () => {
  const hook = fs.readFileSync(
    path.join(root, "views/video-page/hooks/use-mobile-swiper.ts"),
    "utf8",
  );
  const swiper = fs.readFileSync(
    path.join(root, "views/video-page/mobile-swiper.vue"),
    "utf8",
  );
  assert.match(hook, /shouldEnableMobileVideoFeed/);
  assert.match(hook, /if \(enableFeed\.value\) \{/);
  assert.match(hook, /isNoMore\.value = true/);
  assert.match(swiper, /:allow-touch-move="swiperList\.length > 1"/);
});
