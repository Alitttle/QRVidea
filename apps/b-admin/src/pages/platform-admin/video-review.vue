<template>
  <section class="platform-review">
    <header class="platform-page-head">
      <div>
        <span>CONTENT GOVERNANCE</span>
        <h1>内容审核</h1>
        <p>查看正式账号和免注册试用提交的内容，并处理视频发布审核。</p>
      </div>
      <button
        v-if="!showQuickCreate"
        class="pa-btn"
        type="button"
        :disabled="loading"
        @click="loadList"
      >
        {{ loading ? '刷新中…' : '刷新队列' }}
      </button>
    </header>

    <nav class="platform-review__sources" aria-label="内容来源">
      <router-link
        class="pa-btn"
        :class="{ 'pa-btn--primary': !showQuickCreate }"
        :aria-current="!showQuickCreate ? 'page' : undefined"
        to="/platform-admin/video-review"
      >
        视频队列
      </router-link>
      <router-link
        class="pa-btn"
        :class="{ 'pa-btn--primary': showQuickCreate }"
        :aria-current="showQuickCreate ? 'page' : undefined"
        :to="{
          path: '/platform-admin/video-review',
          query: { source: 'quick-create' }
        }"
      >
        快速创建
      </router-link>
    </nav>

    <div v-if="!showQuickCreate && errorText" class="platform-error" role="alert">
      {{ errorText }}
    </div>

    <div v-if="!showQuickCreate" class="platform-review__summary">
      <button
        v-for="item in filterItems"
        :key="item.value"
        type="button"
        :class="[
          `platform-summary platform-summary--${item.value}`,
          { 'is-active': filter === item.value }
        ]"
        @click="selectFilter(item.value)"
      >
        <span>{{ item.label }}</span>
        <strong>{{ counts[item.value] || 0 }}</strong>
        <small>{{ item.description }}</small>
      </button>
    </div>

    <article v-if="!showQuickCreate" class="platform-review__panel">
      <div class="platform-review__toolbar">
        <div class="platform-review__tabs">
          <button
            v-for="item in filterItems.slice(0, 5)"
            :key="item.value"
            type="button"
            :class="{ 'is-active': filter === item.value }"
            @click="selectFilter(item.value)"
          >
            {{ item.label }}
            <span>{{ counts[item.value] || 0 }}</span>
          </button>
        </div>
        <form @submit.prevent="search">
          <input
            v-model.trim="keyword"
            type="search"
            placeholder="搜索视频标题、视频ID或账号ID"
          />
          <button type="submit">搜索</button>
        </form>
      </div>

      <div class="platform-review__table">
        <div class="platform-review__head" aria-hidden="true">
          <span>视频</span>
          <span>商家 / 上传者</span>
          <span>提交时间</span>
          <span>审核状态</span>
          <span>最近审核</span>
          <span>操作</span>
        </div>

        <div v-if="loading" class="platform-review__state">
          <span class="platform-review__spinner"></span>
          <strong>正在加载审核队列…</strong>
        </div>
        <div v-else-if="!list.length" class="platform-review__state">
          <span class="platform-review__empty-mark">✓</span>
          <strong>当前筛选下没有视频</strong>
          <p>可切换上方状态，或稍后刷新审核队列。</p>
        </div>

        <template v-else>
          <button
            v-for="video in list"
            :key="video.videoPoolId"
            type="button"
            class="platform-review-row"
            @click="openDetail(video)"
          >
            <span class="platform-video">
              <span class="platform-video__cover">
                <img
                  v-if="video.coverUrl"
                  :src="video.coverUrl"
                  :alt="video.title"
                />
                <i v-else>QR</i>
              </span>
              <span class="platform-video__copy">
                <strong>{{ video.title }}</strong>
                <small>{{ shortVideoId(video.videoPoolId) }} · {{ video.duration }}</small>
              </span>
            </span>
            <span class="platform-review-cell" data-label="商家 / 上传者">
              <strong>{{ video.accountName }}</strong>
              <small>{{ video.uploader }}</small>
            </span>
            <span class="platform-review-cell" data-label="提交时间">
              <strong>{{ formatDate(video.submittedAt) }}</strong>
              <small>{{ formatBytes(video.size) }}</small>
            </span>
            <span class="platform-review-cell" data-label="审核状态">
              <span
                class="platform-status"
                :class="`platform-status--${statusMeta(video.status).tone}`"
              >
                {{ statusMeta(video.status).label }}
              </span>
            </span>
            <span class="platform-review-cell" data-label="最近审核">
              <strong>{{ formatDate(video.reviewedAt) }}</strong>
              <small>{{ video.reviewReason || '暂无审核意见' }}</small>
            </span>
            <span class="platform-review-cell" data-label="操作">
              <span class="platform-review-link">
                {{ canReview(video.status) ? '审核' : '查看' }}
              </span>
            </span>
          </button>
        </template>
      </div>

      <footer class="platform-review__pagination">
        <span>共 {{ total }} 条</span>
        <div>
          <button
            type="button"
            :disabled="page <= 1 || loading"
            @click="goPage(page - 1)"
          >
            上一页
          </button>
          <span>第 {{ page }} / {{ pageCount }} 页</span>
          <button
            type="button"
            :disabled="page >= pageCount || loading"
            @click="goPage(page + 1)"
          >
            下一页
          </button>
        </div>
      </footer>
    </article>
    <quick-create-content v-else />

    <transition name="platform-drawer">
      <div
        v-if="!showQuickCreate && detailOpen && selected"
        class="platform-detail-root"
      >
        <button
          type="button"
          class="platform-detail__backdrop"
          aria-label="关闭审核详情"
          @click="closeDetail"
        ></button>
        <aside
          class="platform-detail"
          role="dialog"
          aria-modal="true"
          aria-labelledby="platform-review-detail-title"
        >
          <header>
            <div>
              <span>REVIEW WORKSPACE</span>
              <h2 id="platform-review-detail-title">内容审核详情</h2>
            </div>
            <button type="button" aria-label="关闭" @click="closeDetail">
              ×
            </button>
          </header>

          <div class="platform-detail__body">
            <div class="platform-detail__preview">
              <span v-if="detailLoading">正在加载审核预览…</span>
              <video
                v-else-if="selected.playbackUrl && !previewError"
                :key="selected.playbackUrl"
                :src="selected.playbackUrl"
                :poster="selected.coverUrl || undefined"
                aria-label="视频预览"
                controls
                playsinline
                preload="metadata"
                @error="previewError = '视频预览加载失败，请刷新后重试。'"
              ></video>
              <img
                v-else-if="selected.coverUrl"
                :src="selected.coverUrl"
                :alt="selected.title"
              />
              <span v-else>暂无可播放视频</span>
            </div>
            <div v-if="previewError" role="alert" class="platform-operation__error">
              {{ previewError }}
              <button type="button" @click="openDetail(selected)">刷新预览</button>
            </div>

            <div class="platform-detail__title-row">
              <div>
                <h3>{{ selected.title }}</h3>
                <p>{{ selected.videoPoolId }}</p>
              </div>
              <span
                class="platform-status"
                :class="`platform-status--${statusMeta(selected.status).tone}`"
              >
                {{ statusMeta(selected.status).label }}
              </span>
            </div>

            <dl class="platform-detail__facts">
              <div>
                <dt>商家账号</dt>
                <dd>{{ selected.accountName }}</dd>
              </div>
              <div>
                <dt>上传者</dt>
                <dd>{{ selected.uploader }}</dd>
              </div>
              <div>
                <dt>视频时长</dt>
                <dd>{{ selected.duration }}</dd>
              </div>
              <div>
                <dt>文件大小</dt>
                <dd>{{ formatBytes(selected.size) }}</dd>
              </div>
              <div>
                <dt>提交时间</dt>
                <dd>{{ formatDate(selected.submittedAt) }}</dd>
              </div>
              <div>
                <dt>账号ID</dt>
                <dd>{{ selected.userid }}</dd>
              </div>
            </dl>

            <section v-if="selected.moderation" class="platform-history" aria-label="内容检测结果">
              <strong>内容检测</strong>
              <p>{{ moderationMessage(selected.moderation.state, selected.moderation.reason) }}</p>
              <small v-if="selected.moderation.taskId">检测任务：{{ selected.moderation.taskId }}</small>
            </section>

            <section class="platform-history">
              <div class="platform-history__head">
                <strong>审核记录</strong>
                <span>{{ detail.history?.length || 0 }} 条</span>
              </div>
              <div v-if="detail.history?.length" class="platform-history__list">
                <div
                  v-for="record in detail.history"
                  :key="`${record.createdAt}-${record.statusAfter}`"
                  :class="`platform-history-item platform-history-item--${record.action}`"
                >
                  <span></span>
                  <div>
                    <strong>
                      {{ record.action === 'approve' ? '审核通过' : '审核驳回' }}
                    </strong>
                    <p>{{ record.reason || '未填写审核意见' }}</p>
                    <small>
                      {{ record.reviewerName || '平台超管' }} ·
                      {{ formatDate(record.createdAt) }}
                    </small>
                  </div>
                </div>
              </div>
              <div v-else class="platform-history__empty">暂无审核记录</div>
            </section>

            <div v-if="operation" class="platform-operation">
              <div
                class="platform-operation__notice"
                :class="`platform-operation__notice--${operation}`"
              >
                <strong>
                  {{ operation === 'approve' ? '确认通过该视频？' : '确认驳回该视频？' }}
                </strong>
                <p>
                  {{
                    operation === 'approve'
                      ? '通过后视频将进入已发布状态，并可继续生成二维码。'
                      : '驳回后商家可在视频管理中查看原因并重新提交。'
                  }}
                </p>
              </div>
              <label v-if="operation === 'reject'">
                <span>驳回原因</span>
                <textarea
                  v-model.trim="reason"
                  maxlength="500"
                  placeholder="请说明违规内容或需要调整的具体问题"
                ></textarea>
                <small>{{ reason.length }}/500</small>
              </label>
              <p v-if="operationError" class="platform-operation__error">
                {{ operationError }}
              </p>
            </div>
          </div>

          <footer>
            <template v-if="operation">
              <button type="button" :disabled="submitting" @click="operation = ''">
                取消
              </button>
              <button
                type="button"
                class="is-primary"
                :class="{ 'is-danger': operation === 'reject' }"
                :disabled="submitting"
                @click="submitReview"
              >
                {{
                  submitting
                    ? '正在提交…'
                    : operation === 'approve'
                      ? '确认通过'
                      : '确认驳回'
                }}
              </button>
            </template>
            <template v-else>
              <button type="button" @click="closeDetail">关闭</button>
              <template v-if="canReview(selected.status)">
                <button type="button" class="is-danger" @click="startReview('reject')">
                  驳回
                </button>
                <button
                  type="button"
                  class="is-primary"
                  @click="startReview('approve')"
                >
                  审核通过
                </button>
              </template>
            </template>
          </footer>
        </aside>
      </div>
    </transition>
  </section>
</template>

<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from '@/hooks/use-router';
import {
  getSuperVideoReviewDetailApi,
  getSuperVideoReviewListApi,
  reviewSuperVideoApi,
  type SuperVideoReviewFilter,
  type SuperVideoReviewHistoryItem,
  type SuperVideoReviewItem
} from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';
import QuickCreateContent from './quick-create-content.vue';

const props = defineProps<{ showQuickCreate: boolean }>();
const router = useRouter();
const loading = ref(false);
const submitting = ref(false);
const errorText = ref('');
const keyword = ref('');
const filter = ref<SuperVideoReviewFilter>('pending');
const page = ref(1);
const pageSize = 20;
const total = ref(0);
const list = ref<SuperVideoReviewItem[]>([]);
const counts = reactive<Record<SuperVideoReviewFilter, number>>({
  pending: 0,
  reviewing: 0,
  approved: 0,
  rejected: 0,
  forbidden: 0,
  all: 0
});
const detailOpen = ref(false);
const detailLoading = ref(false);
const previewError = ref('');
const selected = ref<SuperVideoReviewItem | null>(null);
const detail = ref<{
  history: SuperVideoReviewHistoryItem[];
}>({ history: [] });
const operation = ref<'' | 'approve' | 'reject'>('');
const operationError = ref('');
const reason = ref('');

const filterItems = [
  {
    value: 'pending' as const,
    label: '待审核',
    description: '等待平台处理'
  },
  {
    value: 'reviewing' as const,
    label: '审核中',
    description: '复审或处理中'
  },
  {
    value: 'approved' as const,
    label: '已通过',
    description: '允许发布'
  },
  {
    value: 'rejected' as const,
    label: '已驳回',
    description: '等待商家修改'
  },
  {
    value: 'forbidden' as const,
    label: '已禁播',
    description: '违规内容'
  },
  {
    value: 'all' as const,
    label: '全部记录',
    description: '完整审核历史'
  }
];

const pageCount = computed(() =>
  Math.max(1, Math.ceil(total.value / pageSize))
);

function statusMeta(status: number) {
  if (status === 50) return { label: '待审核', tone: 'pending' };
  if (status === 52) return { label: '审核中', tone: 'reviewing' };
  if (status === 51) return { label: '已驳回', tone: 'rejected' };
  if (status === 53) return { label: '已禁播', tone: 'forbidden' };
  if (status === 60 || status === 61) {
    return { label: '已通过', tone: 'approved' };
  }
  return { label: `状态 ${status}`, tone: 'neutral' };
}

function canReview(status: number): boolean {
  return [50, 51, 52].includes(status);
}

function moderationMessage(state: string, reason?: string): string {
  if (state === 'published' || state === 'publishing') return '内容检测通过，已自动发布。';
  if (['queued', 'submitting', 'checking'].includes(state)) return '正在检测内容，结果明确通过后自动发布。';
  if (reason === 'provider_block') return '检测发现疑似违规内容，请人工查看后处理。';
  if (reason === 'detection_timeout') return '内容检测超时，已转人工审核。';
  if (state === 'manual') return '内容检测未能明确通过，请人工审核。';
  if (state === 'superseded') return '视频内容或审核状态已改变，以当前人工审核结果为准。';
  if (state === 'disabled') return '自动检测尚未启用，请人工审核。';
  return '暂无可用检测结果，请人工审核。';
}

function formatDate(value: string | number | null): string {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function formatBytes(value: number): string {
  if (!value) return '--';
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function shortVideoId(value: string): string {
  return value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-5)}` : value;
}

async function handleAuthError(error: unknown) {
  const message = error instanceof Error ? error.message : '请求失败';
  if (message.includes('登录') || message.includes('认证')) {
    clearSuperAdminSession();
    await router.replace({
      path: '/platform-admin/login',
      query: { redirect: '/platform-admin/video-review' }
    });
    return true;
  }
  errorText.value = message;
  return false;
}

async function loadList() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await getSuperVideoReviewListApi({
      page: page.value,
      pageSize,
      status: filter.value,
      keyword: keyword.value
    });
    list.value = result.list || [];
    total.value = Number(result.total) || 0;
    Object.assign(counts, result.counts || {});
  } catch (error) {
    await handleAuthError(error);
  } finally {
    loading.value = false;
  }
}

function selectFilter(value: SuperVideoReviewFilter) {
  filter.value = value;
  page.value = 1;
  void loadList();
}

function search() {
  page.value = 1;
  void loadList();
}

function goPage(nextPage: number) {
  page.value = Math.min(pageCount.value, Math.max(1, nextPage));
  void loadList();
}

async function openDetail(video: SuperVideoReviewItem) {
  const request = ++detailRequest;
  selected.value = video;
  detail.value = { history: [] };
  detailOpen.value = true;
  operation.value = '';
  operationError.value = '';
  reason.value = '';
  detailLoading.value = true;
  previewError.value = '';
  try {
    const result = await getSuperVideoReviewDetailApi(video.videoPoolId);
    if (request !== detailRequest || !detailOpen.value) return;
    selected.value = result;
    detail.value = { history: result.history || [] };
  } catch (error) {
    if (request !== detailRequest || !detailOpen.value) return;
    const redirected = await handleAuthError(error);
    if (!redirected) {
      detail.value = { history: [] };
      selected.value = { ...video, playbackUrl: '' };
      previewError.value = '无法加载审核预览，请刷新后重试。';
    }
  } finally {
    if (request === detailRequest) detailLoading.value = false;
  }
}

let detailRequest = 0;

function closeDetail() {
  detailRequest++;
  detailOpen.value = false;
  selected.value = null;
  operation.value = '';
  operationError.value = '';
  reason.value = '';
}

function startReview(next: 'approve' | 'reject') {
  operation.value = next;
  operationError.value = '';
}

async function submitReview() {
  if (!selected.value || !operation.value || submitting.value) return;
  if (operation.value === 'reject' && !reason.value.trim()) {
    operationError.value = '请填写驳回原因';
    return;
  }
  submitting.value = true;
  operationError.value = '';
  try {
    await reviewSuperVideoApi(selected.value.videoPoolId, {
      action: operation.value,
      reason: operation.value === 'reject' ? reason.value.trim() : ''
    });
    closeDetail();
    await loadList();
  } catch (error) {
    operationError.value =
      error instanceof Error ? error.message : '审核提交失败';
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.showQuickCreate,
  (showQuickCreate) => {
    if (showQuickCreate) closeDetail();
    else void loadList();
  },
  { immediate: true }
);
</script>

<style scoped lang="scss">
.platform-review {
  max-width: 1480px;
  margin: 0 auto;
}

.platform-review__sources {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.platform-page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.platform-page-head span,
.platform-detail header span {
  color: #0f766e;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.13em;
}

.platform-page-head h1 {
  margin: 8px 0 0;
  color: #172554;
  font-size: clamp(30px, 3vw, 44px);
  font-weight: 720;
  letter-spacing: -0.045em;
}

.platform-page-head p {
  margin: 9px 0 0;
  color: #64748b;
  font-size: 12px;
}

.platform-page-head > button {
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid #99f6e4;
  border-radius: 10px;
  background: #fff;
  color: #0f766e;
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.platform-error {
  margin-top: 16px;
  padding: 11px 13px;
  border: 1px solid #fed7aa;
  border-radius: 10px;
  background: #fff7ed;
  color: #c2410c;
  font-size: 11px;
}

.platform-review__summary {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
  margin-top: 20px;
}

.platform-summary {
  display: grid;
  gap: 5px;
  min-height: 112px;
  padding: 15px;
  border: 1px solid #e7f5f3;
  border-radius: 15px;
  background: #fff;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease,
    transform 150ms ease;
}

.platform-summary:hover,
.platform-summary.is-active {
  border-color: #5eead4;
  box-shadow: 0 10px 28px rgb(15 118 110 / 8%);
  transform: translateY(-1px);
}

.platform-summary span {
  color: #64748b;
  font-size: 9.5px;
  font-weight: 620;
}

.platform-summary strong {
  color: #172554;
  font-size: 27px;
  font-weight: 720;
}

.platform-summary small {
  color: #94a3b8;
  font-size: 8.5px;
}

.platform-summary--pending strong,
.platform-summary--reviewing strong {
  color: #c2410c;
}

.platform-summary--approved strong {
  color: #0f766e;
}

.platform-summary--rejected strong,
.platform-summary--forbidden strong {
  color: #dc2626;
}

.platform-review__panel {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid #e7f5f3;
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 14px 42px rgb(17 94 89 / 4%);
}

.platform-review__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 15px;
  border-bottom: 1px solid #edf6f3;
  background: #fbfdfc;
}

.platform-review__tabs {
  display: flex;
  min-width: 0;
  gap: 3px;
  overflow-x: auto;
}

.platform-review__tabs button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #64748b;
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 620;
  cursor: pointer;
}

.platform-review__tabs button span {
  display: inline-flex;
  min-width: 17px;
  height: 17px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: #edf2f1;
  font-size: 8px;
}

.platform-review__tabs button.is-active {
  background: #e7f5f3;
  color: #0f766e;
}

.platform-review__toolbar form {
  display: flex;
  flex: 0 0 min(370px, 44%);
  gap: 7px;
}

.platform-review__toolbar input {
  width: 100%;
  min-width: 0;
  height: 34px;
  padding: 0 11px;
  border: 1px solid #dcebe7;
  border-radius: 9px;
  background: #fff;
  color: #172554;
  font-family: inherit;
  font-size: 10.5px;
  outline: none;
}

.platform-review__toolbar form button {
  min-width: 58px;
  border: 1px solid #99f6e4;
  border-radius: 9px;
  background: #f0fdfa;
  color: #0f766e;
  font-family: inherit;
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
}

.platform-review__table {
  max-height: calc(100vh - 390px);
  min-height: 360px;
  overflow: auto;
}

.platform-review__head,
.platform-review-row {
  display: grid;
  grid-template-columns:
    minmax(260px, 1.7fr)
    minmax(130px, 0.8fr)
    minmax(125px, 0.7fr)
    minmax(90px, 0.5fr)
    minmax(160px, 0.9fr)
    minmax(60px, 0.3fr);
  align-items: center;
  gap: 12px;
  padding: 0 16px;
}

.platform-review__head {
  position: sticky;
  z-index: 2;
  top: 0;
  min-height: 38px;
  border-bottom: 1px solid #edf6f3;
  background: #f8fafc;
  color: #94a3b8;
  font-size: 8.5px;
  font-weight: 700;
}

.platform-review-row {
  width: 100%;
  min-height: 84px;
  border: 0;
  border-bottom: 1px solid #edf6f3;
  background: #fff;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.platform-review-row:hover {
  background: #fbfdfc;
}

.platform-video {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
}

.platform-video__cover {
  display: grid;
  width: 78px;
  aspect-ratio: 16 / 9;
  flex: 0 0 auto;
  overflow: hidden;
  place-items: center;
  border-radius: 9px;
  background: #e7f5f3;
  color: #0f766e;
  font-size: 10px;
  font-weight: 760;
}

.platform-video__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.platform-video__cover i {
  font-style: normal;
}

.platform-video__copy,
.platform-review-cell {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.platform-video__copy strong,
.platform-review-cell strong {
  overflow: hidden;
  color: #334155;
  font-size: 10.5px;
  font-weight: 630;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-video__copy small,
.platform-review-cell small {
  overflow: hidden;
  color: #94a3b8;
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-status {
  display: inline-flex;
  width: fit-content;
  min-height: 24px;
  align-items: center;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 680;
}

.platform-status::before {
  width: 5px;
  height: 5px;
  margin-right: 5px;
  border-radius: 50%;
  background: currentcolor;
  content: '';
}

.platform-status--pending {
  background: #fff7ed;
  color: #c2410c;
}

.platform-status--reviewing {
  background: #eff6ff;
  color: #2563eb;
}

.platform-status--approved {
  background: #ecfdf5;
  color: #0f766e;
}

.platform-status--rejected,
.platform-status--forbidden {
  background: #fef2f2;
  color: #dc2626;
}

.platform-status--neutral {
  background: #f1f5f9;
  color: #64748b;
}

.platform-review-link {
  color: #0f766e;
  font-size: 10px;
  font-weight: 680;
}

.platform-review__state {
  display: grid;
  min-height: 360px;
  place-items: center;
  align-content: center;
  gap: 9px;
  color: #64748b;
}

.platform-review__state strong {
  color: #475569;
  font-size: 12px;
}

.platform-review__state p {
  margin: 0;
  color: #94a3b8;
  font-size: 10px;
}

.platform-review__empty-mark {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border-radius: 14px;
  background: #e7f5f3;
  color: #0f766e;
  font-size: 17px;
  font-weight: 800;
}

.platform-review__spinner {
  width: 28px;
  height: 28px;
  border: 2px solid #ccfbf1;
  border-top-color: #0f766e;
  border-radius: 50%;
  animation: review-spin 700ms linear infinite;
}

.platform-review__pagination {
  display: flex;
  min-height: 55px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 16px;
  border-top: 1px solid #edf6f3;
  color: #94a3b8;
  font-size: 9.5px;
}

.platform-review__pagination > div {
  display: flex;
  align-items: center;
  gap: 9px;
}

.platform-review__pagination button {
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid #dcebe7;
  border-radius: 8px;
  background: #fff;
  color: #475569;
  font-family: inherit;
  font-size: 9.5px;
  cursor: pointer;
}

.platform-review__pagination button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.platform-detail-root {
  position: fixed;
  z-index: 320;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 18px;
  box-sizing: border-box;
}

.platform-detail__backdrop {
  position: absolute;
  inset: 0;
  border: 0;
  background: rgb(15 23 42 / 30%);
  backdrop-filter: blur(3px);
}

.platform-detail {
  position: relative;
  display: flex;
  width: min(680px, calc(100vw - 36px));
  max-height: calc(100vh - 36px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #dcebe7;
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 30px 90px rgb(15 23 42 / 26%);
}

.platform-detail > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px 15px;
  border-bottom: 1px solid #e7f5f3;
}

.platform-detail header h2 {
  margin: 5px 0 0;
  color: #172554;
  font-size: 20px;
  font-weight: 700;
}

.platform-detail header button {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid #dcebe7;
  border-radius: 10px;
  background: #fff;
  color: #64748b;
  font-size: 22px;
  cursor: pointer;
}

.platform-detail__body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px;
  overflow-y: auto;
}

.platform-detail__preview {
  display: flex;
  width: 100%;
  overflow: hidden;
  align-items: center;
  justify-content: center;
  aspect-ratio: 16 / 9;
  border-radius: 14px;
  background: #0f172a;
  color: #94a3b8;
  font-size: 11px;
}

.platform-detail__preview video,
.platform-detail__preview img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #0f172a;
}

.platform-detail__title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-top: 15px;
}

.platform-detail__title-row h3 {
  margin: 0;
  color: #172554;
  font-size: 15px;
  line-height: 1.5;
}

.platform-detail__title-row p {
  margin: 4px 0 0;
  color: #94a3b8;
  font-size: 9px;
  word-break: break-all;
}

.platform-detail__facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 15px 0 0;
}

.platform-detail__facts div {
  min-width: 0;
  padding: 10px;
  border-radius: 10px;
  background: #f8fafc;
}

.platform-detail__facts dt {
  color: #94a3b8;
  font-size: 8.5px;
}

.platform-detail__facts dd {
  overflow: hidden;
  margin: 5px 0 0;
  color: #475569;
  font-size: 10px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-history {
  margin-top: 15px;
  padding: 14px;
  border: 1px solid #e7f5f3;
  border-radius: 12px;
}

.platform-history__head {
  display: flex;
  justify-content: space-between;
  color: #334155;
  font-size: 11px;
}

.platform-history__head span {
  color: #94a3b8;
  font-size: 9px;
}

.platform-history__list {
  display: grid;
  gap: 8px;
  margin-top: 12px;
}

.platform-history-item {
  display: grid;
  grid-template-columns: 9px minmax(0, 1fr);
  gap: 9px;
  padding: 10px;
  border-radius: 9px;
  background: #f8fafc;
}

.platform-history-item > span {
  width: 7px;
  height: 7px;
  margin-top: 4px;
  border-radius: 50%;
  background: #0f766e;
}

.platform-history-item--reject > span {
  background: #dc2626;
}

.platform-history-item strong {
  color: #334155;
  font-size: 10px;
}

.platform-history-item p {
  margin: 4px 0;
  color: #64748b;
  font-size: 9.5px;
  line-height: 1.55;
}

.platform-history-item small {
  color: #94a3b8;
  font-size: 8.5px;
}

.platform-history__empty {
  padding: 20px 0 8px;
  color: #94a3b8;
  font-size: 9.5px;
  text-align: center;
}

.platform-operation {
  margin-top: 14px;
}

.platform-operation__notice {
  padding: 12px;
  border-radius: 10px;
}

.platform-operation__notice--approve {
  border: 1px solid #a7f3d0;
  background: #ecfdf5;
}

.platform-operation__notice--reject {
  border: 1px solid #fecaca;
  background: #fff7f7;
}

.platform-operation__notice strong {
  color: #172554;
  font-size: 10.5px;
}

.platform-operation__notice p {
  margin: 5px 0 0;
  color: #64748b;
  font-size: 9.5px;
  line-height: 1.55;
}

.platform-operation label {
  position: relative;
  display: grid;
  gap: 7px;
  margin-top: 11px;
}

.platform-operation label > span {
  color: #334155;
  font-size: 9.5px;
  font-weight: 650;
}

.platform-operation textarea {
  min-height: 92px;
  padding: 10px 11px 22px;
  border: 1px solid #dcebe7;
  border-radius: 10px;
  background: #f8fafc;
  color: #172554;
  font-family: inherit;
  font-size: 10.5px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
}

.platform-operation textarea:focus {
  border-color: #14b8a6;
  background: #fff;
}

.platform-operation label small {
  position: absolute;
  right: 9px;
  bottom: 7px;
  color: #94a3b8;
  font-size: 8px;
}

.platform-operation__error {
  margin: 8px 0 0;
  color: #dc2626;
  font-size: 9.5px;
}

.platform-detail > footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 13px 20px;
  border-top: 1px solid #e7f5f3;
  background: #fbfdfc;
}

.platform-detail > footer button {
  min-height: 37px;
  padding: 0 14px;
  border: 1px solid #dcebe7;
  border-radius: 9px;
  background: #fff;
  color: #475569;
  font-family: inherit;
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
}

.platform-detail > footer button.is-primary {
  border-color: #0f766e;
  background: #0f766e;
  color: #fff;
}

.platform-detail > footer button.is-danger {
  border-color: #fecaca;
  background: #fff7f7;
  color: #dc2626;
}

.platform-detail > footer button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.platform-drawer-enter-active,
.platform-drawer-leave-active {
  transition: opacity 180ms ease;
}

.platform-drawer-enter-active .platform-detail,
.platform-drawer-leave-active .platform-detail {
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.platform-drawer-enter,
.platform-drawer-leave-to {
  opacity: 0;
}

.platform-drawer-enter .platform-detail,
.platform-drawer-leave-to .platform-detail {
  transform: translateX(24px);
}

@keyframes review-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (width <= 1180px) {
  .platform-review__summary {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (width <= 900px) {
  .platform-review__toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .platform-review__toolbar form {
    flex-basis: auto;
  }

  .platform-review__head {
    display: none;
  }

  .platform-review__table {
    display: grid;
    gap: 10px;
    padding: 12px;
  }

  .platform-review-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    min-height: 0;
    padding: 13px;
    border: 1px solid #e7f5f3;
    border-radius: 13px;
  }

  .platform-video {
    grid-column: 1 / -1;
  }

  .platform-review-cell::before {
    display: block;
    color: #94a3b8;
    content: attr(data-label);
    font-size: 8px;
  }
}

@media (width <= 620px) {
  .platform-page-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .platform-review__summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .platform-summary {
    min-height: 96px;
  }

  .platform-review__pagination {
    align-items: flex-start;
    flex-direction: column;
  }

  .platform-detail-root {
    align-items: flex-end;
    padding: 8px;
  }

  .platform-detail {
    width: 100%;
    max-height: calc(100vh - 16px);
    border-radius: 18px;
  }

  .platform-detail__facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .platform-detail > footer {
    flex-wrap: wrap;
  }

  .platform-detail > footer button {
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .platform-summary,
  .platform-drawer-enter-active,
  .platform-drawer-leave-active,
  .platform-review__spinner {
    transition: none;
    animation: none;
  }
}
</style>
