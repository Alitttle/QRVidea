<template>
  <div class="column-album-page">
    <header class="column-album-page__header">
      <div>
        <span class="column-album-page__eyebrow">CONTENT COLLECTIONS</span>
        <h1>{{ t('nav_sidebar.column_album') }}</h1>
        <p>{{ t('column_album_page.description') }}</p>
      </div>
      <div class="column-album-page__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'columns' ? 'true' : 'false'"
          :class="{ 'is-active': activeTab === 'columns' }"
          @click="setTab('columns')"
        >
          {{ t('column_album_page.tab_columns') }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'albums' ? 'true' : 'false'"
          :class="{ 'is-active': activeTab === 'albums' }"
          @click="setTab('albums')"
        >
          {{ t('column_album_page.tab_albums') }}
        </button>
      </div>
    </header>

    <div class="column-album-page__content">
      <keep-alive>
        <component :is="activeComponent" />
      </keep-alive>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import VideoColumnPage from '@/pages/video-column/index.vue';
import AlbumCollection from '@/pages/secure-album/album-collection.vue';

type CollectionTab = 'columns' | 'albums';

const router = useRouter();
const { t } = useI18n();
const requestedTab = router.currentRoute.query.tab;
const activeTab = ref<CollectionTab>(
  requestedTab === 'albums' ? 'albums' : 'columns'
);
const activeComponent = computed(() =>
  activeTab.value === 'albums' ? AlbumCollection : VideoColumnPage
);

function setTab(tab: CollectionTab) {
  if (activeTab.value === tab) return;
  activeTab.value = tab;
  void router.replace({
    path: '/secure/column-album',
    query: tab === 'albums' ? { tab: 'albums' } : {}
  });
}
</script>

<style scoped lang="scss">
.column-album-page {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 0;
  height: 100%;
  flex-direction: column;
  gap: 14px;
}

.column-album-page__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex: 0 0 auto;
  gap: 24px;
  padding: 18px 20px;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background:
    radial-gradient(circle at 92% 5%, rgb(20 184 166 / 10%), transparent 28%),
    linear-gradient(135deg, #F8FCFA, #FFFFFF);
}

.column-album-page__eyebrow {
  display: block;
  margin-bottom: 6px;
  color: #0F766E;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

.column-album-page__header h1 {
  margin: 0;
  color: #172554;
  font-size: 23px;
  font-weight: 720;
  letter-spacing: -0.03em;
}

.column-album-page__header p {
  margin: 6px 0 0;
  color: #64748B;
  font-size: 11px;
  line-height: 1.6;
}

.column-album-page__tabs {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
  padding: 4px;
  border-radius: 11px;
  background: #F1F7F5;
}

.column-album-page__tabs button {
  min-height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #64748B;
  font-family: inherit;
  font-size: 12px;
  font-weight: 620;
  cursor: pointer;
}

.column-album-page__tabs button.is-active {
  background: #FFFFFF;
  box-shadow: 0 3px 10px rgb(15 118 110 / 9%);
  color: #0F766E;
}

.column-album-page__tabs button:focus-visible {
  outline: 2px solid #0F766E;
  outline-offset: 2px;
}

.column-album-page__content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.column-album-page__content > * {
  height: 100%;
}

@media (width <= 760px) {
  .column-album-page__header {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
    padding: 15px;
  }

  .column-album-page__tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
