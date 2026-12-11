<template>
  <section class="gen-studio" :aria-label="copy.title">
    <div class="gen-studio__tabs" role="tablist" :aria-label="copy.tabsLabel">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        class="gen-tab"
        :class="{ 'is-active': tab.id === activeType }"
        :aria-selected="tab.id === activeType ? 'true' : 'false'"
        @click="selectType(tab.id)"
      >
        <span
          class="gen-tab__dot"
          :class="`gen-tab__dot--${tab.id}`"
          aria-hidden="true"
        ></span>
        <span class="gen-tab__name">{{ tab.label }}</span>
      </button>
    </div>

    <div class="gen-studio__body">
      <div class="gen-studio__input">
        <div v-if="activeType === 'link'" class="gen-field">
          <label class="gen-field__label" for="gen-link-input">
            {{ copy.linkLabel }}
          </label>
          <input
            id="gen-link-input"
            v-model.trim="linkUrl"
            class="gen-input"
            type="url"
            autocomplete="off"
            :placeholder="copy.linkPlaceholder"
            @input="onLinkEdit"
            @keydown.enter.prevent="generate"
          />
          <p v-if="linkError" class="gen-field__error" role="alert">
            {{ linkError }}
          </p>
          <div class="gen-samples">
            <button
              v-for="sample in linkSamples"
              :key="sample"
              type="button"
              class="gen-chip"
              @click="applySample(sample)"
            >
              {{ sample }}
            </button>
          </div>
        </div>

        <div v-else class="gen-field">
          <div
            class="gen-drop"
            :class="{ 'is-over': dragOver, 'has-file': Boolean(picked) }"
            role="button"
            tabindex="0"
            @click="openPicker"
            @keydown.enter.prevent="openPicker"
            @keydown.space.prevent="openPicker"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="onDrop"
          >
            <input
              ref="fileInputRef"
              type="file"
              class="gen-file-input"
              tabindex="-1"
              :accept="acceptAttr"
              @change="onPick"
            />
            <div v-if="!picked" class="gen-drop__empty">
              <span class="gen-drop__icon" aria-hidden="true">+</span>
              <strong>{{ copy.dropTitle }}</strong>
              <small>{{ copy.dropHint }}</small>
            </div>
            <div v-else class="gen-drop__file">
              <div class="gen-preview">
                <img
                  v-if="activeType === 'image' && previewUrl"
                  :src="previewUrl"
                  :alt="picked.name"
                />
                <video
                  v-else-if="activeType === 'video' && previewUrl"
                  :src="previewUrl"
                  controls
                  preload="metadata"
                ></video>
                <audio
                  v-else-if="activeType === 'audio' && previewUrl"
                  :src="previewUrl"
                  controls
                ></audio>
                <span v-else class="gen-preview__doc" aria-hidden="true">
                  {{ fileKindLabel }}
                </span>
              </div>
              <div class="gen-meta">
                <strong>{{ picked.name }}</strong>
                <small>{{ formatBytes(picked.size) }} · {{ kindLabel }}</small>
                <button
                  type="button"
                  class="gen-link-btn"
                  @click.stop="clearFile"
                >
                  {{ copy.clearFile }}
                </button>
              </div>
            </div>
          </div>
          <p v-if="fileError" class="gen-field__error" role="alert">
            {{ fileError }}
          </p>
        </div>

        <div class="gen-options">
          <label class="gen-option">
            <span>{{ copy.sizeLabel }}</span>
            <select v-model="qrSize" class="gen-select" @change="renderQr">
              <option value="S">240px</option>
              <option value="M">360px</option>
            </select>
          </label>
          <div class="gen-actions">
            <button
              type="button"
              class="gen-button gen-button--primary"
              :disabled="busy || !canGenerate"
              @click="generate"
            >
              {{ busy ? copy.generating : copy.generate }}
            </button>
            <button
              type="button"
              class="gen-button"
              :disabled="!result"
              @click="reset"
            >
              {{ copy.clear }}
            </button>
          </div>
        </div>

        <div class="gen-style-picker" aria-labelledby="gen-style-title">
          <div class="gen-style-picker__head">
            <strong id="gen-style-title">预制模板</strong>
          </div>
          <div class="gen-style-list" role="radiogroup" aria-label="二维码样式">
            <button
              v-for="style in QR_STYLES"
              :key="style.id"
              type="button"
              class="gen-style-option"
              :class="{ 'is-active': style.id === qrStyleId }"
              :aria-pressed="style.id === qrStyleId"
              @click="selectQrStyle(style.id)"
            >
              <span
                class="gen-style-option__preview"
                :class="`is-${style.id}`"
                aria-hidden="true"
              >
                <span v-if="style.id === 'classic'">×</span>
                <span v-else class="gen-style-option__matrix"></span>
              </span>
              <small>{{ style.name }}</small>
            </button>
          </div>
        </div>
      </div>

      <div class="gen-studio__output">
        <div
          class="gen-qr"
          :class="[{ 'is-empty': !result }, `is-${qrStyleId}`]"
        >
          <div ref="qrHostRef" class="gen-qr__host"></div>
          <p v-if="!result" class="gen-qr__hint">{{ copy.qrHint }}</p>
        </div>
        <div v-if="result" class="gen-result">
          <p class="gen-result__payload">
            <span>{{ copy.payloadLabel }}</span>
            <code>{{ result.payloadPreview }}</code>
          </p>
          <p v-if="result.localOnly" class="gen-result__note">
            {{ copy.localNote }}
          </p>
          <router-link class="gen-chip" to="/secure/video">{{ t('content_page.saved_link') }}</router-link>
          <div class="gen-result__actions">
            <button type="button" class="gen-chip" @click="downloadQr('png')">
              {{ copy.downloadPng }}
            </button>
            <button type="button" class="gen-chip" @click="downloadQr('svg')">
              {{ copy.downloadSvg }}
            </button>
            <button
              v-if="result.pageHtml"
              type="button"
              class="gen-chip"
              @click="downloadPage"
            >
              {{ copy.downloadPage }}
            </button>
            <button type="button" class="gen-chip" @click="openPage">
              {{ copy.openPage }}
            </button>
            <button
              v-if="activeType !== 'link'"
              type="button"
              class="gen-chip"
              @click="downloadOriginal"
            >
              {{ copy.downloadOriginal }}
            </button>
            <button type="button" class="gen-chip" @click="copyPayload">
              {{ copy.copyPayload }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
<script lang="ts" setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue';
import QRCodeStyling from 'qr-code-styling';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { useHomeGenCopy } from '../home-gen-copy';
import { useI18n } from '@/intl/i18n';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';
import { ensureTrialSession } from '@/apis/auth';
import { ContentUploadError, saveContentLink, uploadContent } from '@/apis/content';
import { getContentLinkQrUrl } from '@/utils/overview-video-share';
import { getStoredAuthToken, hasAuthSessionExpired, hasTrialAuthSessionExpired } from '@/utils/auth-session';
import { openAuthEntry } from '@/utils/auth-entry';
import { useRouter } from '@/hooks/use-router';
import { useStoredAuthToken } from '@/hooks/use-stored-auth-token';

type GenType = 'link' | 'image' | 'video' | 'audio' | 'file';
type QrStyleId =
  | 'classic'
  | 'sunset'
  | 'botanical'
  | 'badge'
  | 'mono'
  | 'romance'
  | 'celebration';

type QrStyle = {
  id: QrStyleId;
  name: string;
  dots: string;
  corners: string;
  cornerDot: string;
  background: string;
};

interface GenResult {
  payload: string;
  payloadPreview: string;
  localOnly: boolean;
  pageHtml: string;
  embeddable: boolean;
}

const copy = useHomeGenCopy();
const { currentLang, t } = useI18n();
const router = useRouter();
const authToken = useStoredAuthToken();
const resumeAfterSignIn = ref(false);
let generation = 0;

const activeType = ref<GenType>('video');
const linkUrl = ref('');
const linkError = ref('');
const fileError = ref('');
const picked = ref<File | null>(null);
const previewUrl = ref('');
let objectUrl = '';
const dragOver = ref(false);
const busy = ref(false);
const qrSize = ref<'S' | 'M'>('M');
const qrStyleId = ref<QrStyleId>('classic');
const QR_STYLES: QrStyle[] = [
  {
    id: 'classic',
    name: '无样式',
    dots: '#000000',
    corners: '#000000',
    cornerDot: '#000000',
    background: '#FFFFFF'
  },
  {
    id: 'sunset',
    name: '暖阳',
    dots: '#B85B37',
    corners: '#7C2D12',
    cornerDot: '#E0A16F',
    background: '#FFF8F1'
  },
  {
    id: 'botanical',
    name: '森系',
    dots: '#3F6B5B',
    corners: '#254F41',
    cornerDot: '#B9D6C7',
    background: '#F7FBF7'
  },
  {
    id: 'badge',
    name: '徽章',
    dots: '#7C3AED',
    corners: '#4C1D95',
    cornerDot: '#EAB308',
    background: '#FBF7FF'
  },
  {
    id: 'mono',
    name: '黑白',
    dots: '#111827',
    corners: '#111827',
    cornerDot: '#4B5563',
    background: '#FFFFFF'
  },
  {
    id: 'romance',
    name: '浪漫',
    dots: '#BE185D',
    corners: '#831843',
    cornerDot: '#F9A8D4',
    background: '#FFF1F5'
  },
  {
    id: 'celebration',
    name: '庆典',
    dots: '#7E22CE',
    corners: '#581C87',
    cornerDot: '#F59E0B',
    background: '#FAF5FF'
  }
];
const qrHostRef = ref<HTMLElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const result = ref<GenResult | null>(null);
let videoShare: { file: File; token: string; upload: Promise<string>; request: AbortController } | undefined;
let linkSave: { url: string; token: string; promise: ReturnType<typeof saveContentLink> } | undefined;

/* 与服务端分享上传大小上限保持一致。 */
const HARD_LIMIT = 512 * 1024 * 1024;
/* 独立网页需要把文件内嵌成 base64，超过此体积就只保留原文件下载 */
const EMBED_LIMIT = 25 * 1024 * 1024;
const SIZE_PX: Record<'S' | 'M', number> = { S: 240, M: 360 };

const tabs = computed<Array<{ id: GenType; label: string }>>(() => [
  { id: 'video', label: copy.value.tabVideo },
  { id: 'image', label: copy.value.tabImage },
  { id: 'link', label: copy.value.tabLink },
  { id: 'audio', label: copy.value.tabAudio },
  { id: 'file', label: copy.value.tabFile }
]);

const ACCEPT: Record<GenType, string> = {
  link: '',
  image: 'image/*',
  video: 'video/*',
  audio: 'audio/*',
  file: ''
};
const acceptAttr = computed(() => ACCEPT[activeType.value]);

const appBase = () => window.location.origin + window.location.pathname;
const linkSamples = computed(() => [
  appBase() + '#/solutions/cases',
  appBase() + '#/solutions/qr-guide'
]);

const kindLabel = computed(
  () => tabs.value.find((item) => item.id === activeType.value)?.label || ''
);
const fileKindLabel = computed(() => {
  const name = picked.value ? picked.value.name : '';
  const ext = name.includes('.') ? name.split('.').pop() || '' : '';
  return ext.slice(0, 4).toUpperCase() || 'FILE';
});

const canGenerate = computed(() =>
  activeType.value === 'link' ? linkUrl.value.trim().length > 0 : Boolean(picked.value)
);

function formatBytes(value: number): string {
  if (!value) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const step = Math.min(units.length - 1, Math.floor(Math.log(value) / Math.log(1024)));
  const num = value / Math.pow(1024, step);
  return (num >= 100 ? Math.round(num) : num.toFixed(1)) + ' ' + units[step];
}

let qrPngBlob: Blob | null = null;
let qrSvgBlob: Blob | null = null;
let qrImageUrl = '';
let renderSequence = 0;

function currentQrStyle(): QrStyle {
  return (
    QR_STYLES.find((style) => style.id === qrStyleId.value) || QR_STYLES[0]
  );
}

function qrOptions(data: string, size: number) {
  const style = currentQrStyle();
  const isLink = activeType.value === 'link';
  return {
    width: size,
    height: size,
    margin: isLink ? Math.ceil(size * 0.12) : 8,
    data,
    dotsOptions: { type: 'rounded', color: style.dots },
    cornersSquareOptions: {
      type: 'extra-rounded',
      color: style.corners
    },
    cornersDotOptions: {
      type: 'dot',
      color: isLink ? style.corners : style.cornerDot
    },
    backgroundOptions: { color: style.background },
    qrOptions: { errorCorrectionLevel: 'M' }
  };
}

async function renderQr(): Promise<void> {
  const host = qrHostRef.value;
  if (!host) return;
  const sequence = ++renderSequence;
  const size = SIZE_PX[qrSize.value];

  try {
    const nextQr = new QRCodeStyling(
      qrOptions(result.value ? result.value.payload : appBase(), size)
    );
    const png = await nextQr.getRawData('png');
    const svg = await nextQr.getRawData('svg');
    if (!(png instanceof Blob) || !(svg instanceof Blob)) {
      throw new Error('二维码渲染失败');
    }
    const imageUrl = URL.createObjectURL(png);
    const image = new Image();
    image.alt = '';
    image.className = 'gen-qr-image';
    image.width = size;
    image.height = size;
    image.src = imageUrl;
    await image.decode();
    if (sequence !== renderSequence) {
      URL.revokeObjectURL(imageUrl);
      return;
    }
    host.replaceChildren(image);
    if (qrImageUrl) URL.revokeObjectURL(qrImageUrl);
    qrImageUrl = imageUrl;
    qrPngBlob = png;
    qrSvgBlob = svg;
  } catch {
    if (sequence === renderSequence) {
      Toast.error(formatRequestErrorMessage(null, undefined, currentLang.value));
    }
  }
}

function selectQrStyle(id: QrStyleId): void {
  qrStyleId.value = id;
  void renderQr();
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function pageShell(title: string, bodyHtml: string): string {
  return [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<title>' + escapeHtml(title) + '</title>',
    '<style>',
    'body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#F8FAFC;color:#172554;}',
    '.wrap{max-width:760px;margin:0 auto;padding:32px 20px 48px;}',
    'h1{font-size:20px;margin:0 0 6px;letter-spacing:-.02em;}',
    'p.meta{margin:0 0 20px;color:#64748B;font-size:13px;}',
    '.card{background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:18px;}',
    'img,video{max-width:100%;border-radius:10px;display:block;}',
    'audio{width:100%;}',
    'a.btn{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:999px;background:#064E3B;color:#fff;text-decoration:none;font-size:14px;}',
    '</style>',
    '</head>',
    '<body><div class="wrap">' + bodyHtml + '</div></body>',
    '</html>'
  ].join('\n');
}

function buildLinkPage(url: string): string {
  const safe = escapeHtml(url);
  return pageShell(
    copy.value.shareTitle,
    '<h1>' + safe + '</h1>' +
      '<p class="meta">QRVidea · ' + escapeHtml(kindLabel.value) + '</p>' +
      '<div class="card"><p>' + safe + '</p><a class="btn" href="' + safe + '" target="_blank" rel="noopener">' +
      escapeHtml(copy.value.openPage) + '</a></div>'
  );
}

function buildMediaPage(type: GenType, name: string, mime: string, source: string): string {
  const safeName = escapeHtml(name);
  let media = '';
  if (type === 'image') {
    media = '<img src="' + source + '" alt="' + safeName + '" />';
  } else if (type === 'video' || type === 'image') {
    media = '<video src="' + source + '" controls playsinline></video>';
  } else if (type === 'audio') {
    media = '<audio src="' + source + '" controls></audio>';
  } else {
    media =
      '<p>' + safeName + ' (' + escapeHtml(mime || 'file') + ')</p>' +
      '<a class="btn" href="' + source + '" download="' + safeName + '">' + escapeHtml(copy.value.downloadPage) + '</a>';
  }
  return pageShell(
    name,
    '<h1>' + safeName + '</h1>' +
      '<p class="meta">QRVidea · ' + escapeHtml(kindLabel.value) + ' · ' + escapeHtml(mime || '') + '</p>' +
      '<div class="card">' + media + '</div>'
  );
}

class SignInRequired extends Error {}
class TrialStartFailed extends Error {}

function expiredRegisteredSession(): boolean {
  return hasAuthSessionExpired() && !hasTrialAuthSessionExpired();
}

async function quickCreateToken(): Promise<string> {
  const token = getStoredAuthToken();
  if (token) return token;
  if (expiredRegisteredSession()) throw new SignInRequired();
  try {
    return await ensureTrialSession();
  } catch {
    throw new TrialStartFailed();
  }
}

async function withQuickCreateSession<T>(
  create: (token: string) => Promise<T>,
  isCurrent: () => boolean
): Promise<{ value: T; token: string } | undefined> {
  async function attempt(token: string) {
    if (!isCurrent() || getStoredAuthToken() !== token) return;
    return { value: await create(token), token };
  }

  const token = await quickCreateToken();
  try {
    return await attempt(token);
  } catch (error) {
    if (!isCurrent() || getStoredAuthToken()) throw error;
    if (expiredRegisteredSession()) throw new SignInRequired();
    if (!hasTrialAuthSessionExpired()) throw error;
    // The server rejected the guest credential. Recover using the same browser ID once.
    return attempt(await quickCreateToken());
  }
}

function uploadMessage(error: unknown): string {
  if (!(error instanceof ContentUploadError)) return copy.value.videoShareFailed;
  if (error.phase === 'storage') {
    return error.status
      ? `${copy.value.storageFailed} (HTTP ${error.status})`
      : copy.value.storageNetworkFailed;
  }
  const fallback = error.phase === 'prepare' ? copy.value.prepareFailed : copy.value.completeFailed;
  const message = formatRequestErrorMessage(error.cause, fallback, currentLang.value);
  return /^(?:Bad Request|Not Found|Service Unavailable|Internal server error)$/i.test(message)
    ? fallback
    : message;
}

async function createLinkResult(url: string, token: string): Promise<GenResult> {
  if (!linkSave || linkSave.url !== url || linkSave.token !== token) {
    linkSave = { url, token, promise: saveContentLink(url) };
  }
  const request = linkSave;
  try {
    const saved = await request.promise;
    const payload = getContentLinkQrUrl(saved.id);
    return {
      payload,
      payloadPreview: payload,
      localOnly: false,
      pageHtml: buildLinkPage(saved.url || url),
      embeddable: true
    };
  } catch (error) {
    if (linkSave === request) linkSave = undefined;
    throw error;
  }
}

async function createFileResult(type: GenType, file: File, token: string): Promise<GenResult> {
  if (!videoShare || videoShare.file !== file || videoShare.token !== token) {
    const request = new AbortController();
    videoShare = { file, token, request, upload: uploadContent(file, request.signal) };
  }
  const share = videoShare;
  try {
    const id = await share.upload;
    const dataUrl = file.size <= EMBED_LIMIT ? await readFile(file).catch(() => '') : '';
    const payload = appBase() + '#/tools/share/' + id;
    return {
      payload,
      payloadPreview: payload,
      localOnly: false,
      embeddable: Boolean(dataUrl),
      pageHtml: dataUrl ? buildMediaPage(type, file.name, file.type, dataUrl) : ''
    };
  } catch (error) {
    if (videoShare === share) videoShare = undefined;
    throw error;
  }
}

async function generate(): Promise<void> {
  if (busy.value) return;
  resumeAfterSignIn.value = false;
  linkError.value = '';
  fileError.value = '';
  const type = activeType.value;
  const url = linkUrl.value.trim();
  const file = picked.value;
  let create: (token: string) => Promise<GenResult>;
  if (type === 'link') {
    if (!url || !/^https?:\/\//i.test(url)) {
      if (url) linkError.value = copy.value.linkInvalid;
      result.value = null;
      void renderQr();
      return;
    }
    create = (token) => createLinkResult(url, token);
  } else {
    if (!file || !previewUrl.value) return;
    create = (token) => createFileResult(type, file, token);
  }

  const requestId = ++generation;
  const isCurrent = () => requestId === generation;
  const feedback = type === 'link' ? linkError : fileError;
  busy.value = true;
  try {
    const created = await withQuickCreateSession(create, isCurrent);
    if (!created || !isCurrent() || getStoredAuthToken() !== created.token) return;
    result.value = created.value;
    await nextTick();
    if (isCurrent()) await renderQr();
  } catch (error) {
    if (!isCurrent()) return;
    if (error instanceof SignInRequired) {
      feedback.value = t('login_page.toast_session_expired');
      resumeAfterSignIn.value = true;
      openAuthEntry('login', router.currentRoute.fullPath);
    } else if (error instanceof TrialStartFailed) {
      feedback.value = copy.value.trialStartFailed;
    } else {
      feedback.value = type === 'link'
        ? formatRequestErrorMessage(error, copy.value.prepareFailed, currentLang.value)
        : uploadMessage(error);
    }
  } finally {
    if (isCurrent()) busy.value = false;
  }
}

function stopGeneration(): void {
  generation++;
  busy.value = false;
  resumeAfterSignIn.value = false;
}

function onLinkEdit(): void {
  stopGeneration();
  result.value = null;
  linkError.value = '';
  void renderQr();
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function releasePreview(): void {
  if (videoShare) {
    videoShare.request.abort();
    videoShare = undefined;
  }
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    objectUrl = '';
  }
  previewUrl.value = '';
}

async function acceptFile(file: File | undefined | null): Promise<void> {
  if (!file) return;
  fileError.value = '';
  if (file.size > HARD_LIMIT) {
    fileError.value = copy.value.fileTooLarge;
    return;
  }
  stopGeneration();
  releasePreview();
  picked.value = file;
  result.value = null;
  /* 预览直接用对象 URL：不再把整个文件读成 base64，大文件也能秒开 */
  objectUrl = URL.createObjectURL(file);
  previewUrl.value = objectUrl;
  await generate();
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement;
  void acceptFile(input.files && input.files[0]);
  input.value = '';
}

function onDrop(event: DragEvent): void {
  dragOver.value = false;
  const file = event.dataTransfer && event.dataTransfer.files[0];
  void acceptFile(file);
}

function openPicker(): void {
  if (fileInputRef.value) fileInputRef.value.click();
}

function clearFile(): void {
  stopGeneration();
  picked.value = null;
  releasePreview();
  fileError.value = '';
  result.value = null;
  void renderQr();
}

function selectType(type: GenType): void {
  if (activeType.value === type) return;
  stopGeneration();
  activeType.value = type;
  linkError.value = '';
  fileError.value = '';
  picked.value = null;
  releasePreview();
  result.value = null;
  if (type === 'link' && linkUrl.value.trim()) {
    void generate();
  } else {
    void renderQr();
  }
}

function applySample(url: string): void {
  linkUrl.value = url;
  onLinkEdit();
  void generate();
}

function reset(): void {
  linkUrl.value = '';
  clearFile();
}

watch([authToken, busy], ([token, generating]) => {
  if (token && !generating && resumeAfterSignIn.value) void generate();
});

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function downloadQr(kind: 'png' | 'svg'): Promise<void> {
  const blob = kind === 'png' ? qrPngBlob : qrSvgBlob;
  if (!blob || !result.value) return;
  try {
    triggerDownload(blob, 'qrvidea-' + activeType.value + '.' + kind);
  } catch {
    Toast.error(formatRequestErrorMessage(null, undefined, currentLang.value));
  }
}

function downloadPage(): void {
  if (!result.value || !result.value.pageHtml) return;
  const blob = new Blob([result.value.pageHtml], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, 'qrvidea-share-' + activeType.value + '.html');
}

function openPage(): void {
  if (!result.value) return;
  if (result.value.pageHtml) {
    const blob = new Blob([result.value.pageHtml], {
      type: 'text/html;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  /* 没有内嵌网页时，直接打开本机预览路由 */
  window.open(result.value.payload, '_blank', 'noopener');
}

function downloadOriginal(): void {
  if (!picked.value) return;
  triggerDownload(picked.value, picked.value.name);
}

async function copyPayload(): Promise<void> {
  if (!result.value) return;
  try {
    await navigator.clipboard.writeText(result.value.payload);
    Toast.success(copy.value.copied);
  } catch {
    const area = document.createElement('textarea');
    area.value = result.value.payload;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    Toast.success(copy.value.copied);
  }
}

onMounted(() => {
  nextTick(() => {
    void renderQr();
  });
});

onBeforeUnmount(() => {
  stopGeneration();
  releasePreview();
  if (qrImageUrl) URL.revokeObjectURL(qrImageUrl);
});
</script>

<style scoped lang="scss">
.gen-studio {
  width: 100%;
  max-width: 1060px;
  margin: 10px auto 0;
  padding: 18px;
  border: 1px solid rgb(255 255 255 / 62%);
  border-radius: 22px;
  background: rgb(255 255 255 / 88%);
  box-shadow: 0 26px 60px rgb(23 37 84 / 10%);
  backdrop-filter: blur(10px);
  text-align: left;
}

.gen-studio__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  background: #f8fafc;
}

.gen-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #475569;
  font-family: inherit;
  font-size: 13px;
  font-weight: 620;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.gen-tab:hover {
  background: #ffffff;
  color: #172554;
}

.gen-tab:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.gen-tab.is-active {
  background: #172554;
  color: #ffffff;
}

.gen-tab__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #0f766e;
}

.gen-tab.is-active .gen-tab__dot {
  background: #f97316;
}

.gen-studio__body {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  gap: 18px;
  margin-top: 16px;
}

.gen-field__label {
  display: block;
  margin-bottom: 8px;
  color: #172554;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.gen-input {
  width: 100%;
  height: 46px;
  padding: 0 14px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  color: #172554;
  font-family: inherit;
  font-size: 14px;
  transition: border-color 160ms ease;
}

.gen-input:focus {
  border-color: #0f766e;
  outline: none;
}

.gen-field__error {
  margin: 8px 0 0;
  color: #dc2626;
  font-size: 12px;
}

.gen-samples {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.gen-drop {
  position: relative;
  display: flex;
  min-height: 168px;
  align-items: center;
  justify-content: center;
  padding: 14px;
  border: 1.5px dashed #cbd5e1;
  border-radius: 14px;
  background: #f8fafc;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background-color 160ms ease;
}

.gen-drop:hover,
.gen-drop.is-over {
  border-color: #0f766e;
  background: #e7f5f3;
}

.gen-drop:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.gen-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.gen-drop__empty {
  display: grid;
  gap: 6px;
  justify-items: center;
  text-align: center;
}

.gen-drop__icon {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #e7f5f3;
  color: #0f766e;
  font-size: 18px;
  font-weight: 700;
}

.gen-drop__empty strong {
  color: #172554;
  font-size: 14px;
}

.gen-drop__empty small {
  color: #64748b;
  font-size: 12px;
}

.gen-drop__file {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 14px;
}

.gen-preview {
  display: flex;
  width: 108px;
  height: 82px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
}

.gen-preview img,
.gen-preview video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gen-preview audio {
  width: 100%;
}

.gen-preview__doc {
  color: #0f766e;
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.06em;
}

.gen-meta {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.gen-meta strong {
  overflow: hidden;
  color: #172554;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gen-meta small {
  color: #64748b;
  font-size: 11.5px;
}

.gen-link-btn {
  justify-self: start;
  padding: 0;
  border: 0;
  background: transparent;
  color: #c2410c;
  font-family: inherit;
  font-size: 12px;
  font-weight: 620;
  cursor: pointer;
  text-decoration: underline;
}

.gen-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}

.gen-option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #475569;
  font-size: 12px;
}

.gen-select {
  height: 34px;
  padding: 0 10px;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #ffffff;
  color: #172554;
  font-family: inherit;
  font-size: 12px;
}

.gen-actions {
  display: flex;
  gap: 10px;
}

.gen-button {
  min-height: 40px;
  padding: 0 18px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #ffffff;
  color: #172554;
  font-family: inherit;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease;
}

.gen-button:hover:not(:disabled) {
  border-color: #0f766e;
  color: #0f766e;
}

.gen-button:disabled {
  color: #94a3b8;
  cursor: not-allowed;
}

.gen-button--primary,
.gen-button--primary:hover:not(:disabled) {
  border-color: #c2410c;
  background: #c2410c;
  color: #ffffff;
}

.gen-button--primary:hover:not(:disabled) {
  background: #9a3412;
}

.gen-chip {
  padding: 7px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #ffffff;
  color: #475569;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    color 160ms ease;
}

.gen-chip:hover {
  border-color: #0f766e;
  color: #0f766e;
}

.gen-studio__output {
  display: grid;
  gap: 12px;
  align-content: start;
}

.gen-style-picker {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
}

.gen-style-picker__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.gen-style-picker__head strong {
  color: #202724;
  font-size: 13px;
}

.gen-style-picker__head span {
  color: #64748b;
  font-size: 11.5px;
}

.gen-style-list {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 64px;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 7px;
  scrollbar-width: thin;
}

.gen-style-option {
  display: grid;
  gap: 6px;
  justify-items: center;
  padding: 5px 5px 6px;
  border: 1px solid transparent;
  border-radius: 11px;
  background: transparent;
  color: #64748b;
  font-family: inherit;
  cursor: pointer;
}

.gen-style-option:hover,
.gen-style-option.is-active {
  border-color: #064e3b;
  background: #f3f6f2;
  color: #064e3b;
}

.gen-style-option:focus-visible {
  outline: 2px solid #b85b37;
  outline-offset: 2px;
}

.gen-style-option__preview {
  position: relative;
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  overflow: hidden;
  border: 1px solid #d9ded9;
  border-radius: 7px;
  background: #fff;
  color: #202724;
}

.gen-style-option__preview > span:first-child {
  font-size: 30px;
  font-weight: 300;
}

.gen-style-option__matrix {
  width: 34px;
  height: 34px;
  border: 4px solid currentcolor;
  background:
    repeating-conic-gradient(currentcolor 0 25%, transparent 0 50%) 0 0 / 8px
      8px;
  box-shadow: inset 0 0 0 4px #fff;
}

.gen-style-option__preview.is-sunset {
  border-color: #e8a071;
  background: #fff8f1;
  color: #b85b37;
}

.gen-style-option__preview.is-botanical {
  border-color: #9dc6b2;
  background: #f7fbf7;
  color: #3f6b5b;
}

.gen-style-option__preview.is-badge {
  border: 2px solid #7c3aed;
  background: #fbf7ff;
  color: #7c3aed;
}

.gen-style-option__preview.is-mono {
  color: #111827;
}

.gen-style-option__preview.is-romance {
  border-color: #f9a8d4;
  background: #fff1f5;
  color: #be185d;
}

.gen-style-option__preview.is-celebration {
  border-color: #d8b4fe;
  background: #faf5ff;
  color: #7e22ce;
}

.gen-style-option small {
  max-width: 58px;
  overflow: hidden;
  font-size: 10.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gen-qr {
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    box-shadow 180ms ease;
}

.gen-qr.is-sunset {
  border-color: #e8a071;
  background: #fff8f1;
  box-shadow: inset 0 0 0 5px #fff;
}

.gen-qr.is-botanical {
  border-color: #9dc6b2;
  background: #f7fbf7;
  box-shadow: inset 0 0 0 5px #fff;
}

.gen-qr.is-badge {
  border: 2px solid #7c3aed;
  background: #fbf7ff;
  box-shadow: inset 0 0 0 5px #fff;
}

.gen-qr.is-romance {
  border-color: #f9a8d4;
  background: #fff1f5;
  box-shadow: inset 0 0 0 5px #fff;
}

.gen-qr.is-celebration {
  border-color: #d8b4fe;
  background: #faf5ff;
  box-shadow: inset 0 0 0 5px #fff;
}

.gen-qr {
  display: grid;
  place-items: center;
  min-height: 260px;
  padding: 16px;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  background: #ffffff;
}

.gen-qr__host {
  position: relative;
  display: grid;
  place-items: center;
}

.gen-qr__host :deep(.gen-qr-image) {
  display: block;
  max-width: 100%;
  height: auto;
  object-fit: contain;
}

.gen-qr__hint {
  margin: 10px 0 0;
  color: #94a3b8;
  font-size: 12px;
  text-align: center;
}

.gen-result {
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #fff7ed;
}

.gen-result__payload {
  display: grid;
  gap: 4px;
  margin: 0;
}

.gen-result__payload span {
  color: #c2410c;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.gen-result__payload code {
  overflow: hidden;
  color: #475569;
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gen-result__note {
  margin: 0;
  color: #9a3412;
  font-size: 11.5px;
  line-height: 1.6;
}

.gen-result__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

@media (width <= 960px) {
  .gen-studio__body,
  .gen-studio__output,
  .gen-qr,
  .gen-qr__host,
  .gen-result,
  .gen-result__payload {
    grid-template-columns: minmax(0, 1fr);
  }

  .gen-studio {
    min-width: 0;
    padding: 14px;
  }

  .gen-qr__host {
    width: 100%;
  }

  .gen-style-list {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  }

  .gen-actions {
    flex-wrap: wrap;
  }

  .gen-chip {
    max-width: 100%;
    overflow-wrap: anywhere;
  }
}

@media (width <= 560px) {
  .gen-input {
    font-size: 16px;
  }

  .gen-button {
    min-height: 44px;
  }

  .gen-style-list {
    grid-auto-flow: column;
    grid-template-columns: none;
    grid-auto-columns: minmax(64px, 1fr);
  }

  .gen-qr {
    min-height: 0;
    padding: 12px;
  }
}
</style>
