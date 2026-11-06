<template>
  <div class="pdf-section learning-material-panel">
    <!-- 1 份 → 直接逐页阅读（D7-4 / D9-2）；点击页卡进全屏预览 -->
    <template v-if="items.length === 1">
      <LearningMaterialReader
        :url="items[0].fileUrl"
        :title="items[0].title"
        :themed="themed"
        :scroll-root="scrollRoot"
        :preview-visible="previewVisible"
        @open="openPreviewForReader"
      />
    </template>
    <!-- ≥2 份 → 列表（超级二维码样式），点条目进全屏预览（D7-5 / D7-6） -->
    <template v-else-if="items.length >= 2">
      <LearningMaterialList
        :items="items"
        @open="openPreview"
        @download="downloadItem"
      />
    </template>
    <!-- 0 份 → 空态（D9-4 / §6.5） -->
    <div v-else class="cib-empty">
      <img src="/images/blank.png" :alt="t('pdfEmpty')" class="cib-empty-image">
      <p class="cib-empty-text">{{ t('pdfEmpty') }}</p>
    </div>

    <LearningMaterialPreview
      :visible="previewVisible"
      :url="previewUrl"
      :title="previewTitle"
      :initial-page="previewPage"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { LearningMaterialItem } from '~/apis/types'
import LearningMaterialReader from '~/components/learning-material-reader.vue'
import LearningMaterialList from '~/components/learning-material-list.vue'
import LearningMaterialPreview from '~/components/learning-material-preview.vue'
import { sanitizePdfDownloadFilename } from '~/utils/pdfMaterialAsset'

const props = withDefaults(
  defineProps<{
    items: LearningMaterialItem[]
    /** 新模版（主题）呈现；老模板传 false 保持原有视觉语言（D13） */
    themed?: boolean
    /** 内滚区（新模版播放页）；缺省由 reader 自行解析最近的滚动容器 */
    scrollRoot?: HTMLElement | null
  }>(),
  {
    themed: false,
    scrollRoot: null
  }
)

const { t } = useAppI18n()

const previewVisible = ref(false)
const previewUrl = ref('')
const previewTitle = ref('')
const previewPage = ref(0)

function openPreview(item: LearningMaterialItem) {
  previewUrl.value = item.fileUrl
  previewTitle.value = item.title
  previewPage.value = 0
  previewVisible.value = true
}

function openPreviewForReader(pageIndex: number) {
  const item = props.items[0]
  if (!item) return
  previewUrl.value = item.fileUrl
  previewTitle.value = item.title
  previewPage.value = pageIndex
  previewVisible.value = true
}

/**
 * 列表右侧下载按钮：先 fetch 成 blob 走 a[download]（跨域也能落成本地文件），
 * 失败再退化为新窗口打开（与超级二维码 pdf 列表口径一致，D4）。
 */
async function downloadItem(item: LearningMaterialItem) {
  if (!item?.fileUrl) return
  const filename = sanitizePdfDownloadFilename(item.title || 'document')
  try {
    const response = await fetch(item.fileUrl, { mode: 'cors' })
    if (!response.ok) throw new Error('network')
    const blob = await response.blob()
    const blobUrl = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = filename
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(blobUrl)
  } catch {
    const anchor = document.createElement('a')
    anchor.href = item.fileUrl
    anchor.target = '_blank'
    anchor.rel = 'noopener noreferrer'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  }
}
</script>

<style scoped>
/* 空态文字：与共用壳 .cib-empty-text 同口径（12px / --col-text-2） */
.cib-empty {
  padding: 40px 0;
  text-align: center;
}

.cib-empty-image {
  width: 120px;
  opacity: 0.6;
}

.cib-empty-text {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--col-text-2, #999);
}
</style>
