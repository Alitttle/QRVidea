/**
 * llms.txt must be served as Markdown plain text with at least one H1.
 *
 * Run: node --test --test-timeout=10000 tests/llms-txt-route-mexico.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const llmsRouteFile = path.join(process.cwd(), "server/routes/llms.txt.ts");
const nuxtConfigFile = path.join(process.cwd(), "nuxt.config.ts");

test("kingsway-front serves /llms.txt via nitro route", () => {
  const route = fs.readFileSync(llmsRouteFile, "utf8");
  const nuxtConfig = fs.readFileSync(nuxtConfigFile, "utf8");

  assert.match(route, /text\/plain; charset=utf-8/);
  assert.match(route, /hasMarkdownH1/);
  assert.match(route, /buildFallbackLlmsTxt/);
  assert.match(route, /#\s+\$\{hostname\}/);
  assert.match(nuxtConfig, /"\/llms\.txt"/);
});
