<template>
  <section ref="root" class="home-search">
    <form class="home-search__form" role="search" @submit.prevent="submit">
      <svg
        class="home-search__icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
      >
        <circle cx="10.8" cy="10.8" r="6.4" />
        <path d="m15.6 15.6 4.1 4.1" />
      </svg>
      <input
        ref="input"
        v-model="query"
        class="home-search__input"
        type="search"
        autocomplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-controls="home-search-results"
        :aria-expanded="panelOpen"
        :aria-activedescendant="
          activeIndex >= 0 ? `home-search-result-${activeIndex}` : undefined
        "
        :placeholder="t('home_page.search_placeholder')"
        @focus="panelOpen = true"
        @keydown.down.prevent="moveActive(1)"
        @keydown.up.prevent="moveActive(-1)"
        @keydown.esc.prevent="closePanel"
        @keydown.enter.prevent="submit"
      />
      <span v-if="!query" class="home-search__shortcut" aria-hidden="true">
        Ctrl K
      </span>
      <button
        v-else
        type="button"
        class="home-search__clear"
        :aria-label="t('home_page.search_clear')"
        @click="reset"
      >
        ×
      </button>
    </form>

    <transition name="home-search-panel">
      <div
        v-if="panelOpen"
        id="home-search-results"
        class="home-search__panel"
        role="listbox"
      >
        <div class="home-search__heading">
          <span>
            {{
              query
                ? t('home_page.search_results')
                : t('home_page.search_quick_access')
            }}
          </span>
          <small v-if="searching">{{ t('home_page.search_loading') }}</small>
          <small v-else-if="results.length">{{ results.length }}</small>
        </div>

        <div v-if="searching" class="home-search__loading" aria-hidden="true">
          <span></span>
          <span></span>
          <span></span>
        </div>

        <div v-else-if="searchError" class="home-search__empty">
          <strong>{{ t('home_page.search_error') }}</strong>
          <button type="button" @click="retry">
            {{ t('home_page.retry') }}
          </button>
        </div>

        <div v-else-if="visibleResults.length" class="home-search__list">
          <button
            v-for="(result, index) in visibleResults"
            :id="`home-search-result-${index}`"
            :key="`${result.kind}-${result.id}`"
            type="button"
            role="option"
            class="home-search__result"
            :class="{ 'is-active': activeIndex === index }"
            :aria-selected="activeIndex === index"
            @mouseenter="activeIndex = index"
            @mousedown.prevent
            @click="pick(result)"
          >
            <span
              class="home-search__kind"
              :class="`home-search__kind--${result.kind}`"
            >
              {{ kindLabel(result.kind) }}
            </span>
            <span class="home-search__copy">
              <strong>{{ result.title }}</strong>
              <small>{{ result.description }}</small>
            </span>
            <span class="home-search__arrow" aria-hidden="true">→</span>
          </button>
        </div>

        <div v-else class="home-search__empty">
          <strong>{{ t('home_page.search_empty') }}</strong>
          <p v-if="!hasUser">{{ t('home_page.search_guest') }}</p>
          <div v-if="!hasUser" class="home-search__empty-actions">
            <button type="button" @click="openAuthEntry('login')">
              {{ t('common_nav.login') }}
            </button>
            <button type="button" @click="openAuthEntry('register')">
              {{ t('common_nav.register') }}
            </button>
          </div>
          <button v-else type="button" @click="reset">
            {{ t('home_page.search_clear') }}
          </button>
        </div>
      </div>
    </transition>
  </section>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { useUserInfoStore } from '@/store/user-info';
import { getVideoListApi } from '@/apis/secure-video';
import { getViewerListApi } from '@/apis/viewer';
import { getCustomPageListApi } from '@/apis/custom-page';
import { openAuthEntry } from '@/utils/auth-entry';

type SearchKind = 'video' | 'user' | 'page' | 'shortcut';

interface SearchResult {
  id: string;
  kind: SearchKind;
  title: string;
  description: string;
  route: string;
  keywords: string;
}

const router = useRouter();
const { t } = useI18n();
const userInfoStore = useUserInfoStore();
const { userInfo } = storeToRefs(userInfoStore);
const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email)
);

const root = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const query = ref('');
const panelOpen = ref(false);
const activeIndex = ref(0);
const searching = ref(false);
const searchError = ref(false);
const results = ref<SearchResult[]>([]);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let requestSequence = 0;

const shortcuts = computed<SearchResult[]>(() => [
  {
    id: 'upload',
    kind: 'shortcut',
    title: t('home_page.quick_video_title'),
    description: t('home_page.quick_video_desc'),
    route: '/secure/upload',
    keywords: `${t('home_page.quick_video_title')} ${t('nav_sidebar.video')} upload`
  },
  {
    id: 'pages',
    kind: 'shortcut',
    title: t('home_page.quick_page_title'),
    description: t('home_page.quick_page_desc'),
    route: '/secure/custom-page/create',
    keywords: `${t('home_page.quick_page_title')} ${t('nav_sidebar.custom_page')}`
  },
  {
    id: 'users',
    kind: 'shortcut',
    title: t('nav_sidebar.user_list'),
    description: t('home_page.module_user_desc'),
    route: '/secure/user-list',
    keywords: `${t('nav_sidebar.user_system')} ${t('nav_sidebar.user_list')}`
  },
  {
    id: 'materials',
    kind: 'shortcut',
    title: t('nav_sidebar.material'),
    description: t('home_page.module_media_desc'),
    route: '/secure/material',
    keywords: `${t('nav_sidebar.material')} ${t('nav_sidebar.material_manage')}`
  },
  {
    id: 'overview',
    kind: 'shortcut',
    title: t('nav_sidebar.overview'),
    description: t('home_page.quick_data_desc'),
    route: '/secure/overview',
    keywords: `${t('nav_sidebar.overview')} ${t('home_page.quick_data_title')} data`
  },
  {
    id: 'plans',
    kind: 'shortcut',
    title: t('account_upgrade.compare_link'),
    description: t('home_page.readiness_plan_desc'),
    route: '/solutions/plans',
    keywords:
      '套餐 价格 额度 权益 支付 购买 plan plans pricing price quota billing subscription payment pago planes precio'
  }
]);

const visibleResults = computed(() => {
  if (!query.value) {
    return shortcuts.value;
  }
  if (!hasUser.value) {
    const keyword = query.value.toLowerCase();
    return shortcuts.value.filter((item) =>
      item.keywords.toLowerCase().includes(keyword)
    );
  }
  return results.value;
});

watch(query, (value) => {
  queueSearch(value);
});

watch(hasUser, (signedIn) => {
  if (signedIn && query.value.trim()) {
    queueSearch(query.value);
  }
});

function queueSearch(value: string) {
  activeIndex.value = 0;
  searchError.value = false;
  results.value = [];
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  const keyword = value.trim();
  if (!keyword) {
    searching.value = false;
    return;
  }
  if (!hasUser.value) {
    searching.value = false;
    panelOpen.value = true;
    return;
  }
  panelOpen.value = true;
  searching.value = true;
  searchTimer = setTimeout(() => runSearch(keyword), 220);
}

async function runSearch(keyword: string) {
  const sequence = ++requestSequence;
  const [videos, users, pages] = await Promise.allSettled([
    getVideoListApi({ page: 1, size: 5, keyword }),
    getViewerListApi({ page: 1, pageSize: 5, nickname: keyword }),
    getCustomPageListApi({ page: 1, pageSize: 5, keyword })
  ]);
  if (sequence !== requestSequence) {
    return;
  }

  const nextResults: SearchResult[] = [];
  if (videos.status === 'fulfilled') {
    for (const video of videos.value?.list ?? []) {
      if (!video.video_pool_id) continue;
      nextResults.push({
        id: video.video_pool_id,
        kind: 'video',
        title: video.title || video.video_pool_id,
        description: video.describ || video.catatree || t('nav_sidebar.video'),
        route: `/secure/video/edit/${encodeURIComponent(video.video_pool_id)}`,
        keywords: ''
      });
    }
  }
  if (users.status === 'fulfilled') {
    for (const viewer of users.value?.contents ?? []) {
      if (!viewer.id) continue;
      nextResults.push({
        id: viewer.id,
        kind: 'user',
        title: viewer.realName || viewer.nickname || viewer.email || viewer.id,
        description: viewer.email || viewer.phone || t('nav_sidebar.user_list'),
        route: `/secure/user/detail/${encodeURIComponent(viewer.id)}`,
        keywords: ''
      });
    }
  }
  if (pages.status === 'fulfilled') {
    for (const page of pages.value?.list ?? []) {
      if (!page.id) continue;
      nextResults.push({
        id: page.id,
        kind: 'page',
        title: page.pageName,
        description:
          page.description ||
          (page.status === 'published'
            ? t('home_page.published_count', { count: 1 })
            : t('nav_sidebar.custom_page')),
        route: `/secure/custom-page/edit/${encodeURIComponent(page.id)}`,
        keywords: ''
      });
    }
  }

  const normalizedKeyword = keyword.toLowerCase();
  const matchedShortcuts = shortcuts.value.filter((item) =>
    item.keywords.toLowerCase().includes(normalizedKeyword)
  );
  results.value = [...matchedShortcuts, ...nextResults].slice(0, 9);
  searching.value = false;
  searchError.value =
    matchedShortcuts.length === 0 &&
    videos.status === 'rejected' &&
    users.status === 'rejected' &&
    pages.status === 'rejected';
  activeIndex.value = results.value.length ? 0 : -1;
}

function kindLabel(kind: SearchKind) {
  if (kind === 'video') return t('nav_sidebar.video');
  if (kind === 'user') return t('nav_sidebar.user_list');
  if (kind === 'page') return t('nav_sidebar.custom_page');
  return t('home_page.search_quick_access');
}

function moveActive(delta: number) {
  if (!panelOpen.value) {
    panelOpen.value = true;
    return;
  }
  const count = visibleResults.value.length;
  if (!count) return;
  activeIndex.value = (activeIndex.value + delta + count) % count;
}

async function pick(result: SearchResult) {
  panelOpen.value = false;
  query.value = '';
  if (result.route.startsWith('#')) {
    await nextTick();
    document
      .querySelector(result.route)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  try {
    await router.push(result.route);
  } catch {
    // 访客进入受保护页面时会由路由守卫重定向到登录页。
  }
}

function submit() {
  const result = visibleResults.value[activeIndex.value];
  if (result) {
    void pick(result);
  }
}

function reset() {
  query.value = '';
  results.value = [];
  searchError.value = false;
  searching.value = false;
  panelOpen.value = false;
  input.value?.focus();
}

function retry() {
  const keyword = query.value.trim();
  if (!keyword || !hasUser.value) return;
  searching.value = true;
  searchError.value = false;
  void runSearch(keyword);
}

function closePanel() {
  panelOpen.value = false;
  activeIndex.value = 0;
}

function handleDocumentClick(event: MouseEvent) {
  if (!root.value?.contains(event.target as Node)) {
    closePanel();
  }
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    input.value?.focus();
    panelOpen.value = true;
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  requestSequence += 1;
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleGlobalKeydown);
});
</script>

<style scoped lang="scss">
.home-search {
  position: relative;
  z-index: 30;
  width: min(680px, 100%);
  margin-top: 22px;
  opacity: 0;
  transform: translateY(12px);
  animation: home-search-rise 680ms 340ms cubic-bezier(0.22, 1, 0.36, 1)
    forwards;
}

.home-search__form {
  display: flex;
  align-items: center;
  min-height: 58px;
  padding: 0 9px 0 18px;
  border: 1px solid rgb(20 184 166 / 92%);
  border-radius: 18px;
  background: rgb(255 255 255 / 92%);
  box-shadow:
    0 18px 45px rgb(15 118 110 / 10%),
    0 2px 8px rgb(15 118 110 / 5%);
  backdrop-filter: blur(18px);
  transition:
    border-color 180ms ease,
    box-shadow 180ms ease,
    background 180ms ease;
}

.home-search__form:focus-within {
  border-color: #14B8A6;
  background: #FFFFFF;
  box-shadow:
    0 20px 48px rgb(15 118 110 / 14%),
    0 0 0 4px rgb(15 118 110 / 8%);
}

.home-search__icon {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  color: #64748B;
  stroke: currentcolor;
  stroke-width: 1.8;
  stroke-linecap: round;
}

.home-search__input {
  flex: 1;
  min-width: 0;
  height: 56px;
  padding: 0 14px;
  border: 0;
  background: transparent;
  color: #172554;
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.home-search__input::-webkit-search-cancel-button {
  display: none;
}

.home-search__input::placeholder {
  color: #64748B;
}

.home-search__shortcut {
  flex: 0 0 auto;
  padding: 4px 8px;
  border: 1px solid #E7F5F3;
  border-radius: 7px;
  background: #F8FAFC;
  color: #64748B;
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 0.04em;
}

.home-search__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: #F8FAFC;
  color: #64748B;
  font-size: 20px;
  cursor: pointer;
}

.home-search__panel {
  position: absolute;
  z-index: 50;
  top: calc(100% + 8px);
  right: 0;
  left: 0;
  overflow: hidden;
  padding: 9px;
  border: 1px solid #E7F5F3;
  border-radius: 17px;
  background: rgb(255 255 255 / 98%);
  box-shadow: 0 24px 60px rgb(17 94 89 / 16%);
  backdrop-filter: blur(20px);
}

.home-search__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 9px 9px;
  color: #64748B;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.home-search__heading small {
  font: inherit;
  letter-spacing: 0;
}

.home-search__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.home-search__result {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 52px;
  padding: 7px 10px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  color: #172554;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.home-search__result.is-active {
  background: #F1F5F9;
}

.home-search__kind {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 54px;
  min-height: 24px;
  margin-right: 11px;
  border-radius: 7px;
  background: #F8FAFC;
  color: #0F766E;
  font-size: 9px;
  font-weight: 750;
}

.home-search__kind--user {
  background: #F8FAFC;
  color: #115E59;
}

.home-search__kind--page {
  background: #F8FAFC;
  color: #0F766E;
}

.home-search__kind--shortcut {
  background: #F8FAFC;
  color: #64748B;
}

.home-search__copy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.home-search__copy strong,
.home-search__copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-search__copy strong {
  color: #172554;
  font-size: 13px;
  font-weight: 620;
}

.home-search__copy small {
  margin-top: 3px;
  color: #64748B;
  font-size: 10.5px;
}

.home-search__arrow {
  margin-left: 12px;
  color: #64748B;
  font-size: 14px;
  opacity: 0;
  transform: translateX(-3px);
  transition:
    opacity 150ms ease,
    transform 150ms ease;
}

.home-search__result.is-active .home-search__arrow {
  opacity: 1;
  transform: translateX(0);
}

.home-search__loading {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
}

.home-search__loading span {
  display: block;
  height: 42px;
  border-radius: 10px;
  background: linear-gradient(90deg, #F8FAFC, #ffffff, #ffffff);
  background-size: 220% 100%;
  animation: home-search-shimmer 1.15s linear infinite;
}

.home-search__empty {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 8px;
  padding: 24px 16px;
  color: #64748B;
  font-size: 12px;
  text-align: center;
}

.home-search__empty-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
}

.home-search__empty-actions a,
.home-search__empty-actions button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  background: #FFFFFF;
  color: #172554;
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
}

.home-search__empty-actions a:first-child,
.home-search__empty-actions button:first-child {
  border-color: #172554;
  background: #172554;
  color: #FFFFFF;
}

.home-search__empty-actions a:hover,
.home-search__empty-actions button:hover {
  transform: translateY(-1px);
}

.home-search__empty strong {
  color: #475569;
  font-size: 13px;
}

.home-search__empty p {
  margin: 0;
  line-height: 1.6;
}

.home-search__empty button {
  padding: 6px 12px;
  border: 1px solid #E7F5F3;
  border-radius: 8px;
  background: #FFFFFF;
  color: #0F766E;
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}

.home-search-panel-enter-active,
.home-search-panel-leave-active {
  transition:
    opacity 150ms ease,
    transform 190ms cubic-bezier(0.22, 1, 0.36, 1);
}

.home-search-panel-enter,
.home-search-panel-leave-to {
  opacity: 0;
  transform: translateY(-5px) scale(0.99);
}

@keyframes home-search-rise {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes home-search-shimmer {
  to {
    background-position: -220% 0;
  }
}

@media (width <= 720px) {
  .home-search {
    width: 100%;
    margin-top: 18px;
  }

  .home-search__form {
    min-height: 52px;
    padding-left: 14px;
    border-radius: 15px;
  }

  .home-search__input {
    height: 50px;
    padding: 0 10px;
    font-size: 13px;
  }

  .home-search__shortcut {
    display: none;
  }

  .home-search__panel {
    border-radius: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-search,
  .home-search__loading span {
    animation: none;
  }

  .home-search__form,
  .home-search__arrow,
  .home-search-panel-enter-active,
  .home-search-panel-leave-active {
    transition: none;
  }
}
</style>
