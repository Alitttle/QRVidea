<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">AUDIT TRAIL</span>
        <h1>审核日志</h1>
        <p>记录平台超管对视频的通过和驳回操作，便于责任追溯与合规审计。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '加载中…' : '刷新日志' }}
      </button>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <article class="pa-panel audit-panel">
      <div class="pa-toolbar">
        <div class="pa-toolbar__tabs">
          <button
            type="button"
            :class="{ 'is-active': action === '' }"
            @click="setAction('')"
          >
            全部
          </button>
          <button
            type="button"
            :class="{ 'is-active': action === 'approve' }"
            @click="setAction('approve')"
          >
            审核通过
          </button>
          <button
            type="button"
            :class="{ 'is-active': action === 'reject' }"
            @click="setAction('reject')"
          >
            审核驳回
          </button>
        </div>
        <form class="pa-search" @submit.prevent="search">
          <input v-model.trim="keyword" type="search" placeholder="视频ID或账号ID" />
          <button class="pa-btn" type="submit">搜索</button>
        </form>
      </div>

      <div v-if="loading" class="pa-empty">正在加载审核日志…</div>
      <div v-else-if="!list.length" class="pa-empty">暂无审核操作日志</div>
      <div v-else class="audit-list">
        <article v-for="item in list" :key="item.id" class="audit-record">
          <span
            class="audit-record__dot"
            :class="`audit-record__dot--${item.action}`"
          ></span>
          <div class="audit-record__main">
            <div>
              <strong>
                {{ item.action === 'approve' ? '审核通过' : '审核驳回' }}
              </strong>
              <span>{{ item.accountName || item.userid }}</span>
            </div>
            <p>{{ item.videoPoolId }}</p>
            <blockquote v-if="item.reason">{{ item.reason }}</blockquote>
          </div>
          <div class="audit-record__meta">
            <span>{{ item.reviewerName || item.reviewerId || '平台超管' }}</span>
            <small>{{ formatDate(item.createdAt) }}</small>
            <em>
              {{ item.statusBefore ?? '--' }} → {{ item.statusAfter }}
            </em>
          </div>
        </article>
      </div>

      <footer class="pa-pagination">
        <span>共 {{ total }} 条操作记录</span>
        <div>
          <button class="pa-btn" :disabled="page <= 1" @click="goPage(page - 1)">
            上一页
          </button>
          <span>第 {{ page }} / {{ pageCount }} 页</span>
          <button
            class="pa-btn"
            :disabled="page >= pageCount"
            @click="goPage(page + 1)"
          >
            下一页
          </button>
        </div>
      </footer>
    </article>
  </section>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import { getSuperVideoAuditLogsApi } from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const keyword = ref('');
const action = ref<'' | 'approve' | 'reject'>('');
const page = ref(1);
const pageSize = 20;
const total = ref(0);
const list = ref<Array<Record<string, any>>>([]);
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

function formatDate(value: string | number | null): string {
  if (!value) return '--';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '--'
    : date.toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await getSuperVideoAuditLogsApi({
      page: page.value,
      pageSize,
      keyword: keyword.value,
      action: action.value
    });
    list.value = result.list || [];
    total.value = Number(result.total) || 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : '审核日志加载失败';
    if (message.includes('登录') || message.includes('认证')) {
      clearSuperAdminSession();
      await router.replace('/platform-admin/login');
      return;
    }
    errorText.value = message;
  } finally {
    loading.value = false;
  }
}

function search() {
  page.value = 1;
  void load();
}

function setAction(next: '' | 'approve' | 'reject') {
  action.value = next;
  search();
}

function goPage(next: number) {
  page.value = Math.min(pageCount.value, Math.max(1, next));
  void load();
}

onMounted(load);
</script>

<style scoped>
.audit-panel {
  margin-top: 20px;
}

.audit-list {
  display: grid;
}

.audit-record {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) minmax(180px, 0.3fr);
  gap: 12px;
  align-items: start;
  padding: 15px 17px;
  border-bottom: 1px solid #edf6f3;
}

.audit-record__dot {
  width: 8px;
  height: 8px;
  margin-top: 5px;
  border-radius: 50%;
  background: #0f766e;
}

.audit-record__dot--reject {
  background: #dc2626;
}

.audit-record__main > div {
  display: flex;
  align-items: center;
  gap: 8px;
}

.audit-record__main strong {
  color: #334155;
  font-size: 11px;
}

.audit-record__main span {
  color: #64748b;
  font-size: 9px;
}

.audit-record__main p {
  margin: 5px 0 0;
  color: #94a3b8;
  font-size: 9px;
  word-break: break-all;
}

.audit-record__main blockquote {
  margin: 8px 0 0;
  padding: 8px 10px;
  border-left: 3px solid #99f6e4;
  border-radius: 0 8px 8px 0;
  background: #f8fafc;
  color: #64748b;
  font-size: 9.5px;
  line-height: 1.6;
}

.audit-record__meta {
  display: grid;
  justify-items: end;
  gap: 4px;
  color: #64748b;
  font-size: 9px;
}

.audit-record__meta small {
  color: #94a3b8;
}

.audit-record__meta em {
  color: #0f766e;
  font-style: normal;
}

@media (width <= 700px) {
  .audit-record {
    grid-template-columns: 10px minmax(0, 1fr);
  }

  .audit-record__meta {
    grid-column: 2;
    justify-items: start;
  }
}
</style>
