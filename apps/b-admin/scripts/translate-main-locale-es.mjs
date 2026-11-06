/**
 * Translate leaf strings in es_ES.json from English to Spanish via MyMemory API.
 * Skips keys that already look Spanish or unchanged from a prior run (.es-locale-cache.json).
 *
 * Usage:
 *   node scripts/translate-main-locale-es.mjs
 *   node scripts/translate-main-locale-es.mjs --max=200 --delay=300
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const esPath = path.join(root, 'src/intl/locales/es_ES.json');
const cachePath = path.join(__dirname, '.es-locale-cache.json');

const MYMEMORY_DE = process.env.MYMEMORY_CONTACT_EMAIL
  ? `&de=${encodeURIComponent(process.env.MYMEMORY_CONTACT_EMAIL)}`
  : '';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function argNum(name, def) {
  const a = process.argv.find((x) => x.startsWith(`${name}=`));
  if (!a) return def;
  const n = Number(a.split('=')[1]);
  return Number.isFinite(n) ? n : def;
}

/** Do not translate placeholders-only or technical tokens */
function shouldSkip(value) {
  if (typeof value !== 'string' || !value.trim()) return true;
  if (/^[\d\s%{}[\].,:/\\_-]+$/.test(value)) return true;
  if (/^https?:\/\//.test(value)) return true;
  if (value.startsWith('#/') || value.startsWith('/secure')) return true;
  return false;
}

async function translateEnToEs(text) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|es${MYMEMORY_DE}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  const translated = data?.responseData?.translatedText;
  if (!translated || typeof translated !== 'string') {
    throw new Error(`MyMemory bad response for: ${text.slice(0, 40)}`);
  }
  return translated;
}

function collectLeaves(obj, prefix = '', out = []) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      collectLeaves(v, prefix ? `${prefix}.${k}` : k, out);
    }
    return out;
  }
  if (typeof obj === 'string') {
    out.push({ path: prefix, value: obj });
  }
  return out;
}

function setNested(obj, dotPath, value) {
  const keys = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}

const maxNew = argNum('--max', 99999);
const delayMs = argNum('--delay', 250);

const esJson = JSON.parse(fs.readFileSync(esPath, 'utf8'));
const cache = fs.existsSync(cachePath)
  ? JSON.parse(fs.readFileSync(cachePath, 'utf8'))
  : {};

const leaves = collectLeaves(esJson);
let translated = 0;
let skipped = 0;

for (const { path: dotPath, value } of leaves) {
  if (translated >= maxNew) break;
  if (shouldSkip(value)) {
    skipped++;
    continue;
  }
  if (cache[value]) {
    if (cache[value] !== value) setNested(esJson, dotPath, cache[value]);
    continue;
  }
  try {
    const es = await translateEnToEs(value);
    cache[value] = es;
    setNested(esJson, dotPath, es);
    translated++;
    if (translated % 20 === 0) {
      fs.writeFileSync(esPath, `${JSON.stringify(esJson, null, 2)}\n`);
      fs.writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`);
      console.log(`Progress: ${translated} translated, ${skipped} skipped`);
    }
    await sleep(delayMs);
  } catch (err) {
    console.warn(`Failed ${dotPath}: ${err.message}`);
    cache[value] = value;
    await sleep(1000);
  }
}

fs.writeFileSync(esPath, `${JSON.stringify(esJson, null, 2)}\n`);
fs.writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`);
console.log(`Done. Translated ${translated} new strings.`);
