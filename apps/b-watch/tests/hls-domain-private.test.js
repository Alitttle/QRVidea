/**
 * Private HLS domain / m3u8 rewrite wiring.
 *
 * Run: node --test --test-timeout=10000 tests/hls-domain-private.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const envExample = path.join(rootDir, "..", ".env.private.example");
const hlsUtil = path.join(rootDir, "..", "utils", "hls-domain.ts");
const nuxtConfig = path.join(rootDir, "..", "nuxt.config.ts");
const dockerfile = path.join(rootDir, "..", "Dockerfile");

test(".env.private.example points API and player to private hosts", () => {
  const text = fs.readFileSync(envExample, "utf8");
  assert.match(text, /NUXT_PUBLIC_API_BASE_URL=http:\/\/127\.0\.0\.1:30015/);
  // SSR 容器内按 compose 服务名访问 API（127.0.0.1 在容器内指自己）
  assert.match(text, /NUXT_SERVICE_API_DOMAIN=http:\/\/api:3000/);
  assert.match(
    text,
    /NUXT_PUBLIC_PLAYER_SCRIPT_URL=http:\/\/127\.0\.0\.1:30088\/vod-player\.min\.js/,
  );
  assert.match(text, /NUXT_PUBLIC_VOD_HLS_DOMAIN=http:\/\/127\.0\.0\.1:30090/);
  assert.match(
    text,
    /NUXT_PUBLIC_MATERIAL_CDN_BASE=http:\/\/127\.0\.0\.1:30900\/vod-material/,
  );
  assert.match(text, /NUXT_PUBLIC_WATCH_DOMAIN=http:\/\/127\.0\.0\.1:30112/);
  assert.match(
    text,
    /NUXT_PUBLIC_PLAYER_WATCH_DOMAIN=http:\/\/127\.0\.0\.1:30112/,
  );
});

test("hls-domain util rewrites video.kingswayvideo.com via resolveHlsDomain", () => {
  const text = fs.readFileSync(hlsUtil, "utf8");
  assert.match(text, /video\.kingswayvideo\.com/);
  assert.match(text, /NUXT_PUBLIC_VOD_HLS_DOMAIN/);
  assert.match(text, /export function toM3u8Url/);
  assert.match(text, /export function resolveHlsDomain/);
});

test("nuxt runtimeConfig exposes vodHlsDomain from NUXT_PUBLIC_VOD_HLS_DOMAIN", () => {
  const text = fs.readFileSync(nuxtConfig, "utf8");
  assert.match(text, /vodHlsDomain:\s*process\.env\.NUXT_PUBLIC_VOD_HLS_DOMAIN/);
});

test("Dockerfile documents private runtime NUXT_PUBLIC_* injection", () => {
  const text = fs.readFileSync(dockerfile, "utf8");
  assert.match(text, /NUXT_PUBLIC_PLAYER_SCRIPT_URL/);
  assert.match(text, /NUXT_PUBLIC_VOD_HLS_DOMAIN/);
  assert.match(text, /Private deploy/);
});
