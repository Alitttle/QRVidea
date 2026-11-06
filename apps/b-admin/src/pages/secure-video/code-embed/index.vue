<template>
  <unify-dialog
    v-if="video"
    :value="value"
    :video="video"
    :title="t('video_more_modal.embed_title')"
    @change="onVisibleChange"
  >
    <!-- 右侧代码调用卡片 -->
    <div class="right-section">
      <div class="code-card">
        <div class="card-header">
          <div>
            <span>{{ t('video_more_modal.embed_label_multi') }}</span>
            <a
              class="card-link"
              v-if="embedHelpUrls.info1"
              :href="embedHelpUrls.info1"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('video_more_modal.embed_tutorial') }}
            </a>
          </div>
          <cuplayer-button
            type="operate"
            class="copy-btn"
            @click="copyCode(multiCode)"
          >
            {{ t('video_more_modal.embed_copy') }}
          </cuplayer-button>
        </div>
        <div class="code-box">
          <pre>{{ multiCode }}</pre>
        </div>
      </div>
      <div class="code-card">
        <div class="card-header">
          <div>
            <span>{{ t('video_more_modal.embed_label_iframe') }}</span>
            <a
              class="card-link"
              v-if="embedHelpUrls.info2"
              :href="embedHelpUrls.info2"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('video_more_modal.embed_tutorial') }}
            </a>
          </div>
          <cuplayer-button
            type="operate"
            class="copy-btn"
            @click="copyCode(iframeCode)"
          >
            {{ t('video_more_modal.embed_copy') }}
          </cuplayer-button>
        </div>
        <div class="code-box">
          <pre>{{ iframeCode }}</pre>
        </div>
      </div>
      <div class="code-card">
        <div class="card-header">
          <div>
            <span>{{ t('video_more_modal.embed_label_watch_link') }}</span>
            <a
              class="card-link"
              v-if="embedHelpUrls.info3"
              :href="embedHelpUrls.info3"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('video_more_modal.embed_tutorial') }}
            </a>
          </div>
          <cuplayer-button
            type="operate"
            class="copy-btn"
            @click="copyCode(videoUrl)"
          >
            {{ t('video_more_modal.embed_copy') }}
          </cuplayer-button>
        </div>
        <div class="code-box">
          <pre>{{ videoUrl }}</pre>
        </div>
      </div>
    </div>
  </unify-dialog>
</template>

<script setup lang="ts">
import { Toast } from '@polyv/polyv-ui/lib-admin';
import {
  copyTextToClipboard,
  getIframeCode,
  getMultiTerminalCode,
  getPreviewLink
} from '@/tools/common';
import type { GetVideoListItem } from '@/types/secure-video';
import { computed } from 'vue';
import UnifyDialog from '@/pages/secure-video/unify-dialog/index.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';
import { docsUrl } from '@/constants/brand';

const { t } = useI18n();

/** 嵌入代码教程：仅在部署方配置了自有文档站（VITE_DOCS_URL）时展示，否则隐藏入口 */
const EMBED_HELP_DOC_PATH = 'help/help-website-code.html';
const embedHelpUrls = {
  info1: docsUrl(EMBED_HELP_DOC_PATH + '?tid=info1'),
  info2: docsUrl(EMBED_HELP_DOC_PATH + '?tid=info2'),
  info3: docsUrl(EMBED_HELP_DOC_PATH + '?tid=info3')
};

interface Props {
  value: boolean;
  video: GetVideoListItem;
}

const props = defineProps<Props>();
const emit = defineEmits(['input']);

function onVisibleChange(val: boolean) {
  emit('input', val);
}

const multiCode = computed(() => getMultiTerminalCode(props.video));
const iframeCode = computed(() => getIframeCode(props.video));
const videoUrl = computed(() => getPreviewLink(props.video.video_pool_id));

function copyCode(text: string) {
  copyTextToClipboard(text).then((ok) => {
    if (ok) {
      Toast.success(t('video_more_modal.embed_toast_copied'));
    }
  });
}
</script>

<style lang="scss" scoped>
.right-section {
  flex: 2;
  display: flex;
  flex-direction: column;
  gap: 20px;

  .code-card {
    border-radius: 4px;
    margin-bottom: 0;
    padding: 5px;
    box-sizing: border-box;

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 15px;
      font-weight: 500;
      color: #172554;

      .card-link {
        color: #0F766E;
        font-size: 13px;
        text-decoration: underline;
        cursor: pointer;
      }
    }

    .code-box {
      border: 1px solid #F1F5F9;
      background: #FFF7ED;
      border-radius: 4px;
      padding: 12px;
      margin-bottom: 12px;
      font-size: 13px;
      color: #172554;
      overflow-x: auto;
      margin-top: 8px;

      pre {
        margin: 0;
        white-space: pre-wrap;
        word-break: break-all;
        font-family: 'Fira Mono', Consolas, monospace;
        background: none;
      }
    }
  }
}
</style>
