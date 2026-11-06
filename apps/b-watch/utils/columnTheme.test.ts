import test from "node:test";
import assert from "node:assert/strict";
import {
  appearanceStyleToThemeAttr,
  isLegacySwipeTheme,
  normalizeAppearanceStyle,
} from "./columnTheme.ts";

test("unknown appearance falls back to the legacy swipe theme", () => {
  assert.equal(normalizeAppearanceStyle(null), "whiteSlide");
  assert.equal(normalizeAppearanceStyle(undefined), "whiteSlide");
  assert.equal(normalizeAppearanceStyle("neon"), "whiteSlide");
  assert.equal(isLegacySwipeTheme(normalizeAppearanceStyle(undefined)), true);
});

test("appearance style maps to the watch page data-theme value", () => {
  assert.equal(appearanceStyleToThemeAttr("white"), "white");
  assert.equal(appearanceStyleToThemeAttr("deepBlue"), "deep-blue");
  assert.equal(appearanceStyleToThemeAttr("red"), "red");
  assert.equal(appearanceStyleToThemeAttr("gold"), "gold");
  assert.equal(appearanceStyleToThemeAttr("whiteSlide"), "white-slide");
});
