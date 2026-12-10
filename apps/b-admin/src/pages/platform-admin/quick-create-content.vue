<template>
  <article class="pa-panel">
    <form class="pa-toolbar" @submit.prevent="search">
      <label class="quick-create-type">
        内容类型
        <select
          v-model="type"
          class="pa-filter"
          :disabled="loading"
          @change="search"
        >
          <option value="">全部类型</option>
          <option
            v-for="(label, value) in typeLabels"
            :key="value"
            :value="value"
          >
            {{ label }}
          </option>
        </select>
      </label>
      <div class="pa-search">
        <input
          v-model.trim="keyword"
          type="search"
          maxlength="255"
          aria-label="搜索内容名称、内容ID或账号ID"
          placeholder="搜索内容名称、内容ID或账号ID"
        />
        <button class="pa-btn" type="submit" :disabled="loading">搜索</button>
        <button
          class="pa-btn"
          type="button"
          :disabled="loading"
          @click="load(page)"
        >
          刷新
        </button>
      </div>
    </form>

    <p v-if="errorText" class="pa-error" role="alert">{{ errorText }}</p>
    <div v-else-if="loading" class="pa-empty" role="status">
      正在加载快速创建内容…
    </div>
    <div v-else-if="!items.length" class="pa-empty">
      暂无符合条件的快速创建内容
    </div>
    <div v-else class="pa-table-wrap">
      <table class="pa-table quick-create-table" role="table">
        <thead>
          <tr>
            <th scope="col">内容</th>
            <th scope="col">类型</th>
            <th scope="col">所属工作区</th>
            <th scope="col">保存时间</th>
            <th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>
              <div class="quick-create-item">
                <content-thumbnail
                  :type="item.type"
                  :sources="thumbnail(item)"
                />
                <div>
                  <strong>{{ item.name }}</strong>
                  <small>{{ item.id }}</small>
                </div>
              </div>
            </td>
            <td data-label="类型">{{ typeLabels[item.type] }}</td>
            <td data-label="所属工作区">
              <strong>{{ item.accountName || item.accountId }}</strong>
              <small v-if="item.accountType">
                {{ item.accountType === 'trial' ? '免注册试用' : '正式账号' }}
              </small>
              <small v-if="item.accountName">{{ item.accountId }}</small>
            </td>
            <td data-label="保存时间">
              <strong>{{ formatTime(item.createdAt) }}</strong>
              <small v-if="item.size">{{ formatBytes(item.size) }}</small>
            </td>
            <td data-mobile-wide>
              <a
                v-if="previewHref(item)"
                class="pa-btn"
                :href="previewHref(item)"
                :aria-label="`打开 ${item.name}`"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ item.type === 'link' ? '打开链接' : '查看' }}
              </a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <footer class="pa-pagination" v-if="total || page > 1">
      <span>共 {{ total }} 条</span>
      <div>
        <button
          class="pa-btn"
          type="button"
          :disabled="page <= 1 || loading"
          @click="load(page - 1)"
        >
          上一页
        </button>
        <span>第 {{ page }} 页</span>
        <button
          class="pa-btn"
          type="button"
          :disabled="page * pageSize >= total || loading"
          @click="load(page + 1)"
        >
          下一页
        </button>
      </div>
    </footer>
  </article>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { ContentType } from '@/apis/content';
import {
  getSuperContentReviewListApi,
  type SuperContentReviewItem
} from '@/apis/super-admin';
import { useRouter } from '@/hooks/use-router';
import ContentThumbnail from '@/pages/content/content-thumbnail.vue';
import { formatBytes, formatTime } from '@/tools/formatBytes';
import { getContentMediaUrl } from '@/utils/overview-video-share';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const typeLabels: Record<ContentType, string> = {
  video: '视频',
  image: '图片',
  link: '链接',
  audio: '音频',
  file: '文件'
};
const type = ref<ContentType | ''>('');
const keyword = ref('');
let submittedKeyword = '';
const page = ref(1);
const pageSize = 20;
const total = ref(0);
const items = ref<SuperContentReviewItem[]>([]);
const loading = ref(false);
const errorText = ref('');

function thumbnail(item: SuperContentReviewItem) {
  const source = getContentMediaUrl(item.id) + '/source';
  if (item.type === 'image') return { image: source };
  if (item.type === 'video') return { video: source };
}

function previewHref(item: SuperContentReviewItem) {
  if (item.type === 'link') {
    return /^https?:\/\//i.test(item.url || '') ? item.url : '';
  }
  return router.resolve('/tools/share/' + item.id).href;
}

function search() {
  if (loading.value) return;
  submittedKeyword = keyword.value;
  void load(1);
}

async function load(nextPage: number) {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await getSuperContentReviewListApi({
      page: nextPage,
      pageSize,
      keyword: submittedKeyword,
      type: type.value || undefined
    });
    items.value = result.list;
    total.value = result.total;
    page.value = nextPage;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '快速创建内容加载失败';
    if (message.includes('登录') || message.includes('认证')) {
      clearSuperAdminSession();
      await router.replace({
        path: '/platform-admin/login',
        query: { redirect: '/platform-admin/video-review?source=quick-create' }
      });
    } else {
      errorText.value = message;
    }
  } finally {
    loading.value = false;
  }
}

onMounted(() => load(1));
</script>

<style scoped>
.quick-create-type {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #334155;
  font-size: 12px;
  white-space: nowrap;
}

.quick-create-type select {
  width: auto;
}

.quick-create-table {
  min-width: 660px;
}

.quick-create-table td,
.quick-create-table th,
.quick-create-table strong {
  font-size: 12px;
}

.quick-create-table th:first-child {
  width: 42%;
}

.quick-create-table small {
  color: #64748b;
  font-size: 10px;
  overflow-wrap: anywhere;
}

.quick-create-item {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow-wrap: anywhere;
}

@media (max-width: 760px) {
  .quick-create-table {
    min-width: 0;
  }
}
</style>
