/**
 * 超级二维码（Custom Page）相关的 OSS 上传工具。
 * 图文页草稿/预览/发布 HTML 上传。
 * 云端：腾讯云 COS；私有化：RustFS S3 PUT（勿走 cos-js-sdk，桶名非 appid 格式会报错）。
 *
 * 封装三种上传：
 * 1. 草稿：html 为 GrapesJS project JSON（不再上传 CSS）
 * 2. 草稿预览 HTML：用户扫码预览使用
 * 3. 发布 HTML：固定路径 index.html，保证分享链接稳定
 *
 * 所有方法都会即时拉取一次 STS 凭证，避免上游组件持有过期凭证。
 *
 * 仅「发布」拉取凭证时传 `hasDate: 'N'`，使 `dir` 不含日期子路径，保证反复发布覆盖同一路径的
 * `index.html`；草稿与预览保存仍走默认（含日期目录），便于按日排查对象。
 */

import { getMaterialCredentialApi } from '@/apis/material';
import { md5 } from '@/utils/utils';
import {
  buildCosPublicUrl,
  cosPutObject,
  cosUploadFile,
  createCosClient
} from '@/tools/cos-client';
import { isRustfsMaterialUploadCredential } from '@/tools/material-upload-credential';
import { createRustfsUploader } from '@/components/upload-video/rustfs-upload';
import type { MaterialUploadCredential } from '@/types/material';
import type { UploadCredential } from '@/types/secure-video';
import { request } from '@/request';

const DRAFT_TIMEOUT = 12 * 60 * 60 * 1000;

/** 发布用无日期目录，保证二维码链接始终指向同一 index.html */
const publishMaterialCredentialQuery = { hasDate: 'N' as const };

type CosCredential = Awaited<ReturnType<typeof getMaterialCredentialApi>>;

export interface UploadDraftResult {
  htmlUrl: string;
  cssUrl: string;
}

function toUploadFile(body: Blob, filename: string): File {
  if (body instanceof File) {
    return body;
  }
  return new File([body], filename, {
    type: body.type || 'application/octet-stream'
  });
}

async function putObject(
  credential: CosCredential,
  key: string,
  body: Blob,
  filename: string
): Promise<string> {
  if (isRustfsMaterialUploadCredential(credential)) {
    // Grants are for preview only. Persist stable owned object URLs in HTML and project JSON.
    const response = await request.post<{ text: string }, { text: string }>(
      '/media/restore-urls', { text: await body.text() }
    );
    const restored = response && typeof response === 'object' && 'data' in response
      ? (response as { data: { text: string } }).data : response;
    if (typeof restored?.text !== 'string') throw new Error('Invalid media normalization response');
    body = new Blob([restored.text], { type: body.type });
    const file = toUploadFile(body, filename);
    const uploader = createRustfsUploader(
      file,
      key,
      credential as UploadCredential
    );
    await uploader.start(() => undefined);
    return buildCosPublicUrl(credential as MaterialUploadCredential, key);
  }

  const client = createCosClient(credential);
  // 小文件用 putObject；大草稿仍走 uploadFile（分片）
  if (body.size < 1024 * 1024) {
    await cosPutObject(client, {
      credential,
      key,
      body: toUploadFile(body, filename)
    });
  } else {
    await cosUploadFile(client, {
      credential,
      key,
      body,
      timeout: DRAFT_TIMEOUT
    });
  }
  return buildCosPublicUrl(credential, key);
}

export async function uploadDraftToOss(
  pageId: string | number,
  html: string,
  css: string
): Promise<UploadDraftResult> {
  const credential = await getMaterialCredentialApi();
  const hash = md5(html + css);
  const baseKey = `${credential.dir}custom-page/${pageId}/draft-${hash}`;
  const htmlKey = `${baseKey}.html`;
  const cssKey = `${baseKey}.css`;

  const htmlUrl = await putObject(
    credential,
    htmlKey,
    new Blob([html], { type: 'text/html' }),
    'draft.html'
  );

  let cssUrl = '';
  if (css && css.trim()) {
    cssUrl = await putObject(
      credential,
      cssKey,
      new Blob([css], { type: 'text/css' }),
      'draft.css'
    );
  }
  return { htmlUrl, cssUrl };
}

export async function uploadDraftPreviewToOss(
  pageId: string | number,
  previewHtml: string
): Promise<string> {
  const credential = await getMaterialCredentialApi();
  const hash = md5(previewHtml);
  const htmlKey = `${credential.dir}custom-page/${pageId}/draft-preview-${hash}.html`;
  return putObject(
    credential,
    htmlKey,
    new Blob([previewHtml], { type: 'text/html' }),
    'draft-preview.html'
  );
}

export async function uploadPublishedHtmlToOss(
  pageId: string | number,
  fullHtml: string
): Promise<string> {
  const credential = await getMaterialCredentialApi(
    publishMaterialCredentialQuery
  );
  const htmlKey = `${credential.dir}custom-page/${pageId}/index.html`;
  return putObject(
    credential,
    htmlKey,
    new Blob([fullHtml], { type: 'text/html' }),
    'index.html'
  );
}

export async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch: ${url}`);
  return res.text();
}

export function extractHashFromPreviewUrl(url: string): string {
  const match = url.match(/draft-preview-([a-f0-9]{32})\.html$/i);
  return match ? match[1] : '';
}
