#!/usr/bin/env node
/**
 * 全站配色迁移：墨西哥暖橙 x 天然青绿
 * 65% 中性底 / 25% 青绿 / 10% 橙色强调
 *
 * 用法：
 *   node scripts/theme-recolor.mjs --dry-run   # 只输出映射表
 *   node scripts/theme-recolor.mjs --apply     # 写回 src
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const APPLY = process.argv.includes('--apply');

const PALETTE = {
  white: '#FFFFFF',
  neutralBg: '#F8FAFC',
  neutralSoft: '#F1F5F9',
  border: '#E2E8F0',
  muted: '#94A3B8',
  textSecondary: '#64748B',
  textBody: '#475569',
  navy: '#172554',
  ink: '#0B1220',
  navyDeep: '#0E1B3E',
  tealDeep: '#115E59',
  teal: '#0F766E',
  tealMid: '#0D9488',
  tealBright: '#14B8A6',
  tealPale: '#5EEAD4',
  tealTint: '#E7F5F3',
  orangeDeep: '#7C2D12',
  orange: '#C2410C',
  orangeMid: '#EA580C',
  orangeBright: '#F97316',
  orangePale: '#FDBA74',
  orangeTint: '#FFF7ED',
  dangerDeep: '#991B1B',
  danger: '#DC2626',
  dangerSoft: '#FCA5A5',
  dangerTint: '#FEE2E2',
  dangerMid: '#B91C1C',
};
const NL_CHAR = String.fromCharCode(10);

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }) {
  const p = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + p(r) + p(g) + p(b);
}

function rgbToHsl({ r, g, b }) {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = ((G - B) / d) % 6;
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

const tier = (l, cuts, keys) => {
  for (let i = 0; i < cuts.length; i++) if (l < cuts[i]) return PALETTE[keys[i]];
  return PALETTE[keys[keys.length - 1]];
};

/** 中性色：按明度落到 白 / 中性底 / 浅底 / 边框 / 弱化 / 次级 / 正文 / 藏青 */
function mapNeutral(l) {
  if (l >= 0.985) return PALETTE.white;
  if (l >= 0.945) return PALETTE.neutralBg;
  if (l >= 0.9) return PALETTE.neutralSoft;
  if (l >= 0.8) return PALETTE.border;
  if (l >= 0.6) return PALETTE.muted;
  if (l >= 0.45) return PALETTE.textSecondary;
  if (l >= 0.3) return PALETTE.textBody;
  return PALETTE.navy;
}
/**
 * 青绿功能色：中段明度统一锚定到 #0F766E，避免同一个功能色散成多个色值。
 */
function mapTeal(l) {
  if (l < 0.3) return PALETTE.tealDeep;
  if (l <= 0.7) return PALETTE.teal;
  if (l < 0.88) return PALETTE.tealBright;
  return PALETTE.tealTint;
}

/** 橙色强调色：同理锚定到 #C2410C */
function mapOrange(l) {
  if (l < 0.3) return PALETTE.orangeDeep;
  if (l <= 0.7) return PALETTE.orange;
  if (l < 0.88) return PALETTE.orangeBright;
  return PALETTE.orangeTint;
}

function mapDanger(l) {
  return tier(l, [0.3, 0.75, 0.88], ['dangerDeep', 'danger', 'dangerSoft', 'dangerTint']);
}

const PRIMARY_CTX = /(primary|--cta|__cta|btn-submit|submit|publish|pay|checkout|upgrade|trial|confirm|start-|hero-cta|login__|register__)/i;
const BG_PROP = /(background|background-color|border-color|box-shadow|fill|stop-color|accent-color|outline-color)/i;

const PALETTE_VALUES = new Set(Object.values(PALETTE).map((v) => v.toLowerCase()));

const alreadyThemed = (hex) => PALETTE_VALUES.has(hex.toLowerCase());

function classify(rgb, ctx) {
  const { h, s, l } = rgbToHsl(rgb);
  const cool = h >= 150 && h <= 300;
  const warm = (h >= 12 && h <= 55) || h > 330;
  const red = (h < 12 || h >= 348) && s > 0.45 && l < 0.72;

  /* 半透明深色多为遮罩 / 投影，保持中性墨黑 */
  if (ctx.alpha !== undefined && ctx.alpha < 0.65 && l < 0.5 && s < 0.55) return PALETTE.ink;

  /* 低饱和或暗部去饱和：一律归入中性层级，避免标题变青、灰字变彩色 */
  if (s < 0.2 || (l < 0.3 && s < 0.45)) {
    if (l >= 0.9 && warm && s >= 0.1) return PALETTE.orangeTint;
    return mapNeutral(l);
  }

  if (red) return mapDanger(l);
  if (ctx.isPrimaryAction && ctx.isBackground) return mapOrange(l);
  if (warm) return mapOrange(l);
  if (cool) return mapTeal(l);
  /* 黄绿之间等杂色：并入青绿功能色 */
  return mapTeal(l);
}
const HEX_RE = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g;
const RGB_RE = /rgba?\(\s*([0-9]{1,3})[\s,]+([0-9]{1,3})[\s,]+([0-9]{1,3})\s*(?:(,|\/)\s*([0-9.]+%?))?\s*\)/g;

function contextAt(text, index) {
  const lineStart = text.lastIndexOf(NL_CHAR, index);
  const before = text.slice(lineStart + 1, index);
  let property = '';
  const pm = before.match(/([-a-z]+)\s*:\s*[^;]*$/i);
  if (pm) property = pm[1];
  let selector = '';
  const openIdx = text.lastIndexOf('{', index);
  if (openIdx > -1) {
    const head = text.slice(Math.max(0, openIdx - 260), openIdx);
    const lastLine = head.split(NL_CHAR).pop().trim();
    selector = lastLine;
  }
  const isBackground = BG_PROP.test(property) || /gradient/.test(before);
  const isPrimaryAction = PRIMARY_CTX.test(selector) || PRIMARY_CTX.test(before);
  return { property, selector, isBackground, isPrimaryAction };
}


/** 渐变同色兜底：机械映射后若所有色标相同，用相邻色阶恢复层次感 */
const GRADIENT_PARTNER = {
  '#c2410c': '#ea580c',
  '#0f766e': '#0d9488',
  '#14b8a6': '#5eead4',
  '#f97316': '#fdba74',
  '#e7f5f3': '#ffffff',
  '#fff7ed': '#ffffff',
  '#f8fafc': '#ffffff',
  '#172554': '#0e1b3e',
  '#dc2626': '#b91c1c',
};

const GRADIENT_RE = /((?:linear|radial|conic)-gradient\()([^()]+)(\))/g;

function restoreGradientDepth(text) {
  return text.replace(GRADIENT_RE, (full, head, body, tail) => {
    const hexes = body.match(/#[0-9a-fA-F]{6}/g);
    if (!hexes || hexes.length < 2) return full;
    const uniq = new Set(hexes.map((h) => h.toLowerCase()));
    if (uniq.size !== 1) return full;
    const partner = GRADIENT_PARTNER[hexes[0].toLowerCase()];
    if (!partner) return full;
    let seen = 0;
    const nextBody = body.replace(/#[0-9a-fA-F]{6}/g, (h) => {
      seen += 1;
      return seen === 1 ? h : partner;
    });
    return head + nextBody + tail;
  });
}
const stats = new Map();
function note(from, to) {
  const key = from.toLowerCase() + ' -> ' + to;
  stats.set(key, (stats.get(key) || 0) + 1);
}

function remapText(text) {
  let out = text;
  out = out.replace(HEX_RE, (full, digits, offset) => {
    if (alreadyThemed(full)) return full;
    const rgb = hexToRgb(full);
    const ctx = contextAt(out, offset);
    const next = classify(rgb, ctx);
    note(full, next);
    /* 一律输出 6 位色值：截成 3 位会得到完全不同的颜色 */
    return next;
  });
  out = out.replace(RGB_RE, (full, r, g, b, sep, alpha, offset) => {
    const rgb = { r: Number(r), g: Number(g), b: Number(b) };
    const base = rgbToHex(rgb);
    if (alreadyThemed(base)) return full;
    const a = alpha === undefined ? undefined : parseFloat(alpha);
    const ctx = contextAt(out, offset);
    ctx.alpha = a;
    const next = classify(rgb, ctx);
    note(full, (sep === '/' ? 'rgb/ ' : 'rgba ') + next + (a === undefined ? '' : '@' + alpha));
    const n = hexToRgb(next);
    if (sep === '/') {
      return alpha === undefined
        ? 'rgb(' + n.r + ' ' + n.g + ' ' + n.b + ')'
        : 'rgb(' + n.r + ' ' + n.g + ' ' + n.b + ' / ' + alpha + ')';
    }
    if (alpha === undefined) return 'rgb(' + n.r + ', ' + n.g + ', ' + n.b + ')';
    return 'rgba(' + n.r + ', ' + n.g + ', ' + n.b + ', ' + alpha + ')';
  });
  out = restoreGradientDepth(out);
  return out;
}

function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'locales') walk(full, acc);
    } else if (/\.(vue|scss)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

const files = walk(path.join(ROOT, 'src'), []);
let changed = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const next = remapText(src);
  if (next !== src) {
    changed += 1;
    if (APPLY) fs.writeFileSync(file, next, 'utf8');
  }
}
const rows = [...stats.entries()].sort((a, b) => b[1] - a[1]);
for (const [row, count] of rows) console.log(String(count).padStart(4) + '  ' + row);
console.log((APPLY ? 'APPLIED ' : 'DRY-RUN ') + changed + ' files, ' + rows.length + ' distinct mappings');
