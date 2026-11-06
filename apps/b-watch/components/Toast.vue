<template>
  <ClientOnly>
    <Teleport to="body">
      <div class="toast-container">
        <TransitionGroup name="toast" tag="div">
          <div
            v-for="toast in toasts"
            :key="toast.id"
            :class="['toast', `toast-${toast.type}`]"
          >
            <div v-if="toast.type !== 'error'" class="toast-icon">
              <svg v-if="toast.type === 'success'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            </div>
            <span :class="['toast-message', { 'toast-message-error': toast.type === 'error' }]">{{ toast.message }}</span>
          </div>
        </TransitionGroup>
      </div>
    </Teleport>
  </ClientOnly>
</template>

<script setup lang="ts">
import { useToast } from '~/composables/useToast'

const { toasts } = useToast()
</script>

<style scoped>
.toast-container {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: calc(100% - 32px);
  width: auto;
}

.toast {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  pointer-events: auto;
  min-width: 200px;
  max-width: 400px;
  animation: slideIn 0.3s ease-out;
}

.toast-success {
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  color: #52c41a;
}

.toast-error {
  min-width: auto;
  width: auto;
  height: auto;
  border-radius: 8px;
  opacity: 1;
  background: rgba(0, 0, 0, 0.8);
  color: #FFFFFF;
  border: none;
  justify-content: center;
  padding: 12px 16px;
  max-width: calc(100vw - 64px);
  gap: 0;
  box-shadow: none;
}

.toast-info {
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  color: #1890ff;
}

.toast-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast-message {
  flex: 1;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
}

.toast-message-error {
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
  word-break: break-word;
  white-space: normal;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(-20px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateY(-20px);
}

.toast-move {
  transition: transform 0.3s ease;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .toast-container {
    top: 16px;
    max-width: calc(100% - 24px);
  }
  
  .toast {
    min-width: auto;
    max-width: 100%;
    padding: 10px 14px;
  }
  
  .toast-error {
    min-width: auto;
    width: auto;
    padding: 12px 16px;
    max-width: calc(100vw - 48px);
  }
  
  .toast-message {
    font-size: 13px;
  }
  
  .toast-message-error {
    font-size: 14px;
    line-height: 1.5;
  }
}
</style>

