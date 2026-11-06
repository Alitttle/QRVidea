<template>
  <div class="column-inline-body">
    <!-- 标题单行省略 -->
    <div class="cib-header">
      <h2 class="cib-title">{{ columnTitle }}</h2>
      <!-- 简介单行省略 + 行尾展开/收起（展开显示全文） -->
      <div class="cib-intro-row" :class="{ 'is-expanded': introExpanded }">
        <p ref="introRef" class="cib-intro">{{ columnIntro }}</p>
        <button
          v-if="introOverflowed || introExpanded"
          type="button"
          class="cib-intro-toggle"
          @click="introExpanded = !introExpanded"
        >
          {{ introExpanded ? t('introCollapse') : t('introExpand') }}
        </button>
      </div>
    </div>

    <!-- tabs(详情|目录|PDF) 与视频列表保持内联；PDF tab 仅播放页传入 showPdfTab 时出现（D12） -->
    <div class="cib-tabs">
      <button
        type="button"
        class="cib-tab"
        :class="{ active: activeTab === 'detail' }"
        @click="emit('update:activeTab', 'detail')"
      >
        <span class="cib-tab-label">{{ t('tabDetail') }}</span>
      </button>
      <button
        type="button"
        class="cib-tab"
        :class="{ active: activeTab === 'catalog' }"
        @click="emit('update:activeTab', 'catalog')"
      >
        <span class="cib-tab-label">{{ t('tabCatalog') }}</span>
      </button>
      <!-- 固定出现（不管当前视频有无 PDF，D12 二次修正）；标签用 tabPdf（3 字符三等分不挤，D13） -->
      <button
        v-if="showPdfTab"
        type="button"
        class="cib-tab"
        :class="{ active: activeTab === 'pdf' }"
        @click="emit('update:activeTab', 'pdf')"
      >
        <span class="cib-tab-label">{{ t('tabPdf') }}</span>
      </button>
    </div>

    <div v-show="activeTab === 'detail'" class="cib-detail">
      <SafeHtml :html="columnDescHtml" class-name="detail-text" />
    </div>

    <div v-show="activeTab === 'catalog'" class="cib-catalog">
      <div v-if="!videos || videos.length === 0" class="cib-empty">
        <img src="/images/blank.png" :alt="t('emptyNoVideoAlt')" class="cib-empty-image">
      </div>
      <template v-else>
        <button
          v-for="(video, index) in videos"
          :key="video.id"
          type="button"
          class="cib-item"
          :class="{ 'is-current': video.id === currentVideoId }"
          @click="emit('select-video', video)"
        >
          <span class="cib-thumb">
            <img :src="addWebpProcess(video.thumbnail)" :alt="video.title">
            <span class="cib-play-icon" />
            <span class="cib-duration">{{ video.duration }}</span>
          </span>
          <span class="cib-item-body">
            <span class="cib-item-title">{{ video.title }}</span>
            <span class="cib-item-meta">
              <span class="cib-no">{{ t('catalogNo', { no: String(index + 1).padStart(2, '0') }) }}</span>
              <span class="cib-meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                {{ video.viewCount }}
              </span>
              <span class="cib-meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                {{ video.updateTime }}
              </span>
            </span>
          </span>
        </button>
        <div v-if="loadingMore" class="cib-loading">
          {{ t('loadMoreVideos') }}
        </div>
        <div v-else-if="!hasMore && videos.length > 0" class="cib-loading">
          {{ t('allVideosLoaded') }}
        </div>
      </template>
    </div>

    <!-- PDF tab 内容区（D12/D13）：有 PDF = 播放页经 #pdf 槽整体搬入现有区块；
         无 PDF = 槽缺省 → 走 fallback 空态（blank.png + 一行可见文字 pdfEmpty，D13）。
         v-if="showPdfTab"：列表页没有 PDF tab 时不渲染本面板（否则隐藏面板里的 blank.png 仍会被请求）。
         用 v-show 而非 v-if 控制面板显隐：PDF 逐页懒加载的 IntersectionObserver 需要卡片一直在 DOM 里。 -->
    <div v-if="showPdfTab" v-show="activeTab === 'pdf'" class="cib-pdf">
      <slot name="pdf">
        <div class="cib-empty">
          <img src="/images/blank.png" :alt="t('pdfEmpty')" class="cib-empty-image">
          <p class="cib-empty-text">{{ t('pdfEmpty') }}</p>
        </div>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { Video } from '~/utils/mockData'
import { addWebpProcess } from '~/utils/imageUrl'

/** tab 值类型（D12：新模版播放页多一个 pdf） */
export type ColumnInlineTab = 'detail' | 'catalog' | 'pdf'

/**
 * 新模版（NewColumnTemplate）共享壳：标题/简介/tabs/列表（图1-2、图1-3）。
 * 列表页与播放页共用；主题令牌从专栏页根节点 data-theme 继承。
 * legacy（whiteSlide）两页不使用本组件。
 */
withDefaults(
  defineProps<{
    columnTitle: string
    columnIntro: string
    columnDescHtml: string
    videos: Video[]
    activeTab: ColumnInlineTab
    /** 是否出现第三个 PDF tab（仅播放页传 true；列表页不传 → 仍两 tab，D12） */
    showPdfTab?: boolean
    currentVideoId?: string | null
    loadingMore?: boolean
    hasMore?: boolean
  }>(),
  {
    showPdfTab: false,
    currentVideoId: null,
    loadingMore: false,
    hasMore: false,
  },
)

const emit = defineEmits<{
  (e: 'update:activeTab', tab: ColumnInlineTab): void
  (e: 'select-video', video: Video): void
}>()

const { t } = useAppI18n()

const introExpanded = ref(false)
const introOverflowed = ref(false)
const introRef = ref<HTMLElement | null>(null)

function measureIntroOverflow() {
  const el = introRef.value
  if (!el) {
    return
  }
  // 单行省略态下 scrollWidth 超出 clientWidth 即需要「展开」入口
  introOverflowed.value = el.scrollWidth > el.clientWidth + 1
}

onMounted(() => {
  measureIntroOverflow()
  if (import.meta.client) {
    window.addEventListener('resize', measureIntroOverflow)
  }
})

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('resize', measureIntroOverflow)
  }
})
</script>

<style scoped>
.column-inline-body {
  background: var(--col-card-bg, #fff);
}

.cib-header {
  padding: 16px 16px 12px;
}

/* 标题单行省略 */
.cib-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--col-text-1, #111);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cib-intro-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 简介单行省略；展开后显示全文 */
.cib-intro {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 14px;
  color: var(--col-text-2, #666);
  line-height: 1.5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cib-intro-row.is-expanded .cib-intro {
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
}

.cib-intro-toggle {
  flex-shrink: 0;
  border: none;
  background: none;
  padding: 0;
  font-size: 14px;
  color: var(--col-text-1, #111);
  cursor: pointer;
}

.cib-tabs {
  display: flex;
  border-bottom: 1px solid #eee;
  background: var(--col-card-bg, #fff);
}

.cib-tab {
  flex: 1;
  border: none;
  background: none;
  padding: 12px 0 10px;
  font-size: 15px;
  color: var(--col-text-2, #999);
  cursor: pointer;
  position: relative;
}

.cib-tab.active {
  color: var(--col-text-1, #111);
  font-weight: 600;
}

/* 强调色 = tab 下划线（D5） */
.cib-tab.active::after {
  content: '';
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: 0;
  width: 24px;
  height: 3px;
  border-radius: 2px;
  background: var(--col-accent, #1890ff);
}

.cib-detail {
  padding: 16px;
  background: var(--col-card-bg, #fff);
}

/* PDF tab 内容区（D12/D13）：与 .cib-detail 同底同内边距；
 * PDF 区块自身的白底/margin/padding 由播放页 themed 覆写归零（§4.6.5） */
.cib-pdf {
  padding: 16px;
  background: var(--col-card-bg, #fff);
}

.cib-empty {
  padding: 40px 0;
  text-align: center;
}

.cib-empty-image {
  width: 120px;
  opacity: 0.6;
}

/* 空态可见文字（D13：比目录空态多一行文字，用于与「加载失败」区分）；
 * 字号/颜色跟 .cib-loading */
.cib-empty-text {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--col-text-2, #999);
}

.cib-item {
  display: flex;
  gap: 12px;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  padding: 12px 16px;
  border: none;
  border-bottom: 1px solid #f0f0f0;
  background: var(--col-card-bg, #fff);
  text-align: left;
  cursor: pointer;
}

.cib-thumb {
  position: relative;
  flex-shrink: 0;
  width: 132px;
  aspect-ratio: 16 / 9;
  border-radius: 4px;
  overflow: hidden;
  background: #f0f0f0;
}

/* 当前播放项 = 缩略图 2px 强调色描边（D5 / 图1-3） */
.cib-item.is-current .cib-thumb {
  outline: 2px solid var(--col-accent, #1890ff);
  outline-offset: -2px;
}

.cib-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cib-play-icon {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 28px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
}

.cib-play-icon::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-40%, -50%);
  border-left: 9px solid #fff;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
}

.cib-duration {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 1px 4px;
  border-radius: 2px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 11px;
  line-height: 1.4;
}

.cib-item-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 标题两行 */
.cib-item-title {
  font-size: 14px;
  color: var(--col-text-1, #111);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  word-break: break-word;
}

/* 当前播放项标题变色（D5 / 图1-3） */
.cib-item.is-current .cib-item-title {
  color: var(--col-accent-strong, #096dd9);
}

.cib-item-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--col-text-2, #666);
}

/* NO.xx 序号徽标；当前播放项用 accent-soft 底（图1-3） */
.cib-no {
  padding: 1px 6px;
  border-radius: 2px;
  background: #f0f0f0;
  color: var(--col-text-2, #666);
  font-size: 11px;
  line-height: 1.5;
}

.cib-item.is-current .cib-no {
  background: var(--col-accent-soft, #f0f7ff);
  color: var(--col-accent-strong, #096dd9);
}

.cib-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.cib-meta-item svg {
  flex-shrink: 0;
}

.cib-loading {
  padding: 16px 0;
  text-align: center;
  font-size: 12px;
  color: var(--col-text-2, #999);
}

/* ========== PC / 平板适配（≥768px，§4.5.2 / D9）==========
 * 1:1 对齐 baseline legacy 的 PC 语言（列表页信息卡片 / tabs / 目录卡片 / 列表项 / 缩略图的 PC 值），
 * 让两种模版在 PC 上观感一致。只挂本组件自有选择器（§4.5.0 第 1 条白名单），不碰 baseline 共享选择器；
 * 写在移动端规则之后，源码序在后 → 同特异性下覆盖生效。
 * hover 底色一律走 var(--col-accent-soft)，让 4 套色板各自协调（D9，不硬编码灰底）。
 * hover 态只在本块内出现，移动端不引入 hover 粘滞态。 */
@media (min-width: 768px) {
  /* 卡片化 + 限宽 960 居中（与列表页封面卡片同宽同左，不再割裂）。
   * 勿加 overflow:hidden 裁圆角：会阻断整页纵向滚动（§4.5.0 第 6 条）。 */
  .column-inline-body {
    max-width: 960px;
    margin: 16px auto 0;
    background: var(--col-card-bg, #fff);
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }

  .cib-header {
    padding: 24px 28px 16px;
  }

  .cib-title {
    font-size: 22px;
  }

  /* 简介仍单行省略；溢出判定由既有 measureIntroOverflow + resize 监听处理 PC 宽度变化 */
  .cib-intro {
    font-size: 15px;
  }

  /* tabs 在卡片内部，不设独立圆角（D9） */
  .cib-tab {
    height: 48px;
    font-size: 15px;
    transition: color 0.2s, background 0.2s;
  }

  .cib-tab.active::after {
    width: 28px;
    height: 4px;
  }

  .cib-tab:hover:not(.active) {
    background: var(--col-accent-soft, #fafafa);
    color: var(--col-text-2, #666);
  }

  /* 详情 tab 正文内边距对齐 baseline .detail-content（D11 第 2 条） */
  .cib-detail {
    padding: 24px 28px;
  }

  /* PDF tab 内容区跟随详情 tab 的 PC 内边距 */
  .cib-pdf {
    padding: 24px 28px;
  }

  /* PC 单列，≥1100px 升双列（见下方块） */
  .cib-catalog {
    display: grid;
    grid-template-columns: 1fr;
    gap: 4px;
    padding: 8px;
  }

  /* 去掉 1px 分隔线、改圆角项（对齐 baseline 列表项的 PC 值） */
  .cib-item {
    border-bottom: none;
    border-radius: 8px;
    gap: 14px;
    padding: 12px;
    transition: background 0.15s;
  }

  .cib-item:hover:not(.is-current) {
    background: var(--col-accent-soft, #f5f7fa);
  }

  /* 132px → 160px；aspect-ratio 16/9 保持 → 160×90，对齐 baseline 大屏缩略图值 */
  .cib-thumb {
    width: 160px;
  }

  /* 空态 / 加载提示在双列下跨列 */
  .cib-empty,
  .cib-loading {
    grid-column: 1 / -1;
  }
}

/* ========== 大屏：目录双列（≥1100px，D8 / D9，与 baseline 大屏断点一致）========== */
@media (min-width: 1100px) {
  .cib-catalog {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
