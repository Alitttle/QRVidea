<template>
  <div class="rte-toolbar-wrapper">
    <div
      class="rte-toolbar"
      :class="{ 'rte-toolbar--disabled': !rteState.active }"
      @mousedown="() => startToolbarInteraction()"
    >
      <div class="rte-toolbar-row">
        <!-- Source Code -->
        <!-- <button
          class="rte-btn"
          title="源代码"
          @mousedown.prevent
          @click="toggleSourceCode"
        >
          &lt;/&gt;
        </button>
        <span class="rte-divider"></span> -->
        <!-- Heading -->
        <select
          class="rte-select"
          title="标题"
          @mousedown="saveRteSelection"
          @change="handleHeading"
        >
          <option value="">H</option>
          <option value="H1">H1</option>
          <option value="H2">H2</option>
          <option value="H3">H3</option>
          <option value="H4">H4</option>
          <option value="H5">H5</option>
          <option value="H6">H6</option>
          <option value="P">正文</option>
        </select>
        <!-- Bold -->
        <button
          class="rte-btn"
          :class="{ active: rteState.isBold }"
          title="加粗"
          @mousedown.prevent
          @click="execRteCommand('bold')"
        >
          <strong>B</strong>
        </button>
        <!-- Font Size -->
        <select
          class="rte-select rte-select--narrow"
          title="字号"
          @mousedown="saveRteSelection"
          @change="handleFontSize"
        >
          <option value="">T</option>
          <option value="1">极小</option>
          <option value="2">较小</option>
          <option value="3">正常</option>
          <option value="4">较大</option>
          <option value="5">大</option>
          <option value="6">很大</option>
          <option value="7">极大</option>
        </select>
        <!-- Font Family -->
        <select
          class="rte-select"
          title="字体"
          @mousedown="saveRteSelection"
          @change="handleFontFamily"
        >
          <option value="">字体</option>
          <option value="Arial">Arial</option>
          <option value="PingFang SC">苹方</option>
          <option value="Microsoft YaHei">微软雅黑</option>
          <option value="SimSun">宋体</option>
          <option value="SimHei">黑体</option>
          <option value="KaiTi">楷体</option>
          <option value="Times New Roman">Times</option>
          <option value="Courier New">Courier</option>
        </select>
        <!-- Italic -->
        <button
          class="rte-btn"
          :class="{ active: rteState.isItalic }"
          title="斜体"
          @mousedown.prevent
          @click="execRteCommand('italic')"
        >
          <em>I</em>
        </button>
        <!-- Underline -->
        <button
          class="rte-btn"
          :class="{ active: rteState.isUnderline }"
          title="下划线"
          @mousedown.prevent
          @click="execRteCommand('underline')"
        >
          <span style="text-decoration: underline">U</span>
        </button>
        <!-- Strikethrough -->
        <button
          class="rte-btn"
          :class="{ active: rteState.isStrikethrough }"
          title="删除线"
          @mousedown.prevent
          @click="execRteCommand('strikeThrough')"
        >
          <span style="text-decoration: line-through">S</span>
        </button>
        <!-- AI 改写文本 -->
        <button
          v-if="llmEnabled"
          class="rte-btn"
          :title="i18n.t('custom_page_editor.llm_title')"
          @mousedown.prevent
          @click="openLlmModifyDialog"
        >
          <span v-html="toolbarIcons.llmText"></span>
        </button>
        <span class="rte-divider"></span>
        <!-- Align Left -->
        <button
          class="rte-btn"
          title="左对齐"
          @mousedown.prevent
          @click="execRteCommand('justifyLeft')"
        >
          <span v-html="toolbarIcons.alignLeft"></span>
        </button>
        <!-- Align Center -->
        <button
          class="rte-btn"
          title="居中对齐"
          @mousedown.prevent
          @click="execRteCommand('justifyCenter')"
        >
          <span v-html="toolbarIcons.alignCenter"></span>
        </button>
        <!-- Horizontal Rule -->
        <button
          class="rte-btn"
          title="分割线"
          @mousedown.prevent
          @click="execRteCommand('insertHorizontalRule')"
        >
          <span v-html="toolbarIcons.hr"></span>
        </button>
        <span class="rte-divider"></span>
        <!-- Text Color -->
        <button
          class="rte-btn rte-color-btn"
          title="文字颜色"
          @mousedown.prevent
          @click="openTextColorPicker"
        >
          <span
            class="rte-color-indicator"
            :style="{ borderBottomColor: textColor }"
          >
            A
          </span>
        </button>
        <input
          ref="textColorInputRef"
          v-model="textColor"
          type="color"
          class="rte-color-input"
          @input="handleTextColor"
          @change="finalizeTextColorPicker"
        />
        <!-- Background Color -->
        <button
          class="rte-btn rte-color-btn"
          title="背景颜色"
          @mousedown.prevent
          @click="openBgColorPicker"
        >
          <span class="rte-bg-indicator" :style="{ backgroundColor: bgColor }">
            A
          </span>
        </button>
        <input
          ref="bgColorInputRef"
          v-model="bgColor"
          type="color"
          class="rte-color-input"
          @input="handleBgColor"
          @change="finalizeBgColorPicker"
        />
        <span class="rte-divider"></span>
        <!-- Link -->
        <button
          class="rte-btn"
          title="插入链接"
          @mousedown.prevent
          @click="handleLink"
        >
          <span v-html="toolbarIcons.link"></span>
        </button>
        <!-- Unlink -->
        <button
          class="rte-btn"
          title="取消链接"
          @mousedown.prevent
          @click="execRteCommand('unlink')"
        >
          <span v-html="toolbarIcons.unlink"></span>
        </button>
        <span class="rte-divider"></span>
        <!-- Ordered List -->
        <button
          class="rte-btn"
          :class="{ active: rteState.isOrderedList }"
          title="有序列表"
          @mousedown.prevent
          @click="execRteCommand('insertOrderedList')"
        >
          <span v-html="toolbarIcons.orderedList"></span>
        </button>
        <!-- Unordered List -->
        <button
          class="rte-btn"
          :class="{ active: rteState.isUnorderedList }"
          title="无序列表"
          @mousedown.prevent
          @click="execRteCommand('insertUnorderedList')"
        >
          <span v-html="toolbarIcons.unorderedList"></span>
        </button>
        <span class="rte-divider"></span>
        <!-- Image -->
        <button
          class="rte-btn"
          title="插入图片"
          @mousedown.prevent
          @click="handleInsertImage"
        >
          <span v-html="toolbarIcons.image"></span>
        </button>
        <!-- Table -->
        <button
          class="rte-btn"
          title="插入表格"
          @mousedown.prevent
          @click="handleInsertTable"
        >
          <span v-html="toolbarIcons.table"></span>
        </button>
        <span class="rte-divider"></span>
        <!-- Undo -->
        <button
          class="rte-btn"
          title="撤销"
          @mousedown.prevent
          @click="execRteCommand('undo')"
        >
          <span v-html="toolbarIcons.undo"></span>
        </button>
        <!-- Redo -->
        <button
          class="rte-btn"
          title="重做"
          @mousedown.prevent
          @click="execRteCommand('redo')"
        >
          <span v-html="toolbarIcons.redo"></span>
        </button>
        <span class="rte-divider"></span>
        <!-- Fullscreen -->
        <button
          class="rte-btn"
          title="全屏"
          @mousedown.prevent
          @click="$emit('toggle-fullscreen')"
        >
          <span
            v-html="
              isFullscreen
                ? toolbarIcons.exitFullscreen
                : toolbarIcons.fullscreen
            "
          ></span>
        </button>
      </div>
    </div>

    <!-- LLM 文本改写 -->
    <div v-if="llmDialogVisible" class="llm-text-modal">
      <div class="llm-text-overlay" @click="closeLlmModifyDialog"></div>
      <div class="llm-text-content" @mousedown.stop>
        <div class="llm-text-header">
          <span>{{ i18n.t('custom_page_editor.llm_title') }}</span>
          <button type="button" @click="closeLlmModifyDialog">&times;</button>
        </div>
        <div class="llm-text-body">
          <label class="llm-text-label">
            {{ i18n.t('custom_page_editor.llm_source_label') }}
          </label>
          <textarea
            class="llm-text-field llm-text-field--from-canvas"
            :value="llmSourceText"
            readonly
            rows="4"
            :placeholder="i18n.t('custom_page_editor.llm_source_placeholder')"
          ></textarea>
          <label class="llm-text-label">
            {{ i18n.t('custom_page_editor.llm_prompt_label') }}
          </label>
          <textarea
            v-model="llmPrompt"
            class="llm-text-field"
            rows="3"
            :placeholder="i18n.t('custom_page_editor.llm_prompt_placeholder')"
          ></textarea>
          <div class="llm-text-actions-row">
            <button
              type="button"
              class="llm-text-btn llm-text-btn--primary"
              :disabled="llmStreamLoading"
              @click="runLlmModify"
            >
              {{
                llmStreamLoading
                  ? i18n.t('custom_page_editor.llm_generating')
                  : i18n.t('custom_page_editor.llm_generate')
              }}
            </button>
          </div>
          <label class="llm-text-label">
            {{ i18n.t('custom_page_editor.llm_result_label') }}
          </label>
          <textarea
            v-model="llmOutput"
            class="llm-text-field"
            rows="8"
            :placeholder="i18n.t('custom_page_editor.llm_result_placeholder')"
          ></textarea>
          <p v-if="llmErrorMsg" class="llm-text-error">{{ llmErrorMsg }}</p>
        </div>
        <div class="llm-text-footer">
          <button
            type="button"
            class="llm-text-btn"
            @click="closeLlmModifyDialog"
          >
            {{ i18n.t('custom_page_editor.llm_cancel') }}
          </button>
          <button
            type="button"
            class="llm-text-btn llm-text-btn--primary"
            :disabled="llmStreamLoading || !llmOutput.trim()"
            @click="applyLlmOutput"
          >
            {{ i18n.t('custom_page_editor.llm_apply') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Source Code Editor Modal -->
    <div v-if="sourceCodeVisible" class="source-code-modal">
      <div class="source-code-overlay" @click="closeSourceCode"></div>
      <div class="source-code-content">
        <div class="source-code-header">
          <span>编辑源代码</span>
          <button @click="closeSourceCode">&times;</button>
        </div>
        <textarea
          v-model="sourceCodeContent"
          class="source-code-textarea"
        ></textarea>
        <div class="source-code-footer">
          <button @click="closeSourceCode">取消</button>
          <button @click="applySourceCode">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, watch, onBeforeUnmount } from 'vue';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { i18n } from '@/intl/i18n';
import { marked } from 'marked';
import { modifyTextWithLlmSSE } from '@/apis/custom-page';
import { canOpenRteLlmModifyDialog } from '../utils/rte-llm-open-guard';
import { useDeployInfoStore } from '@/store/deploy-info';
import { storeToRefs } from 'pinia';
import {
  rteState,
  execCommand as execRteCommand,
  insertHtml as insertRteHtml,
  saveSelection as saveRteSelection,
  startToolbarInteraction,
  endToolbarInteraction,
  applyRteToolbarForeColorAtCaretIfCollapsed,
  toolbarIcons,
  setRteExternalModalOpen,
  captureRteTextForLlmEdit,
  clearRteLlmEditCapture,
  applyRteLlmHtml,
  setRteToolbarForeColor
} from '../plugins/rich-text-editor';

const deployInfoStore = useDeployInfoStore();
const { llmEnabled } = storeToRefs(deployInfoStore);

marked.setOptions({ gfm: true, breaks: true });

const props = defineProps<{
  isFullscreen: boolean;
  mainTextColor?: string;
  /** Guest 等场景下打开「智能改写」前校验登录；返回 false 时不打开弹窗 */
  beforeOpenLlmModify?: () => Promise<boolean>;
}>();

const emit = defineEmits<{
  (e: 'toggle-fullscreen'): void;
  (
    e: 'open-material-selector',
    payload: { type: 'image'; rteMode: true }
  ): void;
  (e: 'sync-rte'): void;
}>();

const textColor = ref('#172554');
const bgColor = ref('#0F766E');
const sourceCodeVisible = ref(false);
const sourceCodeContent = ref('');
const textColorInputRef = ref<HTMLInputElement | null>(null);
const bgColorInputRef = ref<HTMLInputElement | null>(null);

const llmDialogVisible = ref(false);
const llmSourceText = ref('');
const llmPrompt = ref('');
const llmOutput = ref('');
const llmStreamLoading = ref(false);
const llmErrorMsg = ref('');
let llmAbortController: AbortController | null = null;
let llmModifyGeneration = 0;

onBeforeUnmount(() => {
  llmAbortController?.abort();
  llmAbortController = null;
  llmModifyGeneration++;
  if (llmDialogVisible.value) {
    setRteExternalModalOpen(false);
    clearRteLlmEditCapture();
  }
});

const openLlmModifyDialog = async () => {
  if (
    !(await canOpenRteLlmModifyDialog({
      rteActive: rteState.active,
      beforeOpen: props.beforeOpenLlmModify
    }))
  ) {
    return;
  }
  saveRteSelection();
  llmSourceText.value = captureRteTextForLlmEdit();
  llmPrompt.value = '';
  llmOutput.value = '';
  llmErrorMsg.value = '';
  llmStreamLoading.value = false;
  llmAbortController?.abort();
  llmAbortController = null;
  setRteExternalModalOpen(true);
  llmDialogVisible.value = true;
};

const closeLlmModifyDialog = () => {
  llmAbortController?.abort();
  llmAbortController = null;
  llmModifyGeneration++;
  llmStreamLoading.value = false;
  llmDialogVisible.value = false;
  setRteExternalModalOpen(false);
  clearRteLlmEditCapture();
};

const runLlmModify = async () => {
  const prompt = llmPrompt.value.trim();
  if (!prompt) {
    Toast.warning(i18n.t('custom_page_editor.toast_prompt_required'));
    return;
  }
  const gen = ++llmModifyGeneration;
  llmErrorMsg.value = '';
  llmOutput.value = '';
  llmStreamLoading.value = true;
  llmAbortController?.abort();
  llmAbortController = new AbortController();
  const text = llmSourceText.value.trim();
  const payload = text === '' ? { prompt } : { prompt, text };

  try {
    await modifyTextWithLlmSSE(
      payload,
      {
        onChunk: (_chunk, accumulated) => {
          if (gen !== llmModifyGeneration) return;
          llmOutput.value = accumulated;
        },
        onDone: (full) => {
          if (gen !== llmModifyGeneration) return;
          llmOutput.value = full;
        },
        onError: (msg) => {
          if (gen !== llmModifyGeneration) return;
          llmErrorMsg.value = msg;
        }
      },
      llmAbortController.signal
    );
  } catch (e: unknown) {
    if ((e as Error)?.name === 'AbortError') return;
    if (gen !== llmModifyGeneration) return;
    llmErrorMsg.value =
      e instanceof Error
        ? e.message
        : i18n.t('custom_page_editor.llm_request_failed');
  } finally {
    if (gen === llmModifyGeneration) {
      llmStreamLoading.value = false;
    }
  }
};

const applyLlmOutput = () => {
  const md = llmOutput.value.trim();
  if (!md) {
    Toast.warning(i18n.t('custom_page_editor.toast_no_generated_content'));
    return;
  }
  if (llmStreamLoading.value) {
    Toast.warning(i18n.t('custom_page_editor.toast_wait_generation'));
    return;
  }
  const html = marked.parse(md, { async: false });
  if (!html.trim()) {
    Toast.error(i18n.t('custom_page_editor.toast_html_parse_failed'));
    return;
  }
  const ok = applyRteLlmHtml(html);
  if (!ok) {
    Toast.error(i18n.t('custom_page_editor.toast_canvas_write_failed'));
    return;
  }
  emit('sync-rte');
  closeLlmModifyDialog();
  Toast.success(i18n.t('custom_page_editor.toast_applied'));
};

// Sync with theme's main text color to keep toolbar selection consistent
watch(
  () => props.mainTextColor,
  (newColor) => {
    if (newColor) {
      textColor.value = newColor;
    }
  },
  { immediate: true }
);

watch(
  textColor,
  (c) => {
    setRteToolbarForeColor(c);
  },
  { immediate: true }
);

const handleHeading = (e: Event) => {
  const select = e.target as HTMLSelectElement;
  if (select.value) {
    execRteCommand('formatBlock', select.value);
  }
  select.selectedIndex = 0;
};

const handleFontSize = (e: Event) => {
  const select = e.target as HTMLSelectElement;
  if (select.value) {
    execRteCommand('fontSize', select.value);
  }
  select.selectedIndex = 0;
};

const handleFontFamily = (e: Event) => {
  const select = e.target as HTMLSelectElement;
  if (select.value) {
    execRteCommand('fontName', select.value);
  }
  select.selectedIndex = 0;
};

const openTextColorPicker = () => {
  saveRteSelection();
  // Long guard only until input/change clears it — avoids blocking caret foreColor right after pick
  startToolbarInteraction(4000);
  textColorInputRef.value?.click();
};

const handleTextColor = () => {
  execRteCommand('foreColor', textColor.value);
  endToolbarInteraction();
  applyRteToolbarForeColorAtCaretIfCollapsed();
};

/** Picker closed (including same value): end guard so typing is not delayed by the long-open timer */
const finalizeTextColorPicker = () => {
  endToolbarInteraction();
  applyRteToolbarForeColorAtCaretIfCollapsed();
};

const openBgColorPicker = () => {
  saveRteSelection();
  startToolbarInteraction(4000);
  bgColorInputRef.value?.click();
};

const handleBgColor = () => {
  execRteCommand('hiliteColor', bgColor.value);
  endToolbarInteraction();
};

const finalizeBgColorPicker = () => {
  endToolbarInteraction();
};

const handleLink = () => {
  saveRteSelection();
  const url = prompt('请输入链接地址:', 'https://');
  if (url) {
    execRteCommand('createLink', url);
  }
};

const handleInsertTable = () => {
  const html =
    '<table><thead><tr><th>表头1</th><th>表头2</th><th>表头3</th></tr></thead>' +
    '<tbody><tr><td>内容</td><td>内容</td><td>内容</td></tr>' +
    '<tr><td>内容</td><td>内容</td><td>内容</td></tr></tbody></table>';
  insertRteHtml(html);
};

const handleInsertImage = () => {
  saveRteSelection();
  emit('open-material-selector', { type: 'image', rteMode: true });
};

const toggleSourceCode = () => {
  if (!rteState.el) return;
  sourceCodeContent.value = rteState.el.innerHTML;
  sourceCodeVisible.value = true;
};

const applySourceCode = () => {
  if (rteState.el) {
    rteState.el.innerHTML = sourceCodeContent.value;
  }
  sourceCodeVisible.value = false;
};

const closeSourceCode = () => {
  sourceCodeVisible.value = false;
};
</script>

<style lang="scss" scoped>
.rte-toolbar-wrapper {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
}

.rte-toolbar {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 12px;
  border-bottom: none;
  background: #FFFFFF;
  border-radius: 4px 4px 0 0;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;

  &--disabled {
    opacity: 0.5;
    pointer-events: none;
  }

  .rte-toolbar-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px 2px;
    flex-wrap: wrap;
  }

  .rte-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    cursor: pointer;
    border-radius: 3px;
    color: #172554;
    font-size: 13px;
    padding: 0;
    line-height: 1;

    &:hover {
      background: #F1F5F9;
    }

    &.active {
      background: var(--gjs-accent-light, #F1F5F9);
      color: #0F766E;
    }

    :deep(svg) {
      display: block;
    }
  }

  .rte-select {
    height: 28px;
    border: 1px solid #E2E8F0;
    border-radius: 3px;
    background: #FFFFFF;
    font-size: 12px;
    padding: 0 4px;
    cursor: pointer;
    color: #172554;
    max-width: 72px;

    &:focus {
      outline: none;
      border-color: #0F766E;
    }
  }

  .rte-select--narrow {
    max-width: 56px;
  }

  .rte-divider {
    display: inline-block;
    width: 1px;
    height: 20px;
    background: #E2E8F0;
    margin: 0 4px;
    flex-shrink: 0;
  }

  .rte-color-input {
    position: absolute;
    width: 0;
    height: 0;
    opacity: 0;
    pointer-events: none;
  }

  .rte-color-btn {
    position: relative;
  }

  .rte-color-indicator {
    display: inline-block;
    font-weight: bold;
    font-size: 14px;
    border-bottom: 3px solid #172554;
    line-height: 1;
    padding-bottom: 1px;
  }

  .rte-bg-indicator {
    display: inline-block;
    font-weight: bold;
    font-size: 14px;
    padding: 0 3px;
    line-height: 1;
    border-radius: 2px;
    color: #172554;
  }
}

.source-code-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;

  .source-code-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(11, 18, 32, 0.5);
  }

  .source-code-content {
    position: relative;
    width: 80%;
    max-width: 800px;
    max-height: 80vh;
    background: #FFFFFF;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(11, 18, 32, 0.15);
    display: flex;
    flex-direction: column;
  }

  .source-code-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid #F1F5F9;
    font-size: 14px;
    font-weight: 500;

    button {
      background: none;
      border: none;
      font-size: 20px;
      cursor: pointer;
      color: #64748B;

      &:hover {
        color: #172554;
      }
    }
  }

  .source-code-textarea {
    flex: 1;
    min-height: 300px;
    max-height: 60vh;
    padding: 16px;
    border: none;
    resize: none;
    font-family: 'Courier New', monospace;
    font-size: 13px;
    line-height: 1.6;

    &:focus {
      outline: none;
    }
  }

  .source-code-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 16px;
    border-top: 1px solid #F1F5F9;

    button {
      padding: 6px 16px;
      border: 1px solid #E2E8F0;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
      background: #FFFFFF;

      &:hover {
        border-color: #0F766E;
        color: #0F766E;
      }

      &:last-child {
        background: #0F766E;
        color: #FFFFFF;
        border-color: #0F766E;

        &:hover {
          background: #0F766E;
        }
      }
    }
  }
}

.llm-text-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10001;
  display: flex;
  align-items: center;
  justify-content: center;

  .llm-text-overlay {
    position: absolute;
    inset: 0;
    background: rgba(11, 18, 32, 0.5);
  }

  .llm-text-content {
    position: relative;
    width: 90%;
    max-width: 520px;
    max-height: 88vh;
    background: #FFFFFF;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(11, 18, 32, 0.15);
    display: flex;
    flex-direction: column;
  }

  .llm-text-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid #F1F5F9;
    font-size: 14px;
    font-weight: 500;
    flex-shrink: 0;

    button {
      background: none;
      border: none;
      font-size: 20px;
      cursor: pointer;
      color: #64748B;
      line-height: 1;

      &:hover {
        color: #172554;
      }
    }
  }

  .llm-text-body {
    padding: 12px 16px;
    overflow-y: auto;
    flex: 1;
    min-height: 0;
  }

  .llm-text-label {
    display: block;
    font-size: 12px;
    color: #475569;
    margin-bottom: 6px;
    margin-top: 10px;

    &:first-child {
      margin-top: 0;
    }
  }

  .llm-text-field {
    width: 100%;
    box-sizing: border-box;
    padding: 8px 10px;
    border: 1px solid #E2E8F0;
    border-radius: 4px;
    font-size: 13px;
    line-height: 1.5;
    resize: vertical;
    font-family: inherit;

    &:focus {
      outline: none;
      border-color: #0F766E;
    }

    &--from-canvas {
      background: #F8FAFC;
      color: #172554;
      cursor: default;
    }
  }

  .llm-text-actions-row {
    margin-top: 12px;
  }

  .llm-text-error {
    margin: 8px 0 0;
    font-size: 12px;
    color: #DC2626;
  }

  .llm-text-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 16px;
    border-top: 1px solid #F1F5F9;
    flex-shrink: 0;
  }

  .llm-text-btn {
    padding: 6px 16px;
    border: 1px solid #E2E8F0;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    background: #FFFFFF;

    &:hover:not(:disabled) {
      border-color: #0F766E;
      color: #0F766E;
    }

    &:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    &--primary {
      background: #C2410C;
      color: #FFFFFF;
      border-color: #C2410C;

      &:hover:not(:disabled) {
        background: #0F766E;
        color: #FFFFFF;
      }
    }
  }
}
</style>
