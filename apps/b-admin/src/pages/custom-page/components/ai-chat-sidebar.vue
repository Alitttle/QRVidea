<template>
  <div v-show="visible" class="ai-chat-sidebar">
    <!-- Sidebar header -->
    <div class="chat-sidebar-header">
      <span class="chat-sidebar-title">
        <svg
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M8 1L9.5 5.5H14L10.5 8.5L12 13L8 10L4 13L5.5 8.5L2 5.5H6.5L8 1Z"
            fill="#0F766E"
          />
        </svg>
        AI 助手
      </span>
      <button
        class="chat-close-btn"
        title="收起 AI 助手"
        @click="$emit('update:visible', false)"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 4L12 12M12 4L4 12"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>

    <!-- Preset prompts -->
    <div class="chat-presets">
      <div class="chat-presets-label">快捷指令</div>
      <div class="chat-preset-chips">
        <button
          v-for="preset in chatPresets"
          :key="preset"
          class="chat-preset-chip"
          :disabled="chatLoading"
          @click="applyPreset(preset)"
        >
          {{ preset }}
        </button>
      </div>
    </div>

    <!-- Messages -->
    <div ref="chatMessagesRef" class="chat-messages">
      <div v-if="!chatMessages.length" class="chat-empty">
        <div class="chat-empty-icon">✨</div>
        <p>有什么修改需求，告诉我吧！</p>
      </div>
      <div
        v-for="(msg, idx) in chatMessages"
        :key="idx"
        class="chat-message"
        :class="`chat-message--${msg.role}`"
      >
        <span class="chat-message-label">
          {{ msg.role === 'user' ? '你' : 'AI' }}
        </span>
        <div class="chat-message-body">
          <div
            v-if="msg.reasoning"
            class="chat-reasoning"
            :class="{ 'chat-reasoning--expanded': msg.reasoningExpanded }"
          >
            <button class="chat-reasoning-toggle" @click="toggleReasoning(msg)">
              <svg
                class="chat-reasoning-arrow"
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M4.5 2.5L8 6L4.5 9.5"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <span>思考过程</span>
              <span
                v-if="msg.streaming && !msg.content"
                class="chat-reasoning-dot"
              ></span>
            </button>
            <div v-show="msg.reasoningExpanded" class="chat-reasoning-content">
              {{ msg.reasoning }}
            </div>
          </div>
          <span
            class="chat-message-content"
            :class="{ 'chat-streaming': msg.streaming && !msg.reasoning }"
          >
            {{
              msg.streaming && !msg.content
                ? msg.reasoning
                  ? '正在生成...'
                  : '正在连接...'
                : msg.content
            }}
          </span>
        </div>
      </div>
    </div>

    <!-- Input area -->
    <div class="chat-input-area">
      <div class="chat-input-row">
        <textarea
          v-model="chatInput"
          class="chat-textarea"
          placeholder="描述你的修改需求..."
          :disabled="chatLoading"
          rows="2"
          @keydown.enter.exact.prevent="handleChat"
        />
        <button
          class="chat-send-btn"
          :class="{ 'chat-send-btn--cancel': chatLoading }"
          :disabled="!chatLoading && !chatInput.trim()"
          :title="chatLoading ? '停止生成' : ''"
          @click="chatLoading ? cancelChat() : handleChat()"
        >
          <svg
            v-if="chatLoading"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="3"
              y="3"
              width="10"
              height="10"
              rx="1"
              fill="currentColor"
            />
          </svg>
          <svg
            v-else
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M14 8L2 2L5 8L2 14L14 8Z" fill="currentColor" />
          </svg>
        </button>
      </div>
      <div class="chat-input-hint">Enter 发送 · Shift+Enter 换行</div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, nextTick, onBeforeUnmount, computed } from 'vue';
import { useI18n } from '@/intl/i18n';
import { chatWithLlmSSE } from '@/apis/custom-page';
import { buildBlockPresetsForChat } from '../editor-presets';
import { BOTTOM_NAV_LLM_STRUCTURE_GUIDE } from '@/pages/custom-page/tools/bottom-nav-llm-guide';
import { PRESET_LLM_DESIGN_GUIDE } from '@/pages/custom-page/tools/preset-llm-design-guide';
import {
  buildContentPresetLlmCatalog,
  expandContentPresetPlaceholders
} from '@/pages/custom-page/tools/expand-content-preset-placeholders';
import { normalizeLlmBottomNavHtml } from '@/pages/custom-page/tools/normalize-llm-bottom-nav-html';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
  reasoningExpanded?: boolean;
  streaming?: boolean;
}

const props = defineProps<{
  visible: boolean;
  editor: any;
  buildFullHtml: (hasFooter?: boolean) => string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ai-html-applied'): void;
}>();

const { t, currentLang } = useI18n();
const blockPresetsForChat = computed(() =>
  buildBlockPresetsForChat(t, { locale: currentLang.value })
);
const chatInput = ref('');
const chatLoading = ref(false);
const chatMessages = ref<ChatMessage[]>([]);
const chatMessagesRef = ref<HTMLElement | null>(null);
let chatAbortController: AbortController | null = null;
let reasoningCollapsedByUser = false;

const chatPresets = [
  '帮忙设计一个适合视频教学的网站',
  '改成圣诞节风格',
  '主色调改成蓝色',
  '加一个顶部导航栏',
  '底部加联系我们',
  '字体改成无衬线',
  '按钮改成圆角样式',
  '优化页面排版',
  '增加轮播图区域'
];

const toggleReasoning = (msg: ChatMessage) => {
  msg.reasoningExpanded = !msg.reasoningExpanded;
  if (!msg.reasoningExpanded) {
    reasoningCollapsedByUser = true;
  }
};

const scrollChatToBottom = () => {
  nextTick(() => {
    if (chatMessagesRef.value) {
      chatMessagesRef.value.scrollTop = chatMessagesRef.value.scrollHeight;
    }
  });
};

const cancelChat = () => {
  if (!chatLoading.value || !chatAbortController) return;

  chatAbortController.abort();

  const lastMsg = chatMessages.value[chatMessages.value.length - 1];
  if (lastMsg && lastMsg.role === 'assistant' && lastMsg.streaming) {
    lastMsg.streaming = false;
    if (!lastMsg.content) {
      lastMsg.content = '已取消本次生成。';
    }
  }

  chatLoading.value = false;
  chatAbortController = null;
};

const handleChat = async () => {
  const message = chatInput.value.trim();
  if (!message || chatLoading.value || !props.editor) return;

  chatMessages.value.push({ role: 'user', content: message });
  chatInput.value = '';
  chatLoading.value = true;

  chatMessages.value.push({
    role: 'assistant',
    content: '',
    reasoning: '',
    reasoningExpanded: false,
    streaming: true
  });
  const aiMsgIdx = chatMessages.value.length - 1;
  scrollChatToBottom();

  chatAbortController = new AbortController();
  reasoningCollapsedByUser = false;

  try {
    await chatWithLlmSSE(
      {
        message,
        html: props.buildFullHtml(false),
        presetCatalog: buildContentPresetLlmCatalog(blockPresetsForChat.value),
        bottomNavStructureGuide: BOTTOM_NAV_LLM_STRUCTURE_GUIDE,
        presetDesignGuide: PRESET_LLM_DESIGN_GUIDE
      },
      {
        onReasoning: (_chunk, accumulated) => {
          const msg = chatMessages.value[aiMsgIdx];
          msg.reasoning = accumulated;
          if (!reasoningCollapsedByUser) {
            msg.reasoningExpanded = true;
          }
          scrollChatToBottom();
        },
        onChunk: (_chunk, accumulated) => {
          chatMessages.value[aiMsgIdx].content =
            `正在生成... (${accumulated.length} 字符)`;
          if (chatMessages.value[aiMsgIdx].reasoningExpanded) {
            chatMessages.value[aiMsgIdx].reasoningExpanded = false;
          }
          scrollChatToBottom();
        },
        onDone: (fullHtml) => {
          let resolvedHtml = expandContentPresetPlaceholders(
            fullHtml,
            blockPresetsForChat.value
          );
          resolvedHtml = normalizeLlmBottomNavHtml(resolvedHtml);
          props.editor.setComponents(resolvedHtml);
          emit('ai-html-applied');
          chatMessages.value[aiMsgIdx].content = '已按你的要求修改页面内容。';
          chatMessages.value[aiMsgIdx].streaming = false;
          chatMessages.value[aiMsgIdx].reasoningExpanded = false;
          scrollChatToBottom();
        },
        onError: (errMsg) => {
          chatMessages.value[aiMsgIdx].content = errMsg || '生成失败，请重试。';
          chatMessages.value[aiMsgIdx].streaming = false;
          scrollChatToBottom();
        }
      },
      chatAbortController.signal
    );
  } catch (err: any) {
    if (err?.name === 'AbortError') return;
    const errMsg = err?.message || '调用失败，请稍后重试。';
    chatMessages.value[aiMsgIdx].content = errMsg;
    chatMessages.value[aiMsgIdx].streaming = false;
    scrollChatToBottom();
  } finally {
    chatLoading.value = false;
    chatAbortController = null;
  }
};

const applyPreset = (text: string) => {
  chatInput.value = text;
  handleChat();
};

onBeforeUnmount(() => {
  chatAbortController?.abort();
});
</script>

<style lang="scss" scoped>
.ai-chat-sidebar {
  width: 288px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-left: 1px solid #E2E8F0;
  background: #FFFFFF;
  overflow: hidden;
  /* 不依赖父级，用视口高度保证有明确高度，消息区才能出现滚动条 */
  height: calc(100vh - 120px);
  max-height: 100%;

  .chat-sidebar-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px 0 16px;
    height: 44px;
    border-bottom: 1px solid #E2E8F0;
    flex-shrink: 0;

    .chat-sidebar-title {
      flex: 1;
      font-size: 14px;
      font-weight: 600;
      color: #172554;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .chat-close-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      cursor: pointer;
      color: #64748B;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;

      &:hover {
        background: #F8FAFC;
        color: #475569;
      }
    }
  }

  .chat-presets {
    padding: 12px 16px;
    border-bottom: 1px solid #F1F5F9;
    flex-shrink: 0;

    .chat-presets-label {
      font-size: 11px;
      color: #64748B;
      font-weight: 600;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      margin-bottom: 8px;
    }

    .chat-preset-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .chat-preset-chip {
      padding: 4px 10px;
      background: #F8FAFC;
      border: 1px solid #E7F5F3;
      border-radius: 12px;
      font-size: 12px;
      color: #0F766E;
      cursor: pointer;
      transition: all 0.15s;
      font-family: inherit;

      &:hover:not(:disabled) {
        background: #F1F5F9;
        border-color: #0F766E;
        color: #0F766E;
        transform: translateY(-1px);
        box-shadow: 0 2px 6px rgba(15, 118, 110, 0.15);
      }

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }
  }

  .chat-messages {
    flex: 1;
    min-height: 0;
    overflow-y: scroll;
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;

    &::-webkit-scrollbar {
      width: 6px;
    }

    &::-webkit-scrollbar-track {
      background: #F8FAFC;
      border-radius: 3px;
    }

    &::-webkit-scrollbar-thumb {
      background: #94A3B8;
      border-radius: 3px;
    }

    &::-webkit-scrollbar-thumb:hover {
      background: #94A3B8;
    }

    .chat-empty {
      margin: auto;
      text-align: center;
      color: #64748B;
      font-size: 13px;
      padding: 24px 0;

      .chat-empty-icon {
        font-size: 28px;
        margin-bottom: 8px;
      }

      p {
        margin: 0;
        line-height: 1.6;
      }
    }
  }

  .chat-message {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 13px;
    line-height: 1.5;

    &--user {
      flex-direction: row-reverse;

      .chat-message-label {
        background: #0F766E;
        color: #FFFFFF;
      }

      .chat-message-content {
        background: #F8FAFC;
        color: #172554;
        border-radius: 12px 4px 12px 12px;
      }
    }

    &--assistant {
      .chat-message-label {
        background: #F1F5F9;
        color: #475569;
      }

      .chat-message-content {
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 4px 12px 12px 12px;
      }

      .chat-reasoning {
        border-radius: 4px 12px 12px 12px;
      }

      .chat-reasoning + .chat-message-content {
        border-radius: 12px;
      }
    }

    .chat-message-label {
      flex-shrink: 0;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
    }

    .chat-message-body {
      max-width: calc(100% - 50px);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .chat-message-content {
      padding: 6px 10px;
      word-break: break-word;
      white-space: pre-wrap;
    }

    .chat-reasoning {
      border-radius: 8px;
      background: #FFF7ED;
      border: 1px solid #E2E8F0;
      overflow: hidden;

      .chat-reasoning-toggle {
        display: flex;
        align-items: center;
        gap: 4px;
        width: 100%;
        padding: 4px 8px;
        border: none;
        background: transparent;
        cursor: pointer;
        font-size: 11px;
        color: #64748B;
        font-family: inherit;
        font-weight: 500;
        transition: color 0.15s;

        &:hover {
          color: #475569;
        }
      }

      .chat-reasoning-arrow {
        transition: transform 0.2s;
        flex-shrink: 0;
      }

      &--expanded .chat-reasoning-arrow {
        transform: rotate(90deg);
      }

      .chat-reasoning-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #0F766E;
        animation: chat-reasoning-pulse 1s ease-in-out infinite;
      }

      .chat-reasoning-content {
        padding: 0 8px 6px;
        font-size: 11px;
        line-height: 1.6;
        color: #64748B;
        word-break: break-word;
        white-space: pre-wrap;
        max-height: 120px;
        overflow-y: auto;

        &::-webkit-scrollbar {
          width: 3px;
        }

        &::-webkit-scrollbar-thumb {
          background: #E2E8F0;
          border-radius: 2px;
        }
      }
    }

    @keyframes chat-reasoning-pulse {
      0%,
      100% {
        opacity: 1;
      }

      50% {
        opacity: 0.3;
      }
    }
  }

  .chat-input-area {
    flex-shrink: 0;
    padding: 12px 16px;
    border-top: 1px solid #E2E8F0;
    background: #F8FAFC;

    .chat-input-row {
      display: flex;
      align-items: flex-end;
      gap: 8px;
    }

    .chat-textarea {
      flex: 1;
      resize: none;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 13px;
      line-height: 1.5;
      color: #172554;
      outline: none;
      font-family: inherit;
      background: #FFFFFF;
      transition: border-color 0.2s;

      &::placeholder {
        color: #64748B;
      }

      &:focus {
        border-color: #0F766E;
      }

      &:disabled {
        background: #F8FAFC;
        color: #64748B;
        cursor: not-allowed;
      }
    }

    .chat-send-btn {
      flex-shrink: 0;
      width: 34px;
      height: 34px;
      border: none;
      background: #0F766E;
      color: #FFFFFF;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      transition: background 0.2s;
      font-size: 13px;
      font-family: inherit;

      &:hover:not(:disabled) {
        background: #0F766E;
      }

      &:disabled {
        background: #14B8A6;
        cursor: not-allowed;
      }

      &--cancel {
        background: #FFFFFF;
        color: #475569;
        border: 1px solid #E2E8F0;

        &:hover:not(:disabled) {
          background: #F8FAFC;
        }
      }
    }

    .chat-input-hint {
      margin-top: 6px;
      font-size: 11px;
      color: #64748B;
      text-align: right;
    }
  }

  .chat-spinner {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-top-color: #FFFFFF;
    border-radius: 50%;
    animation: chat-spin 0.7s linear infinite;
  }

  @keyframes chat-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .chat-streaming {
    color: #475569;

    &::after {
      content: '▌';
      display: inline-block;
      animation: chat-cursor 0.8s step-end infinite;
      color: #0F766E;
      font-size: 12px;
      vertical-align: middle;
      margin-left: 2px;
    }
  }

  @keyframes chat-cursor {
    0%,
    100% {
      opacity: 1;
    }

    50% {
      opacity: 0;
    }
  }
}
</style>
