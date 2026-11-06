<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">CUSTOMER OPERATIONS</span>
        <h1>账号管理</h1>
        <p>查看商家套餐、内容规模、容量流量和账号健康状态。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '刷新中…' : '刷新账号' }}
      </button>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <div class="pa-kpis">
      <article class="pa-kpi">
        <span>账号总数</span>
        <strong>{{ total }}</strong>
        <small>当前平台 B 端账号</small>
      </article>
      <article class="pa-kpi">
        <span>当前页视频</span>
        <strong>{{ currentVideoCount }}</strong>
        <small>账号内容规模</small>
      </article>
      <article class="pa-kpi">
        <span>风险账号</span>
        <strong>{{ currentRiskCount }}</strong>
        <small>当前页需关注账号</small>
      </article>
      <article class="pa-kpi">
        <span>已过期</span>
        <strong>{{ currentExpiredCount }}</strong>
        <small>当前页套餐已过期</small>
      </article>
    </div>

    <article class="pa-panel">
      <div class="pa-toolbar">
        <strong>商家账号列表</strong>
        <form class="pa-search" @submit.prevent="search">
          <input
            v-model.trim="keyword"
            type="search"
            placeholder="账号ID、公司或负责人"
          />
          <button class="pa-btn" type="submit">搜索</button>
        </form>
      </div>

      <div v-if="loading" class="pa-empty">正在加载账号数据…</div>
      <div v-else-if="!list.length" class="pa-empty">没有匹配的账号</div>
      <div v-else class="pa-table-wrap">
        <table class="pa-table">
          <thead>
            <tr>
              <th>商家账号</th>
              <th>套餐</th>
              <th>内容规模</th>
              <th>容量</th>
              <th>流量</th>
              <th>到期状态</th>
              <th>健康</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="account in list" :key="account.userid">
              <td>
                <strong>{{ account.company || account.owner || account.userid }}</strong>
                <small>{{ account.userid }} · {{ account.owner || '未填写负责人' }}</small>
              </td>
              <td>
                <span class="pa-pill">{{ account.planName || '未配置套餐' }}</span>
                <small>{{ account.isInternal ? '内部账号' : '正式账号' }}</small>
              </td>
              <td>
                <strong>{{ account.videoCount }} 视频</strong>
                <small>{{ account.columnCount }} 专栏 · {{ account.customPageCount }} 聚合页</small>
              </td>
              <td>
                <strong>{{ formatBytes(account.storageUsed) }}</strong>
                <div class="pa-progress">
                  <i
                    :class="{ 'is-warn': (account.storageUsagePercent || 0) >= 80 }"
                    :style="{ width: percent(account.storageUsagePercent) }"
                  ></i>
                </div>
                <small>上限 {{ formatLimit(account.storageLimit) }}</small>
              </td>
              <td>
                <strong>{{ formatBytes(account.trafficUsed) }}</strong>
                <div class="pa-progress">
                  <i
                    :class="{ 'is-warn': (account.trafficUsagePercent || 0) >= 80 }"
                    :style="{ width: percent(account.trafficUsagePercent) }"
                  ></i>
                </div>
                <small>上限 {{ formatLimit(account.trafficLimit) }}</small>
              </td>
              <td>
                <span
                  class="pa-pill"
                  :class="account.isExpired ? 'pa-pill--bad' : 'pa-pill--good'"
                >
                  {{ account.isExpired ? '已过期' : expiryText(account.daysUntilExpire) }}
                </span>
              </td>
              <td>
                <span
                  class="pa-pill"
                  :class="healthClass(account.health)"
                >
                  {{ healthLabel(account.health) }}
                </span>
                <small>{{ account.advice }}</small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="pa-pagination">
        <span>共 {{ total }} 个账号</span>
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
import {
  getPlatformAccountsApi,
  type PlatformAccountItem
} from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const keyword = ref('');
const page = ref(1);
const pageSize = 20;
const total = ref(0);
const list = ref<PlatformAccountItem[]>([]);
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const currentVideoCount = computed(() =>
  list.value.reduce((sum, item) => sum + Number(item.videoCount || 0), 0)
);
const currentRiskCount = computed(
  () => list.value.filter((item) => item.health !== 'good').length
);
const currentExpiredCount = computed(
  () => list.value.filter((item) => item.isExpired).length
);

function percent(value: number | null): string {
  return `${Math.min(100, Math.max(0, Number(value) || 0))}%`;
}

function formatBytes(value: number): string {
  const size = Number(value) || 0;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function formatLimit(value: number | null): string {
  return value ? formatBytes(value) : '不限';
}

function expiryText(days: number | null): string {
  if (days === null) return '长期有效';
  if (days < 0) return `已过期 ${Math.abs(days)} 天`;
  if (days <= 15) return `${days} 天后到期`;
  return `剩余 ${days} 天`;
}

function healthLabel(value: string): string {
  if (value === 'bad') return '高风险';
  if (value === 'warn') return '需关注';
  return '健康';
}

function healthClass(value: string): string {
  if (value === 'bad') return 'pa-pill--bad';
  if (value === 'warn') return 'pa-pill--warn';
  return 'pa-pill--good';
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await getPlatformAccountsApi({
      page: page.value,
      pageSize,
      keyword: keyword.value
    });
    list.value = result.list || [];
    total.value = Number(result.total) || 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : '账号数据加载失败';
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

function goPage(next: number) {
  page.value = Math.min(pageCount.value, Math.max(1, next));
  void load();
}

onMounted(load);
</script>
