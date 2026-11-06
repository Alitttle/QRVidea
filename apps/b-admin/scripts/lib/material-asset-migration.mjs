import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));

/** 代码里可能出现的素材 CDN 域名（目标域名的资源需从 cuplayer 源域拉取后上传） */
export const MATERIAL_CDN_HOSTS = [
  'static.kingswayvideo.com',
  'static.kingswayvideo.com',
  'material.cuplayer.net',
  'test-material.cuplayer.net',
];

/** 下载源域名（按优先级） */
export const SOURCE_DOWNLOAD_HOSTS = [
  'material.cuplayer.net',
  'test-material.cuplayer.net',
];

export const MATERIAL_URL_REGEX =
  /https:\/\/(?:static\.kingswayvideo\.com|test-static\.kingswayvideo\.com|material\.cuplayer\.net|test-material\.cuplayer\.net)\/[^\s"'<>)\]]+/g;

const SCAN_DIRS = [
  'src/intl/locales/custom_page_presets/packs',
  'src/intl/locales/custom_page_templates/packs',
  'src/pages/custom-page',
];

const SCAN_FILES = [
  'generate-templates.mjs',
  'template-kol.html',
  'template-enterprise.html',
  'template-education.html',
  'template-ecommerce.html',
];

const SCANNABLE_EXT = /\.(json|ts|html|mjs|vue)$/;

/** PDF 插件目录下的静态 JS（路径在代码里拼接，非完整 URL） */
const SUPPLEMENTAL_OBJECT_KEYS = [
  'system/uploadmaterial/20260429/pdf.min.js',
  'system/uploadmaterial/20260429/pdf.worker.min.js',
];

export function normalizeMaterialUrl(raw) {
  return String(raw || '')
    .replace(/\\+$/g, '')
    .replace(/(&quot;|&quot;|'|"|\)|>)+$/g, '')
    .trim();
}

export function objectKeyFromMaterialUrl(url) {
  const normalized = normalizeMaterialUrl(url).split('?')[0];
  const pathname = new URL(normalized).pathname.replace(/^\//, '');
  if (!pathname.startsWith('system/uploadmaterial/')) {
    return null;
  }
  const filename = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (!filename || !filename.includes('.')) {
    return null;
  }
  return pathname;
}

/**
 * @returns {Map<string, { key: string, sampleUrl: string }>}
 */
export function collectMaterialAssetEntries(projectRoot) {
  /** @type {Map<string, { key: string, sampleUrl: string }>} */
  const entries = new Map();

  const addRaw = (raw) => {
    const sampleUrl = normalizeMaterialUrl(raw);
    const key = objectKeyFromMaterialUrl(sampleUrl);
    if (!key || entries.has(key)) return;
    entries.set(key, { key, sampleUrl });
  };

  const scanContent = (content) => {
    MATERIAL_URL_REGEX.lastIndex = 0;
    let match;
    while ((match = MATERIAL_URL_REGEX.exec(content)) !== null) {
      addRaw(match[0]);
    }
  };

  const scanFile = (filePath) => {
    if (!fs.existsSync(filePath)) return;
    scanContent(fs.readFileSync(filePath, 'utf8'));
  };

  const walkDir = (dirPath) => {
    for (const ent of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const fullPath = path.join(dirPath, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === 'node_modules') continue;
        walkDir(fullPath);
        continue;
      }
      if (SCANNABLE_EXT.test(ent.name)) scanFile(fullPath);
    }
  };

  for (const rel of SCAN_DIRS) {
    const full = path.join(projectRoot, rel);
    if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
      walkDir(full);
    }
  }

  for (const rel of SCAN_FILES) {
    scanFile(path.join(projectRoot, rel));
  }

  for (const key of SUPPLEMENTAL_OBJECT_KEYS) {
    if (!entries.has(key)) {
      entries.set(key, {
        key,
        sampleUrl: `https://material.cuplayer.net/${key}`,
      });
    }
  }

  return entries;
}

export function buildSourceDownloadUrls(key, sampleUrl = '') {
  const urls = [];
  const seen = new Set();
  const push = (url) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    urls.push(url);
  };

  const normalized = normalizeMaterialUrl(sampleUrl);
  if (normalized) {
    try {
      const parsed = new URL(normalized);
      const suffix = `${parsed.pathname}${parsed.search}`;
      for (const host of SOURCE_DOWNLOAD_HOSTS) {
        push(`https://${host}${suffix}`);
      }
    } catch {
      // ignore invalid sample URL
    }
  }

  for (const host of SOURCE_DOWNLOAD_HOSTS) {
    push(`https://${host}/${key}`);
  }

  return urls;
}

export function guessContentType(objectKey) {
  const ext = path.extname(objectKey).toLowerCase();
  switch (ext) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    case '.js':
      return 'application/javascript';
    case '.css':
      return 'text/css';
    case '.pdf':
      return 'application/pdf';
    default:
      return 'application/octet-stream';
  }
}

export async function downloadFirstAvailable(urls, { timeoutMs = 60000 } = {}) {
  let lastError;
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(url, { signal: controller.signal, redirect: 'follow' });
      clearTimeout(timer);
      if (!res.ok) {
        lastError = new Error(`${url} => HTTP ${res.status}`);
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (!buffer.length) {
        lastError = new Error(`${url} => empty body`);
        continue;
      }
      return { url, buffer, contentType: res.headers.get('content-type') || '' };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  throw lastError || new Error('No download URL succeeded');
}

export function resolveCosSdk() {
  const candidates = [
    path.resolve(LIB_DIR, '../../node_modules/cos-nodejs-sdk-v5'),
    path.resolve(LIB_DIR, '../../../polyv-cuplayer-node/node_modules/cos-nodejs-sdk-v5'),
  ];
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // try next
    }
  }
  throw new Error(
    'cos-nodejs-sdk-v5 not found. Run: pnpm add -D cos-nodejs-sdk-v5 (in cuplayer-admin) or npm i in polyv-cuplayer-node',
  );
}

/** Kingsway 静态桶默认配置（与 polyv-cuplayer-node integration.cosConfig.material 一致） */
export function getDefaultCosConfig() {
  return {
    secretId: process.env.COS_SECRET_ID || '',
    secretKey:
      process.env.COS_SECRET_KEY || '',
    bucket: process.env.COS_BUCKET || 'kingsway-static-1304028096',
    region: process.env.COS_REGION || 'na-siliconvalley',
    host: process.env.COS_MATERIAL_HOST || 'static.kingswayvideo.com',
  };
}

export function createCosClient(cosSdk, config) {
  return new cosSdk({
    SecretId: config.secretId,
    SecretKey: config.secretKey,
  });
}

export function cosHeadObject(client, config, key) {
  return new Promise((resolve) => {
    client.headObject(
      {
        Bucket: config.bucket,
        Region: config.region,
        Key: key,
      },
      (err, data) => {
        if (err) {
          resolve(null);
          return;
        }
        resolve(data);
      },
    );
  });
}

export function cosPutObject(client, config, key, body, contentType) {
  return new Promise((resolve, reject) => {
    client.putObject(
      {
        Bucket: config.bucket,
        Region: config.region,
        Key: key,
        Body: body,
        ContentType: contentType,
      },
      (err, data) => {
        if (err) reject(err instanceof Error ? err : new Error(String(err)));
        else resolve(data);
      },
    );
  });
}
