<template>
  <details class="legacy-import">
    <summary>{{ t('content_page.legacy_import') }}</summary>
    <p id="legacy-share-hint">{{ t('content_page.legacy_hint') }}</p>
    <form class="legacy-import__form" @submit.prevent="importShare">
      <label>
        {{ t('content_page.legacy_url') }}
        <input
          v-model.trim="shareUrl"
          type="text"
          inputmode="url"
          maxlength="2048"
          autocomplete="off"
          spellcheck="false"
          aria-describedby="legacy-share-hint"
          :disabled="busy"
          required
        />
      </label>
      <button type="submit" :disabled="!shareUrl || busy">
        {{
          t(
            busy
              ? 'content_page.legacy_importing'
              : 'content_page.legacy_submit'
          )
        }}
      </button>
    </form>
    <p v-if="error" class="legacy-import__error" role="alert">{{ error }}</p>
    <p v-if="saved" role="status">{{ t('content_page.legacy_saved') }}</p>
  </details>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { ContentUploadError, uploadContent } from '@/apis/content';
import { useI18n } from '@/intl/i18n';
import { useStoredAuthToken } from '@/hooks/use-stored-auth-token';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';
import { useUserInfoStore } from '@/store/user-info';
import { getStoredAuthToken } from '@/utils/auth-session';
import { parseLegacyShareId } from '@/utils/legacy-share-id';
import { readShareRecord } from '@/utils/local-share-store';
import { readSharedMedia } from '@/utils/overview-video-share';

const emit = defineEmits<{ (event: 'imported'): void }>();
const { t, currentLang } = useI18n();
const authToken = useStoredAuthToken();
const userInfoStore = useUserInfoStore();
const shareUrl = ref('');
const error = ref('');
const saved = ref(false);
const busy = ref(false);
let request: AbortController | undefined;

function assertSize(size: number) {
  const user = userInfoStore.userInfo;
  const trial = user?.status === 'TRIAL' && user.note === 'QRVEO_FREE_TRIAL';
  const maxBytes = (trial ? 100 : 512) * 1024 ** 2;
  if (!Number.isSafeInteger(size) || size < 1 || size > maxBytes) {
    const fallback = t('content_page.legacy_invalid_size');
    throw new Error(
      trial
        ? formatRequestErrorMessage(
            { code: 'TRIAL_FILE_LIMIT' },
            fallback,
            currentLang.value
          )
        : fallback
    );
  }
}

async function readLegacyFile(
  id: string,
  signal: AbortSignal
): Promise<File | null> {
  if (id.startsWith('sh')) {
    const record = await readShareRecord(id);
    if (!record) return null;
    assertSize(record.blob.size);
    return new File([record.blob], record.name, {
      type: record.mime || record.blob.type
    });
  }

  const record = await readSharedMedia(id, signal);
  if (!record) return null;
  assertSize(record.size);
  const response = await fetch(record.url, { credentials: 'omit', signal });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  if (blob.size !== record.size) return null;
  return new File([blob], record.name, { type: blob.type });
}

async function importShare() {
  if (busy.value) return;
  const token = getStoredAuthToken();
  if (!token) return;
  const id = parseLegacyShareId(shareUrl.value, location.origin);
  saved.value = false;
  error.value = '';
  if (!id) {
    error.value = t('content_page.legacy_invalid');
    return;
  }

  const operation = new AbortController();
  request = operation;
  busy.value = true;
  try {
    const file = await readLegacyFile(id, operation.signal);
    if (operation.signal.aborted || getStoredAuthToken() !== token) return;
    if (!file) {
      error.value = t('content_page.legacy_unavailable');
      return;
    }
    await uploadContent(file, operation.signal);
    if (operation.signal.aborted || getStoredAuthToken() !== token) return;
    shareUrl.value = '';
    saved.value = true;
    emit('imported');
  } catch (failure) {
    if (!operation.signal.aborted && getStoredAuthToken() === token) {
      const fallback = t('content_page.legacy_save_error');
      const cause =
        failure instanceof ContentUploadError ? failure.cause : failure;
      const message = formatRequestErrorMessage(
        cause,
        fallback,
        currentLang.value
      );
      error.value =
        failure instanceof ContentUploadError && failure.status
          ? `${fallback} (HTTP ${failure.status})`
          : message;
    }
  } finally {
    if (request === operation) {
      request = undefined;
      busy.value = false;
    }
  }
}

watch(authToken, () => {
  request?.abort();
  request = undefined;
  busy.value = false;
  shareUrl.value = '';
  error.value = '';
  saved.value = false;
});
onBeforeUnmount(() => request?.abort());
</script>

<style scoped lang="scss">
.legacy-import {
  padding: 0 14px;
  margin: 0 0 18px;
  border: 1px solid #cbd5d3;
  border-radius: 8px;
  color: #234945;
}
.legacy-import summary {
  min-height: 44px;
  padding-block: 11px;
  cursor: pointer;
  font-weight: 600;
}
.legacy-import p {
  margin: 0 0 12px;
}
.legacy-import__form {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 14px;
}
.legacy-import__form label {
  display: grid;
  flex: 1 1 280px;
  gap: 4px;
  min-width: 0;
}
.legacy-import__form input,
.legacy-import__form button {
  min-height: 44px;
  border: 1px solid #cbd5d3;
  border-radius: 6px;
  padding: 7px 12px;
  font: inherit;
}
.legacy-import__form button {
  border-color: #0f766e;
  background: #0f766e;
  color: white;
  cursor: pointer;
}
.legacy-import__form button:disabled {
  opacity: 0.55;
  cursor: default;
}
.legacy-import__error {
  color: #a61b1b;
}
</style>
