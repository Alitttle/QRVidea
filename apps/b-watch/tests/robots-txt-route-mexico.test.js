/**
 * robots.txt must allow Googlebot to index public pages.
 *
 * Run: node --test --test-timeout=10000 tests/robots-txt-route-mexico.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const robotsRouteFile = path.join(process.cwd(), "server/routes/robots.txt.ts");
const buildRobotsFile = path.join(process.cwd(), "server/utils/build-robots-txt.ts");

test("robots.txt route allows indexing instead of Disallow: /", () => {
  const route = fs.readFileSync(robotsRouteFile, "utf8");
  const build = fs.readFileSync(buildRobotsFile, "utf8");

  assert.match(route, /buildRobotsTxt/);
  assert.match(build, /User-agent: \*/);
  assert.match(build, /Allow: \//);
  assert.doesNotMatch(build, /User-agent: \*[\s\S]*Disallow: \/\n/);
  assert.match(build, /User-agent: Googlebot[\s\S]*Allow: \//);
  assert.match(build, /LLM-Content: https:\/\/\$\{hostname\}\/llms\.txt/);
});
