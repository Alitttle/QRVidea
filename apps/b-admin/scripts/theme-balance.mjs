#!/usr/bin/env node
/**
 * 配色配比再平衡：把机械映射产生的大面积青绿浅底退回中性底，
 * 只保留语义上的成功提示 / 步骤说明 / 浅色卡片。
 *
 * 用法：node scripts/theme-balance.mjs --dry-run | --apply
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const APPLY = process.argv.includes('--apply');
const NL_CHAR = String.fromCharCode(10);

/* 保留青绿浅底的语义关键词 */
const HINT = /(tip|hint|notice|warn|attention|recommend|caution)/i;
const KEEP = /(success|succeed|passed|ok\b|done|finish|step|verify|check|correct|valid|tip|hint|notice|recommend|feature|benefit|advantage|highlight|plan|price|package|trial|scene|skill|card--light|is-green|good|ready)/i;
/* 明确属于结构性的容器：用中性底 */
const STRUCT = /(page|layout|wrapper|wrap|body|panel|modal|dialog|drawer|table|thead|tbody|tr\b|td\b|th\b|row|col|grid|list|item|menu|nav|header|footer|section|tabs|tab\b|input|textarea|select|hover|active|code|pre\b|empty|skeleton|divider|track|shell|main|aside|toolbar|sidebar|dropdown|popover|tooltip|badge|chip|tag)/i;

function selectorFor(lines, index) {
  for (let j = index; j >= 0 && j > index - 30; j--) {
    if (lines[j].includes('{')) return lines[j].trim();
  }
  return '';
}

const report = { keep: 0, demote: 0, byRule: new Map() };

function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(vue|scss)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

for (const file of walk(path.join(ROOT, 'src'), [])) {
  const src = fs.readFileSync(file, 'utf8');
  if (!/E7F5F3|F8FAFC|F1F5F9/i.test(src)) continue;
  const lines = src.split(NL_CHAR);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!/#E7F5F3/i.test(line)) continue;
    const selector = selectorFor(lines, i);
    const decl = line.trim();
    const isSurface = /background|box-shadow/.test(decl);
    if (!isSurface) { report.keep += 1; continue; }
    if (KEEP.test(selector) && !STRUCT.test(selector)) { report.keep += 1; continue; }
    const interactive = /(hover|active|selected|checked|focus|current|pressed)/i.test(selector);
    /* 交互态退回中性底时保留可辨识度，用略深一档的 neutralSoft */
    const next = isSurface && /background/.test(decl) ? (interactive ? '#F1F5F9' : '#F8FAFC') : '#F1F5F9';
    lines[i] = line.replace(/#E7F5F3/gi, next);
    report.demote += 1;
    const key = selector.slice(0, 40) + ' => ' + next;
    report.byRule.set(key, (report.byRule.get(key) || 0) + 1);
  }

  /* 第二阶段：提示区 / 功能卡片统一改用暖橙浅底 #FFF7ED */
  for (let i = 0; i < lines.length; i++) {
    const decl = lines[i];
    if (!/background(-color)?:\s*#(E7F5F3|F8FAFC|F1F5F9)/i.test(decl)) continue;
    const sel = selectorFor(lines, i);
    if (!HINT.test(sel)) continue;
    lines[i] = decl.replace(/#(E7F5F3|F8FAFC|F1F5F9)/gi, '#FFF7ED');
    report.tint = (report.tint || 0) + 1;
  }
  const out = lines.join(NL_CHAR);
  if (out !== src && APPLY) fs.writeFileSync(file, out, 'utf8');
}


[...report.byRule.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, v]) => console.log(String(v).padStart(3) + '  ' + k));
console.log((APPLY ? 'APPLIED ' : 'DRY-RUN ') + 'kept=' + report.keep + ' demoted=' + report.demote + ' warmTinted=' + (report.tint || 0));
