export interface Toast {
  id: string
  message: string
  type: 'success' | 'error' | 'info'
  duration?: number
}

const toasts = ref<Toast[]>([])

export const useToast = () => {
  const show = (message: string, type: 'success' | 'error' | 'info' = 'info', duration = 3000) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9)
    const toast: Toast = {
      id,
      message,
      type,
      duration
    }
    
    toasts.value.push(toast)
    
    // 自动移除（仅在客户端）
    if (import.meta.client) {
      setTimeout(() => {
        remove(id)
      }, duration)
    }
    
    return id
  }
  
  const remove = (id: string) => {
    const index = toasts.value.findIndex(t => t.id === id)
    if (index > -1) {
      toasts.value.splice(index, 1)
    }
  }
  
  const success = (message: string, duration = 3000) => {
    return show(message, 'success', duration)
  }
  
  const error = (message: string, duration = 3000) => {
    return show(message, 'error', duration)
  }
  
  const info = (message: string, duration = 3000) => {
    return show(message, 'info', duration)
  }
  
  return {
    toasts: readonly(toasts),
    show,
    success,
    error,
    info,
    remove
  }
}

