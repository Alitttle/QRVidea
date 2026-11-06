/**
 * HLS domain rewrite unit logic (no Nuxt runtime).
 *
 * Run: node --test --experimental-strip-types --test-timeout=10000 tests/hls-domain-logic.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { resolveHlsDomain, toM3u8Url } from "../utils/hls-domain.ts";

test("resolveHlsDomain prefers override then env then default", () => {
  const prev = process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN;
  try {
    delete process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN;
    assert.equal(
      resolveHlsDomain("http://127.0.0.1:30090/"),
      "http://127.0.0.1:30090",
    );

    process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN = "http://hls.private.local/";
    assert.equal(resolveHlsDomain(), "http://hls.private.local");
    assert.equal(
      resolveHlsDomain("http://override.local"),
      "http://override.local",
    );
  } finally {
    if (prev === undefined) {
      delete process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN;
    } else {
      process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN = prev;
    }
  }
});

test("toM3u8Url rewrites cloud video host to private HLS domain", () => {
  const src =
    "https://video.kingswayvideo.com/ugplsoje/vod/abc123/source.mp4";
  assert.equal(
    toM3u8Url(src, "http://127.0.0.1:30090"),
    "http://127.0.0.1:30090/ugplsoje/vod/abc123/source.mp4/index.m3u8",
  );
});

test("toM3u8Url keeps existing m3u8 and empty input", () => {
  assert.equal(toM3u8Url(""), "");
  assert.equal(toM3u8Url(undefined), "");
  assert.equal(
    toM3u8Url("https://cdn.example/a/index.m3u8"),
    "https://cdn.example/a/index.m3u8",
  );
});

test("toM3u8Url appends index.m3u8 for plain mp4 without cloud host", () => {
  assert.equal(
    toM3u8Url("https://other.cdn/path/video.mp4"),
    "https://other.cdn/path/video.mp4/index.m3u8",
  );
});
