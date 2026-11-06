<template>
  <div
    v-if="visible"
    class="editor-leave-dialog"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
  >
    <div class="editor-leave-dialog__scrim" @click="emitAction('stay')"></div>
    <section class="editor-leave-dialog__card">
      <span class="editor-leave-dialog__accent" aria-hidden="true"></span>
      <button
        type="button"
        class="editor-leave-dialog__close"
        :aria-label="t('custom_page_editor.leave_confirm_continue_edit')"
        @click="emitAction('stay')"
      >
        ×
      </button>
      <div class="editor-leave-dialog__icon" aria-hidden="true">
        <span>!</span>
      </div>
      <h3 :id="titleId">{{ t('custom_page_editor.leave_confirm_title') }}</h3>
      <p class="editor-leave-dialog__message">
        {{ t('custom_page_editor.leave_confirm_message') }}
      </p>
      <p class="editor-leave-dialog__hint">
        {{ t('custom_page_editor.leave_confirm_hint') }}
      </p>
      <div class="editor-leave-dialog__actions">
        <button
          ref="primaryButtonRef"
          type="button"
          class="editor-leave-dialog__button editor-leave-dialog__button--primary"
          :disabled="saving"
          @click="emitAction('save')"
        >
          <span v-if="saving" class="editor-leave-dialog__spinner"></span>
          <span>{{
            saving
              ? t('custom_page_editor.leave_confirm_saving')
              : t('custom_page_editor.leave_confirm_save_and_leave')
          }}</span>
        </button>
        <button
          type="button"
          class="editor-leave-dialog__button editor-leave-dialog__button--ghost"
          :disabled="saving"
          @click="emitAction('leave')"
        >
          {{ t('custom_page_editor.leave_confirm_leave_direct') }}
        </button>
        <button
          type="button"
          class="editor-leave-dialog__button editor-leave-dialog__button--text"
          :disabled="saving"
          @click="emitAction('stay')"
        >
          {{ t('custom_page_editor.leave_confirm_continue_edit') }}
        </button>
      </div>
    </section>
  </div>
</template>

<script lang="ts" setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from '@/intl/i18n';

type LeaveAction = 'save' | 'leave' | 'stay';

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    saving?: boolean;
  }>(),
  { visible: false, saving: false }
);

const emit = defineEmits<{
  (event: 'action', action: LeaveAction): void;
}>();

const { t } = useI18n();
const titleId = 'custom-page-leave-dialog-title';
const primaryButtonRef = ref<HTMLElement | null>(null);

function emitAction(action: LeaveAction) {
  if (props.saving) return;
  emit('action', action);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emitAction('stay');
}

watch(
  () => props.visible,
  async (visible) => {
    if (visible) {
      document.addEventListener('keydown', onKeydown);
      await nextTick();
      primaryButtonRef.value?.focus();
    } else {
      document.removeEventListener('keydown', onKeydown);
    }
  }
);

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
});
</script>

<style lang="scss" scoped>
.editor-leave-dialog {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: grid;
  place-items: center;
  padding: 24px;

  &__scrim {
    position: absolute;
    inset: 0;
    background: rgb(17 94 89 / 42%);
    backdrop-filter: blur(14px);
    animation: leave-dialog-fade 220ms ease both;
  }

  &__card {
    position: relative;
    width: min(580px, calc(100vw - 32px));
    padding: 42px 38px 32px;
    overflow: hidden;
    border: 1px solid rgb(231 245 243 / 92%);
    border-radius: 28px;
    background:
      radial-gradient(circle at 50% 0, rgb(20 184 166 / 42%), transparent 46%),
      linear-gradient(135deg, #FFFFFF 0%, #E7F5F3 54%, #E7F5F3 100%);
    box-shadow:
      0 42px 120px rgb(17 94 89 / 24%),
      inset 0 1px rgb(255 255 255 / 98%);
    text-align: center;
    animation: leave-dialog-rise 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  &__accent {
    position: absolute;
    top: 0;
    right: 36px;
    left: 36px;
    height: 2px;
    border-radius: 0 0 999px 999px;
    background: linear-gradient(90deg, transparent, #0F766E, #0d9488, #0d9488, transparent);
  }

  &__close {
    position: absolute;
    top: 16px;
    right: 16px;
    display: grid;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 50%;
    background: transparent;
    color: #64748B;
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
    transition: color 150ms ease, background 150ms ease, border-color 150ms ease;

    &:hover {
      border-color: #E7F5F3;
      color: #475569;
      background: #F1F5F9;
    }
  }

  &__icon {
    display: grid;
    width: 60px;
    height: 60px;
    margin: 0 auto 20px;
    border-radius: 20px;
    background: linear-gradient(145deg, #F8FAFC, #ffffff);
    box-shadow: 0 14px 32px rgb(15 118 110 / 14%), inset 0 1px #FFFFFF;
    color: #0F766E;
    font-size: 28px;
    font-weight: 800;
    place-items: center;

    span {
      display: grid;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: linear-gradient(135deg, #0F766E, #0d9488);
      color: #FFFFFF;
      font-size: 18px;
      place-items: center;
      box-shadow: 0 8px 18px rgb(15 118 110 / 24%);
    }
  }

  h3 {
    margin: 0;
    color: #172554;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.025em;
  }

  &__message {
    margin: 12px 0 0;
    color: #475569;
    font-size: 14px;
    line-height: 1.7;
  }

  &__hint {
    margin: 16px auto 0;
    padding: 10px 14px;
    border: 1px solid #E7F5F3;
    border-radius: 12px;
    background: rgb(231 245 243 / 76%);
    color: #64748B;
    font-size: 12px;
    line-height: 1.6;
  }

  &__actions {
    display: grid;
    grid-template-columns: 1.2fr 1fr 0.8fr;
    gap: 10px;
    margin-top: 28px;
  }

  &__button {
    position: relative;
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 0 16px;
    border-radius: 13px;
    font: inherit;
    font-size: 13px;
    font-weight: 650;
    cursor: pointer;
    overflow: hidden;
    transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease, background 160ms ease, color 160ms ease;

    &:disabled {
      cursor: wait;
      opacity: 0.72;
    }

    &:focus-visible {
      outline: 2px solid #0F766E;
      outline-offset: 3px;
    }

    &--primary {
      border: 1px solid transparent;
      color: #FFFFFF;
      background: linear-gradient(105deg, #C2410C, #B4400F);
      box-shadow: 0 12px 28px rgb(194 65 12 / 24%);

      &::before {
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, transparent, rgb(255 255 255 / 28%), transparent);
        content: '';
        transform: translateX(-110%);
        transition: transform 650ms ease;
      }

      &:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 16px 34px rgb(15 118 110 / 30%);

        &::before {
          transform: translateX(110%);
        }
      }
    }

    &--ghost {
      border: 1px solid #E7F5F3;
      color: #475569;
      background: #FFFFFF;
      box-shadow: 0 5px 16px rgb(23 37 84 / 4%);

      &:hover:not(:disabled) {
        border-color: #14B8A6;
        color: #0F766E;
        background: #F1F5F9;
        transform: translateY(-1px);
      }
    }

    &--text {
      border: 1px solid transparent;
      color: #64748B;
      background: transparent;

      &:hover:not(:disabled) {
        color: #0F766E;
        background: #F1F5F9;
      }
    }
  }

  &__spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgb(255 255 255 / 35%);
    border-top-color: #FFFFFF;
    border-radius: 50%;
    animation: leave-dialog-spin 700ms linear infinite;
  }
}

@keyframes leave-dialog-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes leave-dialog-rise {
  from { opacity: 0; transform: translateY(18px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes leave-dialog-spin {
  to { transform: rotate(360deg); }
}

@media (width <= 620px) {
  .editor-leave-dialog {
    padding: 16px;

    &__card {
      padding: 36px 22px 24px;
      border-radius: 22px;
    }

    &__actions {
      grid-template-columns: 1fr;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .editor-leave-dialog__card,
  .editor-leave-dialog__scrim,
  .editor-leave-dialog__button,
  .editor-leave-dialog__button--primary::before {
    animation: none;
    transition: none;
  }
}
</style>
