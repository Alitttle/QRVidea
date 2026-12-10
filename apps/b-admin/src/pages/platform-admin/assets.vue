<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">CONTENT OVERSIGHT</span>
        <h1>内容资产</h1>
        <p>汇总全平台视频、专栏、聚合页、素材和观众数据，并定位重点内容账号。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '统计中…' : '刷新统计' }}
      </button>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <div class="pa-kpis">
      <article v-for="card in summaryCards" :key="card.label" class="pa-kpi">
        <span>{{ card.label }}</span>
        <strong>{{ card.value }}</strong>
        <small>{{ card.note }}</small>
      </article>
    </div>

    <article class="pa-panel">
      <div class="pa-toolbar">
        <strong>内容规模重点账号</strong>
        <form class="pa-search" @submit.prevent="load">
          <input v-model.trim="userId" type="search" placeholder="输入账号ID查看单账号" />
          <button class="pa-btn" type="submit">查看</button>
        </form>
      </div>
      <div v-if="loading" class="pa-empty">正在统计平台内容资产…</div>
      <div v-else-if="!topAccounts.length" class="pa-empty">暂无内容资产数据</div>
      <div v-else class="pa-table-wrap">
        <table class="pa-table" role="table">
          <thead>
            <tr>
              <th>账号</th>
              <th>视频</th>
              <th>专栏</th>
              <th>聚合页</th>
              <th>内容总量</th>
              <th>占比</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="account in topAccounts" :key="account.userid">
              <td>
                <strong>{{ account.company || account.userid }}</strong>
                <small>{{ account.userid }}</small>
              </td>
              <td data-label="视频">{{ account.videoCount }}</td>
              <td data-label="专栏">{{ account.columnCount }}</td>
              <td data-label="聚合页">{{ account.customPageCount }}</td>
              <td data-label="内容总量"><strong>{{ account.totalAssets }}</strong></td>
              <td data-label="占比">
                <div class="pa-progress">
                  <i :style="{ width: share(account.totalAssets) }"></i>
                </div>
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
import { getPlatformAssetsApi } from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const userId = ref('');
const summary = ref<Record<string, number>>({});
const topAccounts = ref<Array<Record<string, any>>>([]);

const summaryCards = computed(() => [
  {
    label: '视频',
    value: summary.value.videoCount || 0,
    note: '平台视频总量'
  },
  {
    label: '专栏',
    value: summary.value.columnCount || 0,
    note: '视频专栏'
  },
  {
    label: '聚合页',
    value: summary.value.customPageCount || 0,
    note: '图文二维码页面'
  },
  {
    label: '素材与观众',
    value:
      Number(summary.value.materialCount || 0) +
      Number(summary.value.infoCollectionCount || 0),
    note: '素材库与信息采集记录'
  }
]);

const maxAssets = computed(() =>
  Math.max(
    1,
    ...topAccounts.value.map((item) => Number(item.totalAssets || 0))
  )
);

function share(value: number): string {
  return `${Math.min(100, (Number(value || 0) / maxAssets.value) * 100)}%`;
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await getPlatformAssetsApi(userId.value);
    summary.value = result.summary || {};
    topAccounts.value = result.topAccounts || [];
  } catch (error) {
    const message = error instanceof Error ? error.message : '资产统计失败';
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
