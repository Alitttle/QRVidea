<template>
  <div class="content-page">
    <secure-page-panel>
      <page-section-header
        :title="trash ? t('nav_sidebar.recycle_bin') : t('nav_sidebar.video')"
      >
        <template #actions>
          <router-link
            v-if="!trash"
            class="content-primary"
            to="/secure/overview"
          >
            {{ t('content_page.add') }}
          </router-link>
          <router-link v-else class="content-link" to="/secure/video">
            {{ t('content_page.back') }}
          </router-link>
        </template>
      </page-section-header>
      <div v-if="!authToken" class="content-session" role="status">
        <p v-if="sessionExpired">{{ t('login_page.toast_session_expired') }}</p>
        <p v-else>{{ t('auth_modal.login_description') }} {{ t('auth_modal.trial_note') }}</p>
        <button type="button" class="content-primary" @click="signIn">
          {{ t('auth_modal.login_title') }}
        </button>
      </div>
      <template v-else>
      <p class="content-description">
        {{ t(trash ? 'content_page.trash_hint' : 'content_page.description') }}
      </p>
      <import-legacy-share v-if="!trash" @imported="refreshAfterImport" />
      <div class="content-toolbar">
        <form class="content-search" @submit.prevent="load(true)">
          <input
            v-model.trim="keyword"
            :aria-label="t('content_page.search')"
            :placeholder="t('content_page.search')"
            type="search"
          />
          <button type="submit">{{ t('content_page.search_button') }}</button>
        </form>
        <router-link
          class="content-link"
          :to="trash ? '/secure/video-trash-library' : '/secure/video-library'"
        >
          {{ t('content_page.video_tools') }}
        </router-link>
        <router-link v-if="!trash" class="content-link" to="/secure/material">
          {{ t('nav_sidebar.material') }}
        </router-link>
      </div>
      <div
        class="content-types"
        role="group"
        :aria-label="t('content_page.type')"
      >
        <button
          v-for="type in types"
          :key="type"
          type="button"
          :aria-pressed="selectedType === type"
          :class="{ selected: selectedType === type }"
          @click="selectedType = type"
        >
          {{ t('content_page.' + type) }}
        </button>
      </div>
      <p v-if="error" class="content-error" role="alert">
        {{ t('content_page.load_error') }}
        <button type="button" @click="load(true)">
          {{ t('content_page.retry') }}
        </button>
      </p>
      <div class="content-table" :aria-busy="loading">
        <table role="table">
          <thead>
            <tr>
              <th>{{ t('content_page.name') }}</th>
              <th>{{ t('content_page.type') }}</th>
              <th>{{ t('content_page.time') }}</th>
              <th>{{ t('content_page.size') }}</th>
              <th>{{ t('content_page.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in visibleRows" :key="row.source + ':' + row.id">
              <td class="content-name">
                <div class="content-name__body">
                  <content-thumbnail
                    :type="row.type"
                    :sources="trash ? undefined : row.thumbnail"
                  />
                  <span>{{ row.name }}</span>
                </div>
              </td>
              <td :data-label="t('content_page.type')">{{ t('content_page.' + row.type) }}</td>
              <td :data-label="t('content_page.time')">{{ formatDate(row.createdAt) }}</td>
              <td class="content-size" :data-label="t('content_page.size')">
                {{ formatSize(row.size) }}
              </td>
              <td data-mobile-wide>
                <div class="content-actions">
                  <template v-if="!trash">
                    <a
                      v-if="row.shareable"
                      :href="row.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {{ t('content_page.preview') }}
                    </a>
                    <button
                      v-if="row.shareable"
                      type="button"
                      @click="showQr(row)"
                    >
                      {{ t('content_page.qr') }}
                    </button>
                    <router-link
                      v-if="row.source === 'video'"
                      :to="'/secure/video/edit/' + row.id"
                    >
                      {{ t('content_page.manage') }}
                    </router-link>
                    <router-link
                      v-if="row.source === 'material'"
                      to="/secure/material"
                    >
                      {{ t('content_page.manage') }}
                    </router-link>
                    <button
                      v-if="row.source !== 'material'"
                      type="button"
                      :disabled="working"
                      @click="act(row, 'delete')"
                    >
                      {{ t('content_page.delete') }}
                    </button>
                  </template>
                  <template v-else>
                    <button
                      type="button"
                      :disabled="working"
                      @click="act(row, 'restore')"
                    >
                      {{ t('content_page.restore') }}
                    </button>
                    <button
                      type="button"
                      :disabled="working"
                      @click="act(row, 'purge')"
                    >
                      {{ t('content_page.purge') }}
                    </button>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <p
          v-if="!visibleRows.length && !loading && !error"
          class="content-empty"
        >
          {{ t(trash ? 'content_page.trash_empty' : 'content_page.empty') }}
        </p>
        <p v-if="loading" class="content-empty" role="status">
          {{ t('content_page.loading') }}
        </p>
      </div>
      <button
        v-if="hasMore && !error"
        class="content-more"
        type="button"
        :disabled="loading"
        @click="load(false)"
      >
        {{ t('content_page.more') }}
      </button>
      <plv-dialog
        v-model="qrVisible"
        :title="t('content_page.qr')"
        width="min(360px, calc(100vw - 32px))"
      >
        <div ref="qrHost" class="content-qr" />
        <button class="content-more" type="button" @click="downloadQr">
          {{ t('content_page.download_qr') }}
        </button>
      </plv-dialog>
      </template>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import QRCodeStyling from 'qr-code-styling';
import { Dialog as PlvDialog } from '@polyv/polyv-ui/lib-admin';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import { useI18n } from '@/intl/i18n';
import { useRouter } from '@/hooks/use-router';
import { useStoredAuthToken } from '@/hooks/use-stored-auth-token';
import { hasAuthSessionExpired } from '@/utils/auth-session';
import { openAuthEntry } from '@/utils/auth-entry';
import { getContentList, changeContent } from '@/apis/content';
import { getMaterialListApi } from '@/apis/material';
import {
  getVideoListApi,
  deleteVideoApi,
  restoreVideoApi,
  deleteVideosPermanentApi
} from '@/apis/secure-video';
import { getVideoCover, getViewLink } from '@/tools/common';
import { plvConfirm } from '@/tools/components';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import {
  getContentLinkQrUrl,
  getContentMediaUrl
} from '@/utils/overview-video-share';
import { getOwnerPreviewMp4 } from '@/pages/secure-video/utils/video-preview-access';
import ContentThumbnail from './content-thumbnail.vue';
import ImportLegacyShare from './import-legacy-share.vue';
import {
  contentRow,
  videoRow,
  materialRow,
  mergeContentRows,
  type ContentRow
} from './content-rows';

const props = withDefaults(defineProps<{ trash?: boolean }>(), {
  trash: false
});
const { t, currentLang } = useI18n();
const router = useRouter();
const authToken = useStoredAuthToken();
const sessionExpired = ref(hasAuthSessionExpired());
const types = ['all', 'video', 'image', 'link', 'audio', 'file'];
const selectedType = ref('all');
const keyword = ref('');
const rows = ref<ContentRow[]>([]);
const loading = ref(false);
const error = ref(false);
const working = ref(false);
const hasMore = ref(false);
let page = 0;
let version = 0;
const visibleRows = computed(() =>
  rows.value.filter(
    (row) => selectedType.value === 'all' || row.type === selectedType.value
  )
);

async function load(reset = true) {
  if (!authToken.value) return;
  const requestVersion = ++version;
  const nextPage = reset ? 1 : page + 1;
  loading.value = true;
  error.value = false;
  const base = location.href.split('#')[0];
  const requests: Promise<{ list: ContentRow[]; total: number }>[] = [
    getContentList({
      page: nextPage,
      keyword: keyword.value,
      trash: props.trash ? '1' : '0'
    }).then((data) => ({
      ...data,
      list: data.list.map((item) =>
        contentRow(item, base, getContentMediaUrl(item.id) + '/source')
      )
    })),
    getVideoListApi({
      page: nextPage,
      size: 25,
      keyword: keyword.value,
      ...(props.trash ? { status: -1 } : {})
    }).then((data) => ({
      ...data,
      list: data.list.map((item) =>
        videoRow(item, getViewLink(item.video_pool_id), {
          image: getVideoCover(item),
          video: getOwnerPreviewMp4([item], item.video_pool_id)
        })
      )
    }))
  ];
  if (!props.trash)
    for (const type of ['image', 'audio', 'pdf'] as const) {
      requests.push(
        getMaterialListApi({
          type,
          page: nextPage,
          pageSize: 25,
          keyword: keyword.value
        }).then((data) => ({ ...data, list: data.list.map(materialRow) }))
      );
    }
  const responses = await Promise.allSettled(requests);
  if (requestVersion !== version) return;
  error.value = responses.some((result) => result.status === 'rejected');
  const data = responses.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : []
  );
  rows.value = mergeContentRows([
    ...(reset ? [] : rows.value),
    ...data.flatMap((result) => result.list)
  ]);
  hasMore.value = data.some((result) => nextPage * 25 < result.total);
  page = nextPage;
  loading.value = false;
}

function formatDate(value: number) {
  return value
    ? new Date(value).toLocaleString(currentLang.value.replace('_', '-'))
    : '—';
}
function formatSize(value: number) {
  if (!value) return '—';
  const unit = Math.min(3, Math.floor(Math.log(value) / Math.log(1024)));
  return (
    (value / 1024 ** unit).toFixed(unit ? 1 : 0) +
    ' ' +
    ['B', 'KB', 'MB', 'GB'][unit]
  );
}
async function act(row: ContentRow, action: 'delete' | 'restore' | 'purge') {
  if (action !== 'restore') {
    try {
      await plvConfirm({ message: t('content_page.confirm_' + action) });
    } catch {
      return;
    }
  }
  working.value = true;
  try {
    if (row.source === 'content') await changeContent(row.id, action);
    else if (action === 'delete')
      await deleteVideoApi({
        isDeleteAll: false,
        videoPoolIdList: [row.id],
        cataid: ''
      });
    else if (action === 'restore')
      await restoreVideoApi({ isRecoverAll: false, videoPoolIdList: [row.id] });
    else
      await deleteVideosPermanentApi({
        isDeleteAll: false,
        videoPoolIdList: [row.id]
      });
    await load(true);
  } catch {
    error.value = true;
  } finally {
    working.value = false;
  }
}
const qrVisible = ref(false);
const qrHost = ref<HTMLElement | null>(null);
let qr: QRCodeStyling | undefined;
async function showQr(row: ContentRow) {
  qrVisible.value = true;
  await nextTick();
  if (!qrHost.value) return;
  qrHost.value.innerHTML = '';
  const isSavedLink = row.source === 'content' && row.type === 'link';
  const payload =
    row.source === 'content' ? row.url : appendQrcodeEntryParam(row.url);
  qr = new QRCodeStyling({
    width: 280,
    height: 280,
    data: isSavedLink ? getContentLinkQrUrl(row.id) : payload,
    margin: isSavedLink ? 34 : 10,
    qrOptions: { errorCorrectionLevel: 'M' }
  });
  qr.append(qrHost.value);
}
function downloadQr() {
  void qr?.download({ name: 'QRVidea-content', extension: 'png' });
}
function signIn() {
  openAuthEntry('login', router.currentRoute.fullPath);
}

function refreshAfterImport() {
  keyword.value = '';
  selectedType.value = 'all';
  void load(true);
}

watch(
  [() => props.trash, authToken],
  () => {
    ++version;
    rows.value = [];
    qrVisible.value = false;
    sessionExpired.value = hasAuthSessionExpired();
    selectedType.value = 'all';
    void load(true);
  },
  { immediate: true }
);
</script>

<style scoped lang="scss">
@use '../../styles/stacked-table';

.content-page {
  min-height: 100%;
}
.content-description {
  margin: 0 0 20px;
  color: #576b69;
  line-height: 1.6;
}
.content-session {
  color: #384e4b;
  line-height: 1.6;
}
.content-session button {
  min-height: 44px;
}
.content-toolbar,
.content-search,
.content-types,
.content-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
}
.content-toolbar {
  justify-content: space-between;
  margin-bottom: 18px;
}
.content-search {
  flex: 1;
}
.content-search input {
  width: min(340px, 100%);
  padding: 10px 12px;
  border: 1px solid #cbd5d3;
  border-radius: 6px;
}
.content-page button {
  cursor: pointer;
  font: inherit;
}
.content-primary {
  background: #0f766e;
  color: white;
  padding: 10px 16px;
  border-radius: 6px;
  text-decoration: none;
}
.content-link,
.content-actions a,
.content-actions button {
  color: #0f766e;
  font-size: 14px;
}
.content-actions button {
  border: 0;
  background: transparent;
  padding: 4px 0;
}
.content-types {
  margin-bottom: 18px;
  gap: 8px;
}
.content-types button,
.content-search button,
.content-more {
  padding: 9px 14px;
  background: white;
  border: 1px solid #cbd5d3;
  border-radius: 6px;
  color: #243b38;
}
.content-types .selected {
  background: #e6efed;
  border-color: #829b96;
}
.content-table {
  overflow-x: auto;
}
table {
  width: 100%;
  min-width: 780px;
  border-collapse: collapse;
  text-align: left;
}
th {
  font-size: 13px;
  font-weight: 500;
  color: #576b69;
  white-space: nowrap;
}
th,
td {
  padding: 16px 12px;
  border-bottom: 1px solid #e2e9e7;
}
td {
  font-size: 14px;
}
.content-name {
  min-width: 180px;
  max-width: 360px;
  overflow-wrap: anywhere;
}
.content-name__body {
  display: flex;
  align-items: center;
  gap: 12px;
}
.content-size {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.content-empty {
  padding: 40px 12px;
  color: #576b69;
  text-align: center;
}
.content-error {
  color: #a33120;
}
.content-more {
  display: block;
  margin: 20px auto;
}
.content-qr {
  display: flex;
  justify-content: center;
}
.content-qr :deep(canvas) {
  max-width: 100%;
  height: auto;
}
button:disabled {
  opacity: 0.55;
  cursor: wait;
}
@media (min-width: 761px) and (max-width: 1100px) {
  table {
    min-width: 620px;
  }
  th,
  td {
    padding-inline: 8px;
  }
}

@media (max-width: 760px) {
  .content-toolbar {
    align-items: stretch;
  }
  .content-search {
    flex-basis: 100%;
  }
  .content-search input {
    flex: 1;
    min-width: 0;
    width: 100px;
    font-size: 16px;
  }
  table {
    @include stacked-table.stacked-table;
  }
  .content-name {
    min-width: 0;
    max-width: none;
  }
  .content-actions {
    gap: 4px 14px;
  }
  .content-actions a,
  .content-actions button,
  .content-types button,
  .content-search button {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
  }
}
</style>
