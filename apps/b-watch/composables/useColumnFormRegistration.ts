import { ref, computed } from 'vue'
import { getViewerFormStatus, submitViewerForm } from '~/apis/column'
import type { ViewerFormStatusData, FormTemplate, FormRecordStatus, FormShowTiming } from '~/apis/types'

export function useColumnFormRegistration(rid: string) {
  const formStatus = ref<ViewerFormStatusData | null>(null)
  const showFormDialog = ref(false)
  const isSubmitting = ref(false)
  const isLoading = ref(false)

  const formTemplate = computed<FormTemplate | undefined>(() => formStatus.value?.formTemplate)
  const lastFormData = computed<Record<string, any> | undefined>(() => formStatus.value?.lastFormData)
  const reviewNote = computed<string | undefined>(() => formStatus.value?.reviewNote)
  const recordStatus = computed<FormRecordStatus | undefined>(() => formStatus.value?.recordStatus)
  const canWatch = computed(() => formStatus.value?.canWatch ?? true)
  const showTiming = computed<FormShowTiming | undefined>(() => formStatus.value?.showTiming)
  const isPendingReview = computed(() => recordStatus.value === 'pending_review')
  const isRejected = computed(() => recordStatus.value === 'rejected')

  const toast = useToast()

  const needFormAfterSubscribe = computed(
    () => formStatus.value?.recordStatus === 'not_submitted' && showTiming.value === 'after_subscribe'
  )

  /** 是否需要「订阅前」先填表：进入页面不弹，用户点击订阅时才弹并拦截订阅 */
  const needFormBeforeSubscribe = computed(
    () =>
      (formStatus.value?.recordStatus === 'not_submitted' || formStatus.value?.recordStatus === 'rejected') &&
      showTiming.value === 'before_subscribe'
  )

  /**
   * 获取登记状态并根据结果决定是否弹窗
   * - now + required：马上弹出
   * - before_subscribe：进入页面不弹，等用户点击订阅时由页面调 openFormBeforeSubscribe 再弹并拦截订阅
   * - after_subscribe：进入页面不弹，订阅成功后 checkAfterSubscribe 再调本方法会得到 now 再弹
   * @returns 是否需要拦截（阻止后续操作，如订阅按钮）
   */
  async function checkFormStatus(): Promise<boolean> {
    isLoading.value = true
    try {
      const data = await getViewerFormStatus(rid)
      formStatus.value = data

      // 仅 showTiming=now 且 required 时进入页面马上弹窗
      if (data.required && data.showTiming === 'now') {
        showFormDialog.value = true
        return true
      }

      // before_subscribe：不在此处弹窗，由页面在用户点击订阅时弹
      if (data.showTiming === 'before_subscribe') {
        return false
      }

      // after_subscribe：不弹窗，订阅成功后 checkAfterSubscribe 会再调本方法
      if (data.showTiming === 'after_subscribe') {
        return false
      }

      if (data.recordStatus === 'pending_review') {
        return true
      }

      return false
    } catch (error) {
      console.error('获取信息登记状态失败:', error)
      return false
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 用户点击订阅时调用：若为「订阅前填表」则弹出表单并拦截订阅，填完后再由页面执行订阅
   */
  function openFormBeforeSubscribe(): void {
    showFormDialog.value = true
  }

  /**
   * 订阅成功后调用：如果配置为订阅后弹出，重新检查状态
   */
  async function checkAfterSubscribe(): Promise<void> {
    if (!needFormAfterSubscribe.value && formStatus.value) {
      return
    }
    await checkFormStatus()
  }

  /**
   * 提交表单
   */
  async function submitForm(formData: Record<string, any>): Promise<{ needReview: boolean; canWatch: boolean }> {
    isSubmitting.value = true
    try {
      const result = await submitViewerForm(rid, formData)
      showFormDialog.value = false

      formStatus.value = {
        ...formStatus.value!,
        required: false,
        canWatch: result.canWatch,
        recordStatus: result.needReview ? 'pending_review' : 'approved',
      }

      return result
    } finally {
      isSubmitting.value = false
    }
  }

  function closeFormDialog() {
    showFormDialog.value = false
  }

  return {
    formStatus,
    formTemplate,
    lastFormData,
    reviewNote,
    recordStatus,
    canWatch,
    showTiming,
    isPendingReview,
    isRejected,
    needFormAfterSubscribe,
    needFormBeforeSubscribe,
    openFormBeforeSubscribe,
    showFormDialog,
    isSubmitting,
    isLoading,
    checkFormStatus,
    checkAfterSubscribe,
    submitForm,
    closeFormDialog,
  }
}
