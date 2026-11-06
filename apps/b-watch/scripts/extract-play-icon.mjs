/**
 * Extract play icon glyph (U+E600) from kingsway-player iconfont.ttf as SVG.
 * Run: node scripts/extract-play-icon.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontPath = path.resolve(
  __dirname,
  '../../kingsway-player/packages/player/src/css/iconfont.ttf',
);
const outPath = path.resolve(__dirname, '../assets/icons/play-icon.svg');

const fontBuffer = fs.readFileSync(fontPath);
const font = opentype.parse(fontBuffer);
const glyph = font.charToGlyph(String.fromCharCode(0xe600));
const unitsPerEm = font.unitsPerEm || 1000;

// getPath 输出 SVG 坐标（Y 向下），须用 path bbox，不能用 glyph bbox（Y 向上）
const rawPath = glyph.getPath(0, 0, unitsPerEm);
const bbox = rawPath.getBoundingBox();

const padding = unitsPerEm * 0.02;
const offsetX = -bbox.x1 + padding;
const offsetY = -bbox.y1 + padding;
const normalizedPath = glyph.getPath(offsetX, offsetY, unitsPerEm);
const pathData = normalizedPath.toPathData(2);

const viewWidth = bbox.x2 - bbox.x1 + padding * 2;
const viewHeight = bbox.y2 - bbox.y1 + padding * 2;

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewWidth.toFixed(2)} ${viewHeight.toFixed(2)}" fill="#fff">
  <path d="${pathData}"/>
</svg>
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, svg, 'utf8');
console.info('Wrote', outPath, `(viewBox 0 0 ${viewWidth.toFixed(2)} ${viewHeight.toFixed(2)})`);
