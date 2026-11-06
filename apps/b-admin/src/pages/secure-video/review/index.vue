<template>
  <div class="video-review-page">
    <secure-page-panel>
      <header class="review-header">
        <div>
          <span class="review-header__eyebrow">
            {{ t('video_review.eyebrow') }}
          </span>
          <h1>{{ t('video_review.title') }}</h1>
          <p>{{ t('video_review.description') }}</p>
        </div>
        <cuplayer-button v-if="hasAuth" type="operate" @click="refreshAll">
          ↻ {{ t('video_review.refresh') }}
        </cuplayer-button>
      </header>

      <section v-if="!hasAuth" class="review-login-required">
        <span class="review-login-required__icon" aria-hidden="true">Q</span>
        <span class="review-login-required__eyebrow">
          {{ t('video_review.eyebrow') }}
        </span>
        <h2>{{ t('home_page.login_required_title') }}</h2>
        <p>{{ t('home_page.login_required_desc') }}</p>
        <router-link class="review-login-required__action" :to="loginTarget">
          {{ t('common_nav.login') }}
          <span aria-hidden="true">→</span>
        </router-link>
      </section>

      <section
        v-else
        class="review-summary"
        :aria-label="t('video_review.summary_aria')"
      >
        <button
          v-for="card in summaryCards"
          :key="card.key"
          type="button"
          class="review-summary__card"
          :class="[
            `review-summary__card--${card.tone}`,
            { 'is-active': activeFilter === card.key }
          ]"
          @click="selectFilter(card.key)"
        >
          <span>{{ card.label }}</span>
          <strong>{{ card.count }}</strong>
          <small>{{ card.description }}</small>
        </button>
      </section>

      <section v-if="hasAuth" class="review-workspace">
        <div class="review-toolbar">
          <div class="review-tabs" role="tablist">
            <button
              v-for="tab in reviewTabs"
              :key="tab.key"
              type="button"
              role="tab"
              :aria-selected="activeFilter === tab.key ? 'true' : 'false'"
              :class="{ 'is-active': activeFilter === tab.key }"
              @click="selectFilter(tab.key)"
            >
              {{ tab.label }}
              <span>{{ tab.count }}</span>
            </button>
          </div>

          <div class="review-search">
            <input
              v-model="keyword"
              type="search"
              :placeholder="t('video_review.search_placeholder')"
              @keyup.enter="search"
            />
            <button type="button" @click="search">
              {{ t('video_review.search') }}
            </button>
          </div>
        </div>

        <div class="review-list">
          <div class="review-list__head" aria-hidden="true">
            <span>{{ t('video_review.col_video') }}</span>
            <span>{{ t('video_review.col_uploader') }}</span>
            <span>{{ t('video_review.col_submitted') }}</span>
            <span>{{ t('video_review.col_status') }}</span>
            <span>{{ t('video_review.col_reviewed') }}</span>
            <span>{{ t('video_review.col_actions') }}</span>
          </div>

          <div v-if="loading" class="review-state">
            <span class="review-state__spinner" aria-hidden="true"></span>
            <strong>{{ t('video_review.loading') }}</strong>
          </div>

          <div v-else-if="!videoList.length" class="review-state review-state--empty">
            <span class="review-state__empty-icon" aria-hidden="true">✓</span>
            <strong>{{ emptyTitle }}</strong>
            <p>{{ emptyDescription }}</p>
            <button type="button" @click="refreshAll">
              {{ t('video_review.refresh') }}
            </button>
          </div>

          <div v-else class="review-list__body">
            <article
              v-for="video in videoList"
              :key="video.video_pool_id"
              class="review-row"
              @click="openReview(video)"
            >
              <div class="review-video">
                <div class="review-video__cover">
                  <img
                    v-if="getVideoCover(video)"
                    :src="getVideoCover(video)"
                    :alt="video.title"
                    loading="lazy"
                  />
                  <span v-else aria-hidden="true">Q</span>
                </div>
                <div class="review-video__copy">
                  <strong>{{ video.title || t('video_review.untitled') }}</strong>
                  <small>
                    {{ getVideoId(video.video_pool_id) }} ·
                    {{ video.ext?.duration || '--:--' }}
                  </small>
                </div>
              </div>

              <div class="review-cell review-cell--uploader">
                <span class="review-cell__label">
                  {{ t('video_review.col_uploader') }}
                </span>
                <strong>{{ video.ext?.childusername || video.field1 || '--' }}</strong>
              </div>

              <div class="review-cell">
                <span class="review-cell__label">
                  {{ t('video_review.col_submitted') }}
                </span>
                <strong>{{ formatTime(video.ptime) }}</strong>
              </div>

              <div class="review-cell">
                <span class="review-cell__label">
                  {{ t('video_review.col_status') }}
                </span>
                <span
                  class="review-status"
                  :class="`review-status--${getReviewStatus(video).tone}`"
                >
                  {{ getReviewStatus(video).label }}
                </span>
              </div>

              <div class="review-cell review-cell--note">
                <span class="review-cell__label">
                  {{ t('video_review.col_reviewed') }}
                </span>
                <strong v-if="getReviewMeta(video).reviewedAt">
                  {{ formatReviewTime(getReviewMeta(video).reviewedAt) }}
                </strong>
                <strong v-else>--</strong>
                <small v-if="getReviewMeta(video).reason">
                  {{ getReviewMeta(video).reason }}
                </small>
              </div>

              <div class="review-actions" @click.stop>
                <button
                  type="button"
                  class="review-actions__primary"
                  @click="openReview(video)"
                >
                  {{
                    canReview(video)
                      ? t('video_review.review')
                      : t('video_review.view')
                  }}
                </button>
              </div>
            </article>
          </div>
        </div>

        <footer class="review-pagination">
          <span>
            {{
              t('video_review.total_items', {
                count: total
              })
            }}
          </span>
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="currentPage"
              :page-size.sync="pageSize"
              :total-record="total"
              :page-sizes="[10, 20, 50]"
              :layout="['prev', 'pager', 'next', 'sizes']"
              align="right"
              @currentChange="loadList"
              @pageSizeChange="handlePageSizeChange"
            />
          </plv-config-provider>
        </footer>
      </section>
    </secure-page-panel>

    <transition name="review-dialog">
      <div v-if="detailVisible && selectedVideo" class="review-dialog-root">
        <button
          type="button"
          class="review-dialog__backdrop"
          :aria-label="t('video_review.close')"
          @click="closeReview"
        ></button>
        <aside
          ref="dialogPanel"
          class="review-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-review-detail-title"
          tabindex="-1"
          @keydown.esc="closeReview"
        >
          <header class="review-dialog__head">
            <div>
              <span>{{ t('video_review.detail_eyebrow') }}</span>
              <h2 id="video-review-detail-title">
                {{ t('video_review.detail_title') }}
              </h2>
            </div>
            <button type="button" @click="closeReview">×</button>
          </header>

          <div class="review-dialog__body">
            <div class="review-dialog__preview">
              <video-preview-player
                v-if="selectedVideo"
                :video-id="selectedVideo.video_pool_id"
              />
              <img
                v-else-if="getVideoCover(selectedVideo)"
                :src="getVideoCover(selectedVideo)"
                :alt="selectedVideo.title"
              />
              <span v-else>{{ t('video_review.preview_unavailable') }}</span>
            </div>

            <div class="review-dialog__title-row">
              <div>
                <h3>{{ selectedVideo.title || t('video_review.untitled') }}</h3>
                <p>{{ getVideoId(selectedVideo.video_pool_id) }}</p>
              </div>
              <span
                class="review-status"
                :class="`review-status--${selectedStatus.tone}`"
              >
                {{ selectedStatus.label }}
              </span>
            </div>

            <dl class="review-dialog__facts">
              <div>
                <dt>{{ t('video_review.col_uploader') }}</dt>
                <dd>
                  {{
                    selectedVideo.ext?.childusername ||
                    selectedVideo.field1 ||
                    '--'
                  }}
                </dd>
              </div>
              <div>
                <dt>{{ t('video_review.col_submitted') }}</dt>
                <dd>{{ formatTime(selectedVideo.ptime) }}</dd>
              </div>
              <div>
                <dt>{{ t('video_review.duration') }}</dt>
                <dd>{{ selectedVideo.ext?.duration || '--:--' }}</dd>
              </div>
              <div>
                <dt>{{ t('video_review.file_size') }}</dt>
                <dd>{{ formatBytes(Number(selectedVideo.size)) }}</dd>
              </div>
            </dl>

            <div
              v-if="selectedReviewMeta.reason"
              class="review-dialog__history"
            >
              <strong>{{ t('video_review.previous_review') }}</strong>
              <p>{{ selectedReviewMeta.reason }}</p>
              <small v-if="selectedReviewMeta.reviewedAt">
                {{ formatReviewTime(selectedReviewMeta.reviewedAt) }}
              </small>
            </div>

            <div v-if="operationMode" class="review-dialog__operation">
              <div
                class="review-dialog__notice"
                :class="`review-dialog__notice--${operationMode}`"
              >
                <strong>
                  {{
                    t(
                      operationMode === 'approve'
                        ? 'video_review.approve_confirm_title'
                        : 'video_review.reject_confirm_title'
                    )
                  }}
                </strong>
                <p>
                  {{
                    t(
                      operationMode === 'approve'
                        ? 'video_review.approve_confirm_description'
                        : 'video_review.reject_confirm_description'
                    )
                  }}
                </p>
              </div>

              <label v-if="operationMode === 'reject'" class="review-reason">
                <span>{{ t('video_review.reject_reason') }}</span>
                <textarea
                  v-model="rejectReason"
                  maxlength="80"
                  :placeholder="t('video_review.reject_placeholder')"
                ></textarea>
                <small>{{ rejectReason.length }}/80</small>
              </label>

              <p v-if="operationError" class="review-operation-error" role="alert">
                {{ operationError }}
              </p>
            </div>
          </div>

          <footer class="review-dialog__footer">
            <template v-if="operationMode">
              <button
                type="button"
                class="review-dialog__cancel"
                :disabled="submitting"
                @click="cancelOperation"
              >
                {{ t('video_review.cancel') }}
              </button>
              <button
                type="button"
                class="review-dialog__confirm"
                :class="{ 'is-reject': operationMode === 'reject' }"
                :disabled="submitting"
                @click="submitReview"
              >
                {{
                  submitting
                    ? t('video_review.submitting')
                    : operationMode === 'approve'
                      ? t('video_review.confirm_approve')
                      : t('video_review.confirm_reject')
                }}
              </button>
            </template>
            <template v-else>
              <button
                type="button"
                class="review-dialog__cancel"
                @click="closeReview"
              >
                {{ t('video_review.close') }}
              </button>
              <template v-if="canReview(selectedVideo)">
                <button
                  type="button"
                  class="review-dialog__reject"
                  @click="startOperation('reject')"
                >
                  {{ t('video_review.reject') }}
                </button>
                <button
                  type="button"
                  class="review-dialog__confirm"
                  @click="startOperation('approve')"
                >
                  {{ t('video_review.approve') }}
                </button>
              </template>
            </template>
          </footer>
        </aside>
      </div>
    </transition>
  </div>
</template>

<script lang="ts" setup>
import {
  computed,
  nextTick,
  onMounted,
  ref,
  watch
} from 'vue';
import {
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { storeToRefs } from 'pinia';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { getVideoListApi, reviewVideoApi } from '@/apis/secure-video';
import type { GetVideoListItem, GetVideoListRes } from '@/types/secure-video';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import { formatBytes, formatTime } from '@/tools/formatBytes';
import { getVideoCover, getVideoId } from '@/tools/common';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';
import { useSystemSettingStore, Language } from '@/store/system-setting';
import { getStoredAuthToken } from '@/utils/auth-session';
import VideoPreviewPlayer from '@/pages/secure-video/components/video-preview-player.vue';

type ReviewFilter = 'pending' | 'reviewing' | 'approved' | 'rejected';
type ReviewOperation = 'approve' | 'reject';
type ReviewTone = 'pending' | 'reviewing' | 'approved' | 'rejected' | 'neutral';

interface ReviewMeta {
  action?: ReviewOperation;
  reason?: string;
  reviewedAt?: number;
}

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const systemSettingStore = useSystemSettingStore();
const { language: currentLanguage } = storeToRefs(systemSettingStore);
const hasAuth = ref(Boolean(getStoredAuthToken()));
const loginTarget = {
  path: '/',
  query: {
    from: 'site-a',
    auth: 'login',
    returnTo: '/secure/video-review'
  }
};

const INTL_LOCALES: Record<Language, string> = {
  [Language.ZH_CN]: 'zh-CN',
  [Language.ZH_TW]: 'zh-TW',
  [Language.EN_US]: 'en-US',
  [Language.ES_ES]: 'es-ES',
  [Language.JA_JP]: 'ja-JP',
  [Language.KO_KR]: 'ko-KR'
};

const activeFilter = ref<ReviewFilter>('pending');
const videoList = ref<GetVideoListItem[]>([]);
const currentPage = ref(1);
const pageSize = ref(10);
const total = ref(0);
const keyword = ref('');
const loading = ref(false);
const counts = ref<Record<ReviewFilter, number>>({
  pending: 0,
  reviewing: 0,
  approved: 0,
  rejected: 0
});
const detailVisible = ref(false);
const selectedVideo = ref<GetVideoListItem | null>(null);
const operationMode = ref<ReviewOperation | null>(null);
const rejectReason = ref('');
const operationError = ref('');
const submitting = ref(false);
const dialogPanel = ref<HTMLElement | null>(null);
let listRequestId = 0;

const filterStatuses: Record<ReviewFilter, number[]> = {
  pending: [50],
  reviewing: [52],
  approved: [60, 61],
  rejected: [51]
};

const filterCopy = computed<Record<ReviewFilter, {
  label: string;
  description: string;
  tone: string;
}>>(() => ({
  pending: {
    label: t('video_review.status_pending'),
    description: t('video_review.summary_pending'),
    tone: 'pending'
  },
  reviewing: {
    label: t('video_review.status_reviewing'),
    description: t('video_review.summary_reviewing'),
    tone: 'reviewing'
  },
  approved: {
    label: t('video_review.status_approved'),
    description: t('video_review.summary_approved'),
    tone: 'approved'
  },
  rejected: {
    label: t('video_review.status_rejected'),
    description: t('video_review.summary_rejected'),
    tone: 'rejected'
  }
}));

const summaryCards = computed(() =>
  (Object.keys(filterCopy.value) as ReviewFilter[]).map((key) => ({
    key,
    ...filterCopy.value[key],
    count: counts.value[key]
  }))
);

const reviewTabs = computed(() =>
  (Object.keys(filterCopy.value) as ReviewFilter[]).map((key) => ({
    key,
    label: filterCopy.value[key].label,
    count: counts.value[key]
  }))
);

const emptyTitle = computed(() =>
  keyword.value
    ? t('video_review.empty_search_title')
    : t('video_review.empty_title')
);
const emptyDescription = computed(() =>
  keyword.value
    ? t('video_review.empty_search_description')
    : t('video_review.empty_description')
);

const selectedStatus = computed(() =>
  selectedVideo.value
    ? getReviewStatus(selectedVideo.value)
    : { label: '', tone: 'neutral' as ReviewTone }
);
const selectedReviewMeta = computed(() =>
  selectedVideo.value ? getReviewMeta(selectedVideo.value) : {}
);
function getReviewMeta(video: GetVideoListItem): ReviewMeta {
  if (!video.field2) return {};
  try {
    const parsed = JSON.parse(video.field2);
    const review = parsed?.review;
    if (!review || typeof review !== 'object') return {};
    return {
      action:
        review.action === 'reject' || review.action === 'approve'
          ? review.action
          : undefined,
      reason: typeof review.reason === 'string' ? review.reason : '',
      reviewedAt: Number(review.reviewedAt) || undefined
    };
  } catch {
    return {};
  }
}

function getReviewStatus(video: GetVideoListItem): {
  label: string;
  tone: ReviewTone;
} {
  switch (Number(video.status)) {
    case 50:
      return {
        label: t('video_review.status_pending'),
        tone: 'pending'
      };
    case 52:
      return {
        label: t('video_review.status_reviewing'),
        tone: 'reviewing'
      };
    case 51:
      return {
        label: t('video_review.status_rejected'),
        tone: 'rejected'
      };
    case 60:
    case 61:
      return {
        label: t('video_review.status_approved'),
        tone: 'approved'
      };
    default:
      return {
        label: t(`video_status.m_${String(video.status)}`),
        tone: 'neutral'
      };
  }
}

function canReview(video: GetVideoListItem): boolean {
  return [50, 51, 52].includes(Number(video.status));
}

function formatReviewTime(timestamp?: number): string {
  if (!timestamp) return '--';
  return new Intl.DateTimeFormat(
    INTL_LOCALES[currentLanguage.value] || 'zh-CN',
    {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
    }
  ).format(new Date(timestamp));
}

function selectFilter(filter: ReviewFilter) {
  if (activeFilter.value === filter) return;
  activeFilter.value = filter;
  currentPage.value = 1;
  void loadList();
}

function search() {
  currentPage.value = 1;
  void loadList();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  currentPage.value = 1;
  void loadList();
}

async function fetchStatusPage(
  status: number,
  page = currentPage.value,
  size = pageSize.value
): Promise<GetVideoListRes> {
  return getVideoListApi({
    page,
    size,
    status,
    keyword: keyword.value.trim() || undefined
  });
}

async function loadList() {
  const requestId = ++listRequestId;
  loading.value = true;
  try {
    const statuses = filterStatuses[activeFilter.value];
    if (statuses.length === 1) {
      const result = await fetchStatusPage(statuses[0]);
      if (requestId !== listRequestId) return;
      videoList.value = result.list || [];
      total.value = result.total || 0;
      return;
    }
    const results = await Promise.all(
      statuses.map((status) =>
        fetchStatusPage(status, 1, currentPage.value * pageSize.value)
      )
    );
    if (requestId !== listRequestId) return;
    const merged = results
      .flatMap((result) => result.list || [])
      .sort((a, b) => Number(b.ptime || 0) - Number(a.ptime || 0));
    const start = (currentPage.value - 1) * pageSize.value;
    videoList.value = merged.slice(start, start + pageSize.value);
    total.value = results.reduce((sum, result) => sum + Number(result.total || 0), 0);
  } catch (error) {
    if (requestId !== listRequestId) return;
    videoList.value = [];
    total.value = 0;
    Toast.error(
      formatRequestErrorMessage(error, t('video_review.load_error'))
    );
  } finally {
    if (requestId === listRequestId) loading.value = false;
  }
}

async function loadCounts() {
  try {
    const entries = await Promise.all(
      (Object.keys(filterStatuses) as ReviewFilter[]).map(async (key) => {
        const results = await Promise.all(
          filterStatuses[key].map((status) =>
            getVideoListApi({ page: 1, size: 1, status })
          )
        );
        return [
          key,
          results.reduce(
            (sum, result) => sum + Number(result.total || 0),
            0
          )
        ] as const;
      })
    );
    counts.value = Object.fromEntries(entries) as Record<
      ReviewFilter,
      number
    >;
  } catch {
    counts.value = {
      pending: 0,
      reviewing: 0,
      approved: 0,
      rejected: 0
    };
  }
}

async function refreshAll() {
  await Promise.all([loadCounts(), loadList()]);
}

async function openReview(video: GetVideoListItem) {
  selectedVideo.value = video;
  operationMode.value = null;
  operationError.value = '';
  rejectReason.value = '';
  detailVisible.value = true;
  await nextTick();
  dialogPanel.value?.focus();
}

function closeReview() {
  detailVisible.value = false;
  operationMode.value = null;
  operationError.value = '';
  rejectReason.value = '';
}

function startOperation(operation: ReviewOperation) {
  operationMode.value = operation;
  operationError.value = '';
  rejectReason.value = '';
}

function cancelOperation() {
  operationMode.value = null;
  operationError.value = '';
}

async function submitReview() {
  if (!selectedVideo.value || !operationMode.value || submitting.value) return;
  if (operationMode.value === 'reject' && !rejectReason.value.trim()) {
    operationError.value = t('video_review.reject_required');
    return;
  }
  submitting.value = true;
  operationError.value = '';
  try {
    await reviewVideoApi({
      videoPoolId: selectedVideo.value.video_pool_id,
      action: operationMode.value,
      reason:
        operationMode.value === 'reject'
          ? rejectReason.value.trim()
          : undefined
    });
    Toast.success(
      t(
        operationMode.value === 'approve'
          ? 'video_review.approve_success'
          : 'video_review.reject_success'
      )
    );
    closeReview();
    await refreshAll();
  } catch (error) {
    operationError.value = formatRequestErrorMessage(
      error,
      t('video_review.operation_failed')
    );
  } finally {
    submitting.value = false;
  }
}

watch(keyword, () => {
  if (keyword.value) return;
  currentPage.value = 1;
  void loadList();
});

onMounted(() => {
  if (hasAuth.value) {
    void refreshAll();
  } else {
    loading.value = false;
  }
});
</script>

<style scoped lang="scss">
.video-review-page {
  display: flex;
  width: 100%;
  min-width: 0;
  height: 100%;
  flex-direction: column;
}

.video-review-page :deep(.secure-page-panel) {
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding-bottom: 30px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
  -webkit-overflow-scrolling: touch;
}

.review-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 26px 20px;
  border-bottom: 1px solid #E7F5F3;
  background:
    radial-gradient(circle at 92% 0%, rgb(20 184 166 / 10%), transparent 27%),
    linear-gradient(135deg, #F8FCFA, #FFFFFF 56%);
}

.review-header__eyebrow {
  display: block;
  margin-bottom: 7px;
  color: #0F766E;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

.review-header h1 {
  margin: 0;
  color: #172554;
  font-size: 25px;
  font-weight: 730;
  letter-spacing: -0.035em;
}

.review-header p {
  margin: 7px 0 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.65;
}

.review-login-required {
  display: flex;
  min-height: 430px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  margin: 18px 26px 26px;
  padding: 46px 28px;
  border: 1px solid #D7EAE5;
  border-radius: 18px;
  background:
    radial-gradient(circle at 88% 8%, rgb(37 99 235 / 9%), transparent 34%),
    radial-gradient(circle at 10% 92%, rgb(20 184 166 / 11%), transparent 34%),
    linear-gradient(145deg, #F8FCFB, #F2F7FC);
  text-align: center;
}

.review-login-required__icon {
  display: inline-flex;
  width: 54px;
  height: 54px;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  border-radius: 17px;
  background: linear-gradient(135deg, #0F766E, #2DAE9E);
  box-shadow: 0 14px 30px rgb(15 118 110 / 18%);
  color: #FFFFFF;
  font-size: 22px;
  font-weight: 800;
}

.review-login-required__eyebrow {
  color: #0F766E;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

.review-login-required h2 {
  margin: 9px 0 0;
  color: #172554;
  font-size: 24px;
}

.review-login-required p {
  max-width: 480px;
  margin: 10px 0 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.75;
}

.review-login-required__action {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 9px;
  margin-top: 20px;
  padding: 0 20px;
  border-radius: 11px;
  background: #0F766E;
  box-shadow: 0 10px 24px rgb(15 118 110 / 16%);
  color: #FFFFFF;
  font-size: 12px;
  font-weight: 680;
  text-decoration: none;
}

.review-login-required__action:hover {
  background: #115E59;
  color: #FFFFFF;
}

.review-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding: 20px 26px 0;
}

.review-summary__card {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 106px;
  flex-direction: column;
  align-items: flex-start;
  padding: 16px;
  overflow: hidden;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background: #FFFFFF;
  color: #475569;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    transform 160ms ease;
}

.review-summary__card::after {
  position: absolute;
  right: -18px;
  bottom: -24px;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background: var(--review-soft);
  content: '';
}

.review-summary__card:hover,
.review-summary__card.is-active {
  border-color: var(--review-color);
  box-shadow: 0 12px 28px rgb(15 118 110 / 9%);
  transform: translateY(-1px);
}

.review-summary__card span {
  font-size: 11px;
  font-weight: 650;
}

.review-summary__card strong {
  margin-top: 7px;
  color: var(--review-color);
  font-size: 27px;
  line-height: 1;
}

.review-summary__card small {
  margin-top: 7px;
  color: #94A3B8;
  font-size: 9.5px;
  line-height: 1.45;
}

.review-summary__card--pending {
  --review-color: #C2410C;
  --review-soft: #FFF1E7;
}

.review-summary__card--reviewing {
  --review-color: #2563EB;
  --review-soft: #EFF6FF;
}

.review-summary__card--approved {
  --review-color: #0F766E;
  --review-soft: #E7F5F3;
}

.review-summary__card--rejected {
  --review-color: #DC2626;
  --review-soft: #FEF2F2;
}

.review-workspace {
  min-width: 0;
  margin: 18px 26px 26px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  overflow: hidden;
}

.review-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 16px;
  border-bottom: 1px solid #E7F5F3;
  background: #FBFDFC;
}

.review-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.review-tabs::-webkit-scrollbar {
  display: none;
}

.review-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  min-height: 34px;
  padding: 0 11px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #64748B;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.review-tabs button span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 999px;
  background: #EEF2F1;
  font-size: 9px;
  box-sizing: border-box;
}

.review-tabs button.is-active {
  background: #FFFFFF;
  box-shadow: 0 3px 10px rgb(15 118 110 / 9%);
  color: #0F766E;
}

.review-tabs button.is-active span {
  background: #CCFBF1;
}

.review-search {
  display: flex;
  gap: 7px;
  flex: 0 0 min(300px, 42%);
}

.review-search input {
  width: 100%;
  min-width: 0;
  height: 34px;
  padding: 0 11px;
  border: 1px solid #DCEBE7;
  border-radius: 9px;
  background: #FFFFFF;
  color: #172554;
  font-family: inherit;
  font-size: 11.5px;
  outline: none;
}

.review-search input:focus {
  border-color: #14B8A6;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 8%);
}

.review-search button {
  flex: 0 0 auto;
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid #99F6E4;
  border-radius: 9px;
  background: #F0FDFA;
  color: #0F766E;
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.review-list {
  max-height: clamp(330px, calc(100dvh - 420px), 680px);
  min-height: 330px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.review-list__head,
.review-row {
  display: grid;
  grid-template-columns:
    minmax(240px, 1.7fr)
    minmax(86px, 0.55fr)
    minmax(112px, 0.68fr)
    minmax(90px, 0.55fr)
    minmax(150px, 1fr)
    minmax(126px, 0.68fr);
  align-items: center;
  gap: 14px;
  padding: 0 16px;
}

.review-list__head {
  position: sticky;
  z-index: 2;
  top: 0;
  min-height: 38px;
  border-bottom: 1px solid #EEF3F1;
  background: #F8FAFC;
  color: #94A3B8;
  font-size: 9.5px;
  font-weight: 680;
  letter-spacing: 0.04em;
}

.review-row {
  min-height: 82px;
  border-bottom: 1px solid #EEF3F1;
  transition: background-color 150ms ease;
  cursor: pointer;
}

.review-row:hover {
  background: #FBFDFC;
}

.review-video {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 11px;
}

.review-video__cover {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 76px;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 9px;
  background:
    linear-gradient(135deg, #DBE7E4, #F1F5F9);
  color: #0F766E;
  font-size: 19px;
  font-weight: 780;
}

.review-video__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.review-video__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 5px;
}

.review-video__copy strong {
  overflow: hidden;
  color: #172554;
  font-size: 12px;
  font-weight: 650;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-video__copy small {
  overflow: hidden;
  color: #94A3B8;
  font-size: 9.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-cell {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}

.review-cell strong {
  overflow: hidden;
  color: #475569;
  font-size: 10.5px;
  font-weight: 560;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-cell small {
  display: -webkit-box;
  overflow: hidden;
  color: #94A3B8;
  font-size: 9.5px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.review-cell__label {
  display: none;
  color: #94A3B8;
  font-size: 9px;
}

.review-status {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  justify-content: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 680;
  white-space: nowrap;
}

.review-status::before {
  width: 5px;
  height: 5px;
  margin-right: 5px;
  border-radius: 50%;
  background: currentcolor;
  content: '';
}

.review-status--pending {
  background: #FFF7ED;
  color: #C2410C;
}

.review-status--reviewing {
  background: #EFF6FF;
  color: #2563EB;
}

.review-status--approved {
  background: #ECFDF5;
  color: #0F766E;
}

.review-status--rejected {
  background: #FEF2F2;
  color: #DC2626;
}

.review-status--neutral {
  background: #F1F5F9;
  color: #64748B;
}

.review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.review-actions button {
  min-height: 30px;
  padding: 0 9px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 10px;
  font-weight: 620;
  cursor: pointer;
}

.review-actions__secondary {
  border: 1px solid #DCEBE7;
  background: #FFFFFF;
  color: #475569;
}

.review-actions__primary {
  border: 1px solid #0F766E;
  background: #0F766E;
  color: #FFFFFF;
}

.review-state {
  display: flex;
  min-height: 330px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 30px;
  color: #64748B;
  text-align: center;
}

.review-state strong {
  color: #475569;
  font-size: 13px;
}

.review-state p {
  max-width: 390px;
  margin: 0;
  color: #94A3B8;
  font-size: 10.5px;
  line-height: 1.65;
}

.review-state button {
  min-height: 32px;
  margin-top: 3px;
  padding: 0 12px;
  border: 1px solid #99F6E4;
  border-radius: 8px;
  background: #F0FDFA;
  color: #0F766E;
  font-family: inherit;
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
}

.review-state__spinner {
  width: 28px;
  height: 28px;
  border: 2px solid #CCFBF1;
  border-top-color: #0F766E;
  border-radius: 50%;
  animation: review-spin 700ms linear infinite;
}

.review-state__empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 15px;
  background: #E7F5F3;
  color: #0F766E;
  font-size: 18px;
  font-weight: 800;
}

@keyframes review-spin {
  to {
    transform: rotate(360deg);
  }
}

.review-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  min-height: 58px;
  padding: 8px 16px;
  border-top: 1px solid #EEF3F1;
}

.review-pagination > span {
  color: #94A3B8;
  font-size: 10px;
}

.review-dialog-root {
  position: fixed;
  z-index: 340;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 84px 24px 24px;
  box-sizing: border-box;
}

.review-dialog__backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: rgb(15 23 42 / 24%);
  backdrop-filter: blur(3px);
}

.review-dialog {
  position: relative;
  display: flex;
  width: min(620px, calc(100vw - 48px));
  max-height: calc(100dvh - 108px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #DCEBE7;
  border-radius: 22px;
  background: #FFFFFF;
  box-shadow: 0 30px 90px rgb(15 23 42 / 24%);
  outline: none;
}

.review-dialog__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 17px;
  border-bottom: 1px solid #E7F5F3;
}

.review-dialog__head span {
  display: block;
  margin-bottom: 5px;
  color: #0F766E;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.13em;
}

.review-dialog__head h2 {
  margin: 0;
  color: #172554;
  font-size: 21px;
  font-weight: 720;
}

.review-dialog__head button {
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid #DCEBE7;
  border-radius: 10px;
  background: #FFFFFF;
  color: #64748B;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.review-dialog__body {
  flex: 1;
  min-height: 0;
  padding: 18px 22px;
  overflow-y: auto;
}

.review-dialog__preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 14px;
  background:
    radial-gradient(circle at 50% 30%, rgb(20 184 166 / 12%), transparent 42%),
    #F1F5F9;
  color: #64748B;
  font-size: 12px;
}

.review-dialog__preview :deep(.video-preview-player),
.review-dialog__preview img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #0F172A;
}

.review-dialog__preview :deep(.video-preview-player) {
  border: 0;
}

.review-dialog__title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-top: 16px;
}

.review-dialog__title-row h3 {
  margin: 0;
  color: #172554;
  font-size: 16px;
  font-weight: 680;
  line-height: 1.5;
}

.review-dialog__title-row p {
  margin: 4px 0 0;
  color: #94A3B8;
  font-size: 10px;
}

.review-dialog__facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin: 16px 0 0;
}

.review-dialog__facts div {
  min-width: 0;
  padding: 10px 11px;
  border-radius: 10px;
  background: #F8FAFC;
}

.review-dialog__facts dt {
  color: #94A3B8;
  font-size: 9px;
}

.review-dialog__facts dd {
  overflow: hidden;
  margin: 5px 0 0;
  color: #475569;
  font-size: 10.5px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-dialog__history {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid #FECACA;
  border-radius: 11px;
  background: #FFF7F7;
}

.review-dialog__history strong {
  color: #B91C1C;
  font-size: 10px;
}

.review-dialog__history p {
  margin: 6px 0 0;
  color: #7F1D1D;
  font-size: 11px;
  line-height: 1.6;
}

.review-dialog__history small {
  display: block;
  margin-top: 6px;
  color: #B91C1C;
  font-size: 9px;
}

.review-dialog__operation {
  margin-top: 15px;
}

.review-dialog__notice {
  padding: 12px 14px;
  border-radius: 11px;
}

.review-dialog__notice--approve {
  border: 1px solid #A7F3D0;
  background: #ECFDF5;
}

.review-dialog__notice--reject {
  border: 1px solid #FECACA;
  background: #FFF7F7;
}

.review-dialog__notice strong {
  color: #172554;
  font-size: 11px;
}

.review-dialog__notice p {
  margin: 5px 0 0;
  color: #64748B;
  font-size: 10px;
  line-height: 1.6;
}

.review-reason {
  position: relative;
  display: flex;
  margin-top: 12px;
  flex-direction: column;
  gap: 7px;
}

.review-reason > span {
  color: #475569;
  font-size: 10px;
  font-weight: 650;
}

.review-reason textarea {
  min-height: 92px;
  padding: 11px 12px 22px;
  border: 1px solid #DCEBE7;
  border-radius: 10px;
  background: #F8FAFC;
  color: #172554;
  font-family: inherit;
  font-size: 11px;
  line-height: 1.6;
  outline: none;
  resize: vertical;
  box-sizing: border-box;
}

.review-reason textarea:focus {
  border-color: #14B8A6;
  background: #FFFFFF;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 8%);
}

.review-reason small {
  position: absolute;
  right: 10px;
  bottom: 8px;
  color: #94A3B8;
  font-size: 9px;
}

.review-operation-error {
  margin: 10px 0 0;
  padding: 9px 11px;
  border: 1px solid #FECACA;
  border-radius: 9px;
  background: #FFF7F7;
  color: #B91C1C;
  font-size: 10px;
}

.review-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 22px;
  border-top: 1px solid #E7F5F3;
  background: #FBFDFC;
}

.review-dialog__footer button {
  min-height: 38px;
  padding: 0 15px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.review-dialog__footer button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.review-dialog__cancel {
  border: 1px solid #DCEBE7;
  background: #FFFFFF;
  color: #475569;
}

.review-dialog__reject {
  border: 1px solid #FECACA;
  background: #FFF7F7;
  color: #DC2626;
}

.review-dialog__confirm {
  border: 1px solid #0F766E;
  background: #0F766E;
  color: #FFFFFF;
}

.review-dialog__confirm.is-reject {
  border-color: #DC2626;
  background: #DC2626;
}

.review-summary__card:focus-visible,
.review-tabs button:focus-visible,
.review-search input:focus-visible,
.review-search button:focus-visible,
.review-actions button:focus-visible,
.review-state button:focus-visible,
.review-dialog button:focus-visible,
.review-reason textarea:focus-visible {
  outline: 2px solid #0F766E;
  outline-offset: 2px;
}

.review-dialog-enter-active,
.review-dialog-leave-active {
  transition: opacity 180ms ease;
}

.review-dialog-enter-active .review-dialog,
.review-dialog-leave-active .review-dialog {
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.review-dialog-enter,
.review-dialog-leave-to {
  opacity: 0;
}

.review-dialog-enter .review-dialog,
.review-dialog-leave-to .review-dialog {
  transform: translateX(24px) scale(0.985);
}

@media (width <= 1100px) {
  .review-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .review-list__head,
  .review-row {
    grid-template-columns:
      minmax(210px, 1.6fr)
      minmax(108px, 0.7fr)
      minmax(88px, 0.55fr)
      minmax(140px, 0.95fr)
      minmax(120px, 0.7fr);
  }

  .review-list__head span:nth-child(2),
  .review-cell--uploader {
    display: none;
  }
}

@media (width <= 860px) {
  .review-header {
    padding: 20px 18px 17px;
  }

  .review-summary {
    padding: 16px 18px 0;
  }

  .review-workspace {
    margin: 16px 18px 20px;
  }

  .review-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .review-search {
    flex-basis: auto;
  }

  .review-list__head {
    display: none;
  }

  .review-list__body {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    padding: 14px;
  }

  .review-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    padding: 14px;
    border: 1px solid #E7F5F3;
    border-radius: 14px;
    background: #FFFFFF;
  }

  .review-video {
    grid-column: 1 / -1;
  }

  .review-cell--uploader {
    display: flex;
  }

  .review-cell__label {
    display: block;
  }

  .review-actions {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }

  .review-dialog-root {
    align-items: flex-end;
    justify-content: center;
    padding: 10px;
  }

  .review-dialog {
    width: 100%;
    max-height: calc(100dvh - 20px);
    border-radius: 18px;
  }

  .review-dialog-enter .review-dialog,
  .review-dialog-leave-to .review-dialog {
    transform: translateY(24px);
  }
}

@media (width <= 600px) {
  .review-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .review-summary__card {
    min-height: 96px;
    padding: 13px;
  }

  .review-list__body {
    grid-template-columns: 1fr;
    padding: 10px;
  }

  .review-pagination {
    align-items: flex-start;
    flex-direction: column;
  }

  .review-dialog__head,
  .review-dialog__body,
  .review-dialog__footer {
    padding-right: 16px;
    padding-left: 16px;
  }

  .review-dialog__facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .review-dialog__footer {
    flex-wrap: wrap;
  }

  .review-dialog__footer button {
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .review-summary__card,
  .review-row,
  .review-dialog-enter-active,
  .review-dialog-leave-active,
  .review-state__spinner {
    transition: none;
    animation: none;
  }
}
</style>
