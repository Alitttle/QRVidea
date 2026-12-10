<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">AUDIENCE DATA</span>
        <h1>观众管理</h1>
        <p>跨账号查询观众资料、标签、激活与拉黑状态，用于用户数据和内容分发分析。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '加载中…' : '刷新观众' }}
      </button>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <div class="pa-kpis">
      <article class="pa-kpi">
        <span>观众总数</span>
        <strong>{{ total }}</strong>
        <small>全平台观众记录</small>
      </article>
      <article class="pa-kpi">
        <span>当前页已激活</span>
        <strong>{{ activated }}</strong>
        <small>完成激活的观众</small>
      </article>
      <article class="pa-kpi">
        <span>当前页已拉黑</span>
        <strong>{{ blocked }}</strong>
        <small>受限观众</small>
      </article>
      <article class="pa-kpi">
        <span>标签数量</span>
        <strong>{{ tagCount }}</strong>
        <small>当前页观众标签</small>
      </article>
    </div>

    <article class="pa-panel">
      <div class="pa-toolbar">
        <strong>观众列表</strong>
        <form class="pa-search" @submit.prevent="search">
          <input v-model.trim="nickname" type="search" placeholder="观众昵称" />
          <input v-model.trim="userId" type="search" placeholder="所属账号ID" />
          <button class="pa-btn" type="submit">搜索</button>
        </form>
      </div>

      <div v-if="loading" class="pa-empty">正在加载观众数据…</div>
      <div v-else-if="!list.length" class="pa-empty">暂无匹配的观众</div>
      <div v-else class="pa-table-wrap">
        <table class="pa-table" role="table">
          <thead>
            <tr>
              <th>观众</th>
              <th>联系方式</th>
              <th>标签</th>
              <th>激活状态</th>
              <th>账号状态</th>
              <th>加入时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="viewer in list" :key="viewer.id">
              <td>
                <div class="viewer-cell">
                  <img v-if="viewer.avatar" :src="viewer.avatar" alt="" />
                  <span v-else>{{ avatar(viewer) }}</span>
                  <div>
                    <strong>{{ viewer.realName || viewer.nickname || '未命名观众' }}</strong>
                    <small>{{ viewer.nickname }} · {{ viewer.id }}</small>
                  </div>
                </div>
              </td>
              <td data-label="联系方式">
                <strong>{{ viewer.email || '--' }}</strong>
                <small>{{ viewer.phone || '--' }}</small>
              </td>
              <td data-label="标签">
                <span
                  v-for="tag in viewer.tags.slice(0, 3)"
                  :key="tag.id"
                  class="pa-tag"
                >
                  {{ tag.name }}
                </span>
                <small v-if="!viewer.tags.length">暂无标签</small>
              </td>
              <td data-label="激活状态">
                <span
                  class="pa-pill"
                  :class="viewer.isActivated ? 'pa-pill--good' : 'pa-pill--pending'"
                >
                  {{ viewer.isActivated ? '已激活' : '未激活' }}
                </span>
              </td>
              <td data-label="账号状态">
                <span
                  class="pa-pill"
                  :class="viewer.isBlocked ? 'pa-pill--bad' : 'pa-pill--active'"
                >
                  {{ viewer.isBlocked ? '已拉黑' : '正常' }}
                </span>
              </td>
              <td data-label="加入时间">{{ formatDate(viewer.created_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="pa-pagination">
        <span>共 {{ total }} 位观众</span>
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
  getPlatformViewersApi,
  type PlatformViewerItem
} from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const nickname = ref('');
const userId = ref('');
const page = ref(1);
const pageSize = 20;
const total = ref(0);
const list = ref<PlatformViewerItem[]>([]);
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const activated = computed(() => list.value.filter((item) => item.isActivated).length);
const blocked = computed(() => list.value.filter((item) => item.isBlocked).length);
const tagCount = computed(() =>
  new Set(list.value.flatMap((item) => item.tags.map((tag) => tag.id))).size
);

function avatar(viewer: PlatformViewerItem): string {
  return Array.from(viewer.realName || viewer.nickname || 'V')[0]?.toUpperCase() || 'V';
}

function formatDate(value: string): string {
  if (!value) return '--';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '--' : date.toLocaleDateString('zh-CN');
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await getPlatformViewersApi({
      page: page.value,
      pageSize,
      nickname: nickname.value,
      userId: userId.value
    });
    list.value = result.contents || [];
    total.value = Number(result.totalItems) || 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : '观众数据加载失败';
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

<style scoped>
.viewer-cell {
  display: flex;
  min-width: 180px;
  align-items: center;
  gap: 9px;
}

.viewer-cell > img,
.viewer-cell > span {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  overflow: hidden;
  place-items: center;
  border-radius: 10px;
  background: #ccfbf1;
  color: #0f766e;
  font-size: 11px;
  font-weight: 750;
  object-fit: cover;
}

.viewer-cell div {
  min-width: 0;
}
</style>
