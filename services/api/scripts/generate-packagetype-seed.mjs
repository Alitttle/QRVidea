#!/usr/bin/env node
/**
 * 从 packagetype-seed.raw.txt 生成 seed-packagetype.sql
 * 列顺序：id, name, enName, flow, price, txt, del, addtime, validity, space, addvalidity, datetype, munber
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rawPath = path.join(__dirname, 'packagetype-seed.raw.txt');
const outPath = path.join(__dirname, 'seed-packagetype.sql');

function sqlEscape(value) {
  if (value === null || value === undefined) return 'NULL';
  const s = String(value);
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

function parseLine(line) {
  const parts = line.split('\t');
  if (parts.length < 13) {
    throw new Error(`Invalid line (${parts.length} cols): ${line.slice(0, 80)}`);
  }
  const [
    id,
    name,
    enNameRaw,
    flow,
    price,
    txt,
    del,
    addtime,
    validity,
    space,
    addvalidity,
    datetype,
    munber,
  ] = parts;
  const enName =
    enNameRaw === 'NULL' ? null : enNameRaw === '' ? null : enNameRaw;
  const txtDecoded = txt.replace(/\\n/g, '\n');
  return {
    id: Number(id),
    name,
    enName,
    flow: Number(flow),
    price: Number(price),
    txt: txtDecoded,
    del: Number(del),
    addtime,
    validity,
    space: Number(space),
    addvalidity: Number(addvalidity),
    datetype: Number(datetype),
    munber: Number(munber),
  };
}

function rowToSql(r) {
  return `(${r.id}, ${sqlEscape(r.name)}, ${sqlEscape(r.enName)}, ${r.flow}, ${r.price}, ${sqlEscape(r.txt)}, ${r.del}, ${sqlEscape(r.addtime)}, ${sqlEscape(r.validity)}, ${r.space}, ${r.addvalidity}, ${r.datetype}, ${r.munber})`;
}

const lines = fs
  .readFileSync(rawPath, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean);

const rows = lines.map(parseLine);

const header = `-- packagetype 种子数据（${rows.length} 行）
-- 生成：node scripts/generate-packagetype-seed.mjs
-- 用法：mysql -u user -p polyv < scripts/seed-packagetype.sql

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

`;

const columns =
  '`id`, `name`, `enName`, `flow`, `price`, `txt`, `del`, `addtime`, `validity`, `space`, `addvalidity`, `datetype`, `munber`';

const replaceSql = `REPLACE INTO \`packagetype\` (${columns}) VALUES\n${rows.map(rowToSql).join(',\n')};\n`;

const footer = `
SET FOREIGN_KEY_CHECKS = 1;
`;

fs.writeFileSync(outPath, header + replaceSql + footer, 'utf8');
console.log(`Wrote ${rows.length} rows to ${outPath}`);
