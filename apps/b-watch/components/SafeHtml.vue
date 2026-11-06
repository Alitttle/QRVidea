<template>
  <div
    :class="className"
    :style="style"
    v-bind="otherAttrs"
    v-html="sanitizedHtml"
  />
</template>

<script setup lang="ts">
import { computed, useAttrs, ref, onMounted, watch } from 'vue'

const props = defineProps<{
  html: string
  className?: string
  style?: string | Record<string, string>
}>()

const attrs = useAttrs()

// 获取除了class和style之外的其他属性
const otherAttrs = computed(() => {
  const { class: _, style: __, ...rest } = attrs
  return rest
})

// 用于存储清理后的 HTML
const sanitizedHtml = ref<string>('')

// 清理 HTML 的函数
const sanitizeHtml = async (html: string) => {
  if (!html) {
    sanitizedHtml.value = ''
    return
  }

  // 在服务端渲染时，直接返回原始 HTML
  if (import.meta.server) {
    sanitizedHtml.value = html
    return
  }

  // 在客户端，使用 DOMPurify 进行清理
  if (import.meta.client) {
    try {
      const DOMPurify = await import('dompurify')
      const purify = DOMPurify.default || DOMPurify
      sanitizedHtml.value = purify.sanitize(html, {
        // 基本配置，允许常见的安全HTML标签
        ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'b', 'i', 'u', 's', 'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'img', 'blockquote', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
        ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'class', 'style', 'id'],
        // 确保链接安全
        ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
      })
    } catch (error) {
      console.error('HTML sanitization failed:', error)
      sanitizedHtml.value = html
    }
  }
}

// 初始化时清理 HTML
sanitizeHtml(props.html)

// 监听 html 变化
watch(() => props.html, (newHtml) => {
  sanitizeHtml(newHtml)
})

// 在客户端挂载时重新清理（确保 DOMPurify 已加载）
onMounted(() => {
  if (import.meta.client) {
    sanitizeHtml(props.html)
  }
})
</script>

<style scoped>
/* 基础样式，确保内容正常显示 */
:deep(*) {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:deep(p) {
  margin: 1em 0;
  line-height: 1.6;
}

:deep(a) {
  color: #1890ff;
  text-decoration: none;
}

:deep(a:hover) {
  text-decoration: underline;
}

:deep(img) {
  max-width: 100%;
  height: auto;
}

:deep(ul), :deep(ol) {
  padding-left: 2em;
  margin: 1em 0;
}

:deep(blockquote) {
  border-left: 4px solid #ddd;
  padding-left: 1em;
  margin: 1em 0;
  color: #666;
}

:deep(code) {
  background-color: #f5f5f5;
  padding: 2px 4px;
  border-radius: 4px;
  font-family: monospace;
}

:deep(pre) {
  background-color: #f5f5f5;
  padding: 1em;
  border-radius: 4px;
  overflow: auto;
  margin: 1em 0;
}

:deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 1em 0;
}

:deep(th), :deep(td) {
  border: 1px solid #ddd;
  padding: 8px;
  text-align: left;
}

:deep(th) {
  background-color: #f5f5f5;
}
</style>