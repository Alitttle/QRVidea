<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">CONTENT MANAGEMENT</span>
        <h1>内容管理</h1>
        <p>跨账号查看专栏和聚合页的发布状态、访问量、订阅和内容规模。</p>
      </div>
      <div class="pa-head-actions">
        <router-link
          class="pa-btn"
          :to="{
            path: '/platform-admin/video-review',
            query: { source: 'quick-create' }
          }"
        >
          查看快速创建内容
        </router-link>
        <button class="pa-btn" type="button" :disabled="loading" @click="load">
          {{ loading ? '加载中…' : '刷新内容' }}
        </button>
      </div>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <div class="pa-kpis">
      <article class="pa-kpi">
        <span>专栏总数</span>
        <strong>{{ columnTotal }}</strong>
        <small>全平台视频专栏</small>
      </article>
      <article class="pa-kpi">
        <span>聚合页总数</span>
        <strong>{{ pageTotal }}</strong>
        <small>全平台图文二维码</small>
      </article>
      <article class="pa-kpi">
        <span>已上架专栏</span>
        <strong>{{ activeColumns }}</strong>
        <small>当前已发布内容</small>
      </article>
      <article class="pa-kpi">
        <span>已发布聚合页</span>
        <strong>{{ publishedPages }}</strong>
        <small>公开可访问页面</small>
      </article>
    </div>

    <article class="pa-panel">
      <div class="pa-toolbar">
        <div class="pa-toolbar__tabs">
          <button
            type="button"
            :class="{ 'is-active': activeTab === 'columns' }"
            @click="activeTab = 'columns'"
          >
            视频专栏
          </button>
          <button
            type="button"
            :class="{ 'is-active': activeTab === 'pages' }"
            @click="activeTab = 'pages'"
          >
            聚合页
          </button>
        </div>
        <form class="pa-search" @submit.prevent>
          <input
            v-model.trim="keyword"
            type="search"
            placeholder="搜索名称、账号或内容ID"
          />
        </form>
      </div>

      <div v-if="loading" class="pa-empty">正在加载平台内容…</div>
      <div
        v-else-if="activeTab === 'columns' && !filteredColumns.length"
        class="pa-empty"
      >
        暂无匹配的专栏
      </div>
      <div
        v-else-if="activeTab === 'pages' && !filteredPages.length"
        class="pa-empty"
      >
        暂无匹配的聚合页
      </div>
      <div v-else class="pa-table-wrap">
        <table v-if="activeTab === 'columns'" class="pa-table" role="table">
          <thead>
            <tr>
              <th>专栏</th>
              <th>发布状态</th>
              <th>内容规模</th>
              <th>观看数据</th>
              <th>订阅</th>
              <th>更新时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="column in filteredColumns" :key="column.columnId">
              <td>
                <strong>{{ column.columnName || '未命名专栏' }}</strong>
                <small>{{ column.rid || column.columnId }}</small>
              </td>
              <td data-label="发布状态">
                <span
                  class="pa-pill"
                  :class="column.shelfStatus ? 'pa-pill--published' : ''"
                >
                  {{ column.shelfStatus ? '已上架' : '未上架' }}
                </span>
              </td>
              <td data-label="内容规模">
                <strong>{{ column.videoCount || 0 }} 视频</strong>
                <small>{{ column.accessType || '默认访问权限' }}</small>
              </td>
              <td data-label="观看数据">
                <strong>{{ column.viewCount || 0 }} 播放</strong>
                <small>{{ column.viewerCount || 0 }} 观众</small>
              </td>
              <td data-label="订阅">{{ column.subscriptionCount || 0 }}</td>
              <td data-label="更新时间">{{ formatDate(column.updated_at || column.created_at) }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="pa-table" role="table">
          <thead>
            <tr>
              <th>聚合页</th>
              <th>所属账号</th>
              <th>发布状态</th>
              <th>页面ID</th>
              <th>更新时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="page in filteredPages" :key="page.id">
              <td>
                <strong>{{ page.pageName || '未命名页面' }}</strong>
                <small>{{ page.description || '暂无描述' }}</small>
              </td>
              <td data-label="所属账号">{{ page.company || '未命名账号' }}</td>
              <td data-label="发布状态">
                <span
                  class="pa-pill"
                  :class="page.status === 'published' ? 'pa-pill--published' : ''"
                >
                  {{ page.status === 'published' ? '已发布' : '草稿' }}
                </span>
              </td>
              <td data-label="页面ID">{{ page.id }}</td>
              <td data-label="更新时间">{{ formatDate(page.updatedAt) }}</td>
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
  getPlatformColumnsApi,
  getPlatformCustomPagesApi
} from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const keyword = ref('');
const activeTab = ref<'columns' | 'pages'>('columns');
const columns = ref<Array<Record<string, any>>>([]);
const pages = ref<Array<Record<string, any>>>([]);
const columnTotal = ref(0);
const pageTotal = ref(0);
const activeColumns = computed(
  () => columns.value.filter((item) => Boolean(item.shelfStatus)).length
);
const publishedPages = computed(
  () => pages.value.filter((item) => item.status === 'published').length
);
const filteredColumns = computed(() => filterItems(columns.value, ['columnName', 'rid', 'columnId']));
const filteredPages = computed(() => filterItems(pages.value, ['pageName', 'company', 'id']));

function filterItems(items: Array<Record<string, any>>, fields: string[]) {
  const value = keyword.value.toLowerCase();
  if (!value) return items;
  return items.filter((item) =>
    fields.some((field) => String(item[field] || '').toLowerCase().includes(value))
  );
}

function formatDate(value: string | number | null): string {
  if (!value) return '--';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '--'
    : date.toLocaleDateString('zh-CN');
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const [columnResult, pageResult] = await Promise.all([
      getPlatformColumnsApi(1, 100),
      getPlatformCustomPagesApi(1, 100)
    ]);
    columns.value = columnResult.list || [];
    pages.value = pageResult.list || [];
    columnTotal.value = Number(columnResult.total) || 0;
    pageTotal.value = Number(pageResult.total) || 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : '内容数据加载失败';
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

<style scoped>
.pa-head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
