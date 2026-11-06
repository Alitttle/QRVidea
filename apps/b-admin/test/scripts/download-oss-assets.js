/**
 * 从 content-presets.generated.js 中通过字符串匹配提取 oss.hlcode.cn 资源 URL，
 * 流式读取大文件，下载资源并保持原文件名保存到指定目录。
 *
 * 使用：node scripts/download-oss-assets.js
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const { createReadStream } = fs;

// __dirname is test/scripts — project root is two levels up
const ROOT = path.resolve(__dirname, '..', '..');
const SOURCE_FILE = path.join(
  ROOT,
  'src/pages/custom-page/content-presets.js'
);
const OUT_DIR = path.join(ROOT, 'src/pages/custom-page/oss-assets');

// 匹配 https://oss.hlcode.cn/... 的 URL（含 &quot; 等可能包裹）
const URL_REGEX = /https:\/\/test-material\.cuplayer\.net\/[^\s"'<>)\]]+/g;

function extractUrlsFromStream(filePath) {
  return new Promise((resolve, reject) => {
    const urls = new Set();
    let buffer = '';
    const stream = createReadStream(filePath, {
      encoding: 'utf8',
      highWaterMark: 64 * 1024
    });

    stream.on('data', (chunk) => {
      buffer += chunk;
      let match;
      while ((match = URL_REGEX.exec(buffer)) !== null) {
        let url = match[0];
        // 去掉末尾可能粘连的 HTML 实体或符号
        url = url.replace(/(&quot;|&quot;|'|"|\)|>)+$/, '').trim();
        if (url.startsWith('https://test-material.cuplayer.net/')) urls.add(url);
      }
      // 保留末尾一段，避免 URL 被截断在 chunk 边界
      const lastMatch = buffer.match(
        /https:\/\/test-material\.cuplayer\.net\/[^\s"'<>)\]]*$/
      );
      buffer = lastMatch ? lastMatch[0] : buffer.slice(-200);
    });

    stream.on('end', () => {
      if (buffer.length) {
        let match;
        while ((match = URL_REGEX.exec(buffer)) !== null) {
          const url = match[0].replace(/(&quot;|&quot;|'|"|\)|>)+$/, '').trim();
          if (url.startsWith('https://test-material.cuplayer.net/')) urls.add(url);
        }
      }
      resolve([...urls]);
    });

    stream.on('error', reject);
  });
}

function download(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { timeout: 15000 }, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          return download(res.headers.location).then(resolve).catch(reject);
        }
        if (res.statusCode !== 200) {
          reject(new Error(`${url} => ${res.statusCode}`));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      })
      .on('error', reject);
  });
}

function getFileName(url) {
  try {
    const u = new URL(url);
    const base = path.basename(u.pathname);
    return base || 'index.html';
  } catch {
    return path.basename(url.replace(/\?.*$/, ''));
  }
}

async function main() {
  if (!fs.existsSync(SOURCE_FILE)) {
    console.error('Source file not found:', SOURCE_FILE);
    process.exit(1);
  }

  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  console.log('Extracting URLs from stream...');
  const urls = await extractUrlsFromStream(SOURCE_FILE);
  console.log('Found', urls.length, 'unique URL(s).');

  for (const url of urls) {
    const name = getFileName(url);
    const outPath = path.join(OUT_DIR, name);
    try {
      const data = await download(url);
      fs.writeFileSync(outPath, data);
      console.log('OK', name);
    } catch (err) {
      console.error('FAIL', name, err.message);
    }
  }

  console.log('Done. Saved to', OUT_DIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
