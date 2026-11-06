<template>
  <div class="learn-material-list">
    <div
      v-for="(item, index) in items"
      :key="item.materialId || index"
      class="learn-material-list__item"
    >
      <button
        type="button"
        class="learn-material-list__open"
        @click="emit('open', item)"
      >
        <span class="learn-material-list__icon">PDF</span>
        <span class="learn-material-list__body">
          <span class="learn-material-list__title">
            {{ item.title || defaultTitle }}
          </span>
          <span class="learn-material-list__meta">
            {{ formatFileSize(item.fileSize) }}
          </span>
        </span>
      </button>
      <button
        type="button"
        class="learn-material-list__download"
        :aria-label="t('learnMaterialDownload')"
        @click="emit('download', item)"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="M7 11l5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LearningMaterialItem } from '~/apis/types'

withDefaults(
  defineProps<{
    items: LearningMaterialItem[]
    /** 标题兜底（资料标题为空时） */
    defaultTitle?: string
  }>(),
  {
    defaultTitle: 'PDF'
  }
)

const emit = defineEmits<{
  (e: 'open' | 'download', item: LearningMaterialItem): void
}>()

const { t } = useAppI18n()

/** 文件大小格式化（与超级二维码 formatPdfFileSize 口径一致） */
function formatFileSize(bytes: number | undefined): string {
  if (bytes == null || bytes === 0) return '-'
  const units = ['B', 'KB', 'MB', 'GB']
  let size = Number(bytes)
  let unitIndex = 0
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }
  const decimals = unitIndex === 0 ? 0 : size < 10 && unitIndex > 0 ? 2 : 1
  return `${size.toFixed(decimals)} ${units[unitIndex]}`
}
</script>

<style scoped>
/* 视觉基准 = 超级二维码 PDF 列表（§3.3 / D3），色值优先走主题变量 */
.learn-material-list {
  background: var(--col-card-bg, #fff);
  border-radius: 12px;
  border: 1px solid #f0f0f0;
  box-shadow: 0 2px 12px rgba(0, 0, 0, .08);
  overflow: hidden;
}

.learn-material-list__item {
  display: flex;
  align-items: stretch;
  width: 100%;
  box-sizing: border-box;
  border-bottom: 1px solid #f0f0f0;
  background: var(--col-card-bg, #fff);
}

.learn-material-list__item:last-child {
  border-bottom: none;
}

.learn-material-list__open {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  min-height: 48px;
  padding: 14px 0 14px 16px;
  gap: 14px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.learn-material-list__open:active {
  background: #fafafa;
}

.learn-material-list__icon {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 6px;
  background: #e5252a;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .5px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.learn-material-list__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
}

.learn-material-list__title {
  font-size: 15px;
  line-height: 1.35;
  color: var(--col-text-1, #1a1a1a);
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.learn-material-list__meta {
  font-size: 13px;
  line-height: 1.5;
  color: var(--col-text-2, #8c8c8c);
}

.learn-material-list__download {
  flex-shrink: 0;
  align-self: stretch;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 14px;
  min-width: 48px;
  border: none;
  border-left: 1px solid #f0f0f0;
  background: var(--col-card-bg, #fff);
  color: #e5252a;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.learn-material-list__download:active {
  background: #fafafa;
}

.learn-material-list__download svg {
  display: block;
  width: 20px;
  height: 20px;
}
</style>
