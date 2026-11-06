<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">PLAN OPERATIONS</span>
        <h1>套餐与用量</h1>
        <p>观察平台容量、播放流量和重点账号用量，辅助套餐运营与客户跟进。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '加载中…' : '刷新用量' }}
      </button>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <div class="pa-kpis">
      <article class="pa-kpi">
        <span>客户账号</span>
        <strong>{{ summary.accountCount || 0 }}</strong>
        <small>纳入套餐统计的账号</small>
      </article>
      <article class="pa-kpi">
        <span>容量已使用</span>
        <strong>{{ formatBytes(summary.storageUsed) }}</strong>
        <small>素材库空间占用</small>
      </article>
      <article class="pa-kpi">
        <span>本月播放流量</span>
        <strong>{{ formatBytes(summary.monthlyPlaybackFlowBytes) }}</strong>
        <small>自然月累计</small>
      </article>
      <article class="pa-kpi">
        <span>套餐流量已用</span>
        <strong>{{ formatBytes(summary.trafficUsed) }}</strong>
        <small>套餐内流量统计</small>
      </article>
    </div>

    <article class="pa-panel">
      <div class="pa-toolbar">
        <strong>重点账号用量</strong>
        <form class="pa-search" @submit.prevent>
          <input v-model.trim="filterKeyword" type="search" placeholder="筛选账号" />
        </form>
      </div>
      <div v-if="loading" class="pa-empty">正在汇总套餐与用量…</div>
      <div v-else-if="!filteredAccounts.length" class="pa-empty">
        暂无套餐用量数据
      </div>
      <div v-else class="pa-table-wrap">
        <table class="pa-table">
          <thead>
            <tr>
              <th>账号</th>
              <th>套餐</th>
              <th>容量使用</th>
              <th>容量上限</th>
              <th>流量使用</th>
              <th>流量上限</th>
              <th>到期</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="account in filteredAccounts" :key="account.userid">
              <td>
                <strong>{{ account.company || account.owner || account.userid }}</strong>
                <small>{{ account.userid }}</small>
              </td>
              <td><span class="pa-pill">{{ account.planName || '未配置' }}</span></td>
              <td>
                <strong>{{ formatBytes(account.storageUsed) }}</strong>
                <div class="pa-progress">
                  <i
                    :class="{ 'is-warn': (account.storageUsagePercent || 0) >= 80 }"
                    :style="{ width: progress(account.storageUsagePercent) }"
                  ></i>
                </div>
                <small>{{ account.storageUsagePercent ?? '--' }}%</small>
              </td>
              <td>{{ limit(account.storageLimit) }}</td>
              <td>
                <strong>{{ formatBytes(account.trafficUsed) }}</strong>
                <div class="pa-progress">
                  <i
                    :class="{ 'is-warn': (account.trafficUsagePercent || 0) >= 80 }"
                    :style="{ width: progress(account.trafficUsagePercent) }"
                  ></i>
                </div>
                <small>{{ account.trafficUsagePercent ?? '--' }}%</small>
              </td>
              <td>{{ limit(account.trafficLimit) }}</td>
              <td>
                <span
                  class="pa-pill"
                  :class="account.isExpired ? 'pa-pill--bad' : 'pa-pill--good'"
                >
                  {{ account.isExpired ? '已过期' : `${account.daysUntilExpire ?? '长期'} 天` }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  </section>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import {
  getPlatformAccountsApi,
  getPlatformPlanUsageApi,
  type PlatformAccountItem
} from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const summary = ref<Record<string, number>>({});
const accounts = ref<PlatformAccountItem[]>([]);
const filterKeyword = ref('');
const filteredAccounts = computed(() => {
  const keyword = filterKeyword.value.toLowerCase();
  return accounts.value
    .filter(
      (account) =>
        !keyword ||
        `${account.userid} ${account.company || ''} ${account.owner || ''}`
          .toLowerCase()
          .includes(keyword)
    )
    .slice(0, 100);
});

function formatBytes(value: number | string | null | undefined): string {
  const size = Number(value) || 0;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function limit(value: number | null): string {
  return value ? formatBytes(value) : '不限';
}

function progress(value: number | null): string {
  return `${Math.min(100, Math.max(0, Number(value) || 0))}%`;
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const [usage, accountPage] = await Promise.all([
      getPlatformPlanUsageApi(),
      getPlatformAccountsApi({ page: 1, pageSize: 100 })
    ]);
    summary.value = usage.summary || {};
    accounts.value = [...(accountPage.list || [])].sort(
      (a, b) => (b.storageUsagePercent || 0) - (a.storageUsagePercent || 0)
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : '用量数据加载失败';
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

onMounted(load);
</script>
