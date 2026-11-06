/**
 * Fill scripts/cp-preset-translations.json by machine-translating every unique
 * Simplified Chinese segment in zh_CN.json via the public MyMemory API.
 *
 * - Resumes from an existing JSON object (skips keys that already have all 3 targets).
 * - Long strings are chunked at punctuation to stay under API limits.
 * - After a successful batch, re-run: node scripts/translate-custom-page-preset-packs.mjs
 *
 * Segmented runs (smaller batches / separate JSON files → translate script merges all):
 *   node scripts/generate-cp-preset-translations.mjs --item-prefix=title_ --dict-out=cp-preset-translations.d/title.json --max-new=30
 *   node scripts/generate-cp-preset-translations.mjs --item-prefix=content_ --dict-out=cp-preset-translations.d/content.json --max-new=30
 *   # --item-prefix matches preset item keys in zh_CN.json (e.g. title_01 → prefix "title_")
 *   # then: node scripts/translate-custom-page-preset-packs.mjs
 *
 * Usage:
 *   node scripts/generate-cp-preset-translations.mjs
 *   node scripts/generate-cp-preset-translations.mjs --delay=280
 *   node scripts/generate-cp-preset-translations.mjs --string-cooldown-ms=7000
 *
 * Env:
 *   MYMEMORY_CONTACT_EMAIL — optional; adds `de=` for higher MyMemory daily quota.
 *   OPENAI_API_KEY — optional; uses batched chat completions instead of MyMemory (recommended).
 *   OPENAI_MODEL — defaults to gpt-4o-mini
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { collectTranslatableZhStringsFromFile } from './cp-preset-translate-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PACK_ZH = path.join(
  ROOT,
  'src/intl/locales/custom_page_presets/packs/zh_CN.json'
);
const OUT_JSON = path.join(__dirname, 'cp-preset-translations.json');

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

function argStr(name, def = '') {
  const a = process.argv.find((x) => x.startsWith(`${name}=`));
  if (!a) return def;
  return String(a.slice(name.length + 1)).trim();
}

/** Output JSON path (default: scripts/cp-preset-translations.json). */
function resolveDictOut(flag) {
  if (!flag || !String(flag).trim()) return OUT_JSON;
  const s = String(flag).trim();
  return path.isAbsolute(s) ? s : path.join(__dirname, s);
}

function ensureDictDir(dictPath) {
  const d = path.dirname(dictPath);
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

/** Split long zh text for MyMemory (~500 char practical ceiling). */
function chunkForApi(s, maxLen = 380) {
  if (s.length <= maxLen) return [s];
  const out = [];
  let i = 0;
  while (i < s.length) {
    let end = Math.min(i + maxLen, s.length);
    if (end < s.length) {
      const slice = s.slice(i, end);
      const puncts = ['\n', '。', '！', '？', '；', '，', '、', '：'];
      let best = -1;
      for (const p of puncts) {
        const idx = slice.lastIndexOf(p);
        if (idx > best) best = idx;
      }
      if (best >= Math.floor(maxLen * 0.22)) end = i + best + 1;
    }
    const piece = s.slice(i, end);
    if (piece.trim()) out.push(piece);
    i = end;
  }
  return out.length ? out : [s];
}

async function mymemoryOne(chunk, tl) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    chunk
  )}&langpair=zh-CN|${tl}${MYMEMORY_DE}`;
  let attempt = 0;
  const max = 10;
  while (attempt < max) {
    attempt++;
    const res = await fetch(url);
    if (res.status === 429) {
      const wait = Math.min(120000, 8000 * attempt + Math.floor(Math.random() * 4000));
      process.stderr.write(`\n[429] backing off ${wait}ms (try ${attempt}/${max})…`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} for MyMemory`);
    const j = await res.json();
    if (j.quotaFinished) {
      const err = new Error('MyMemory quotaFinished');
      err.code = 'QUOTA';
      throw err;
    }
    if (j.responseStatus && j.responseStatus !== 200) {
      const msg =
        j.responseData?.error || j.responseDetails || `status ${j.responseStatus}`;
      if (String(msg).toLowerCase().includes('limit') && attempt < max) {
        await sleep(5000 * attempt);
        continue;
      }
      throw new Error(`MyMemory: ${msg}`);
    }
    const t = j.responseData?.translatedText;
    if (t == null || t === '') throw new Error('empty translatedText');
    return String(t).trim();
  }
  throw new Error('MyMemory: max retries exceeded');
}

async function translateFullText(text, tl, delayMs) {
  const parts = chunkForApi(text, 380);
  const outs = [];
  for (const p of parts) {
    await sleep(delayMs);
    outs.push(await mymemoryOne(p, tl));
  }
  if (tl === 'en') return outs.join(' ').replace(/\s+/g, ' ').trim();
  return outs.join('').trim();
}

function polishEnUi(s) {
  return s.replace(/\s+/g, ' ').trim();
}

function loadExistingDict(dictPath) {
  if (!fs.existsSync(dictPath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function entryComplete(e) {
  return (
    e &&
    typeof e.en_US === 'string' &&
    e.en_US.trim() &&
    typeof e.ko_KR === 'string' &&
    e.ko_KR.trim() &&
    typeof e.ja_JP === 'string' &&
    e.ja_JP.trim()
  );
}

async function fillDictWithOpenAI(dict, allZh, dictPath) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return false;
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const pending = allZh.filter((zh) => !entryComplete(dict[zh]));
  if (!pending.length) {
    console.log('OpenAI: nothing pending');
    return true;
  }
  const batchSize = 10;
  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = pending.slice(i, i + batchSize);
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You translate UI/marketing microcopy from Simplified Chinese (zh_CN source strings) to English (en_US), Korean (ko_KR), and Japanese (ja_JP).

Rules:
- Concise, professional admin-console tone; natural UI wording in each target language.
- Preserve exactly: __CP_EXPR_n__ tokens, \${...} fragments, HTML tags and attributes, CSS functions like color-mix(...), var(--...), and numbers.
- Do not add or remove placeholders or HTML structure.
- Return JSON: { "items": [ { "zh": "<exact source>", "en_US": "...", "ko_KR": "...", "ja_JP": "..." } ] }
- The "zh" field MUST match the input string byte-for-byte.`
          },
          {
            role: 'user',
            content: JSON.stringify({ items: batch.map((zh) => ({ zh })) })
          }
        ]
      })
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`OpenAI HTTP ${res.status}: ${t.slice(0, 800)}`);
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error('OpenAI empty content');
    const parsed = JSON.parse(text);
    const items = parsed.items;
    if (!Array.isArray(items)) throw new Error('OpenAI JSON missing items[]');
    for (const row of items) {
      if (!row || typeof row.zh !== 'string') continue;
      if (!row.en_US || !row.ko_KR || !row.ja_JP) continue;
      dict[row.zh] = {
        en_US: polishEnUi(String(row.en_US)),
        ko_KR: String(row.ko_KR).trim(),
        ja_JP: String(row.ja_JP).trim()
      };
    }
    ensureDictDir(dictPath);
    fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
    const bn = Math.floor(i / batchSize) + 1;
    const bt = Math.ceil(pending.length / batchSize);
    console.error(
      `\nOpenAI batch ${bn}/${bt} — saved ${Object.keys(dict).length} dict keys → ${dictPath}`
    );
    await sleep(400);
  }
  return true;
}

async function main() {
  const itemPrefixRaw = argStr('--item-prefix', '').trim();
  const itemPrefix = itemPrefixRaw || undefined;
  const dictPath = resolveDictOut(argStr('--dict-out', ''));
  const strings = [
    ...collectTranslatableZhStringsFromFile(PACK_ZH, itemPrefix)
  ].sort((a, b) => b.length - a.length);
  console.error(
    `[cp-preset-generate] item-prefix=${itemPrefixRaw || '(all)'} strings=${strings.length} dict=${dictPath}`
  );
  const dict = loadExistingDict(dictPath);

  if (process.env.OPENAI_API_KEY) {
    await fillDictWithOpenAI(dict, strings, dictPath);
    ensureDictDir(dictPath);
    fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
    console.log(
      `Wrote ${dictPath} via OpenAI (${Object.keys(dict).length} keys, ${strings.length} source strings in this scope)`
    );
    return;
  }

  const delayMs = argNum('--delay', 280);
  const stringCooldownMs = argNum('--string-cooldown-ms', 6500);
  const maxNew = argNum('--max-new', 0);
  const resumeCooldownMs = argNum('--resume-cooldown-ms', 90000);
  if (Object.keys(dict).length > 0 && resumeCooldownMs > 0) {
    console.error(
      `\n[resume] dict has ${Object.keys(dict).length} keys — sleeping ${resumeCooldownMs}ms before MyMemory…`
    );
    await sleep(resumeCooldownMs);
  }
  let done = 0;
  let skipped = 0;
  let failed = 0;
  let si = 0;
  for (const zh of strings) {
    si++;
    if (entryComplete(dict[zh])) {
      skipped++;
      continue;
    }
    process.stdout.write(
      `\r[${si}/${strings.length}] new translations: ${done} (complete skip: ${skipped})  len=${zh.length}   `
    );
    try {
      const en0 = await translateFullText(zh, 'en', delayMs);
      const ko0 = await translateFullText(zh, 'ko', delayMs);
      const ja0 = await translateFullText(zh, 'ja', delayMs);
      dict[zh] = {
        en_US: polishEnUi(en0),
        ko_KR: ko0,
        ja_JP: ja0
      };
      done++;
      ensureDictDir(dictPath);
      fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
      if (maxNew > 0 && done >= maxNew) {
        console.log(`\nStopped early: --max-new=${maxNew}`);
        break;
      }
      await sleep(stringCooldownMs);
    } catch (e) {
      failed++;
      console.error(`\nFAIL [${failed}] len=${zh.length}: ${e.message}`);
      ensureDictDir(dictPath);
      fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
      if (e.code === 'QUOTA') {
        console.error('Quota hit — saved partial dict. Retry later.');
        process.exit(2);
      }
      process.exit(1);
    }
  }

  ensureDictDir(dictPath);
  fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
  console.log(
    `\nWrote ${dictPath} (new ${done}, skipped complete ${skipped}, total keys ${Object.keys(dict).length})`
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) main();
