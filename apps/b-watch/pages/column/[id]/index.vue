<template>
  <div
    class="column-page"
    :class="{ 'column-page--themed': !isLegacyTheme }"
    :data-theme="themeAttr"
    :style="passwordKeyboardInset ? { paddingBottom: `${passwordKeyboardInset}px` } : undefined"
  >
    <template v-if="isLegacyTheme">
    <!-- 封面图片 -->
    <div class="cover-container">
      <img :src="`${addWebpProcess(column?.cover || '')},image/resize,w_750`" :alt="column?.name" class="cover-image" >
    </div>

    <!-- 专栏信息 -->
    <div class="column-info">
      <h2 class="column-title">{{ column?.name }}</h2>
      <p class="column-description">{{ column?.intro }}</p>
      <p class="column-update">{{ column?.updateInfo }}</p>
    </div>

    <!-- 专栏已下架提示 -->
    <div v-if="columnDetail?.shelfStatus !== 1" class="shelf-status-warning">
      <img src="/images/blank.png" :alt="t('shelfOfflineAlt')" class="shelf-status-icon">
      <p class="shelf-status-text">{{ t('columnOfflineText') }}</p>
    </div>

    <!-- Tab 切换（仅当专栏未下架时显示） -->
    <div v-if="columnDetail?.shelfStatus === 1" class="tabs">
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'detail' }"
        @click="handleTabChange('detail')"
      >
        <span class="tab-btn-label">{{ t('tabDetail') }}</span>
      </button>
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'catalog' }"
        @click="handleTabChange('catalog')"
      >
        <span class="tab-btn-label">{{ t('tabCatalog') }}</span>
      </button>
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'pdf' }"
        @click="handleTabChange('pdf')"
      >
        <span class="tab-btn-label">{{ t('tabPdf') }}</span>
      </button>
    </div>

    <!-- Tab 内容（仅当专栏未下架时显示） -->
    <div v-if="columnDetail?.shelfStatus === 1" class="tab-content">
      <!-- 详情 Tab -->
      <div v-show="activeTab === 'detail'" class="detail-content">
        <SafeHtml :html="column?.description || ''" class-name="detail-text" />
      </div>

      <!-- 目录 Tab -->
      <div v-show="activeTab === 'catalog'" class="catalog-content">
        <!-- 空状态 -->
        <div v-if="!videos || videos.length === 0" class="empty-state">
          <img src="/images/blank.png" :alt="t('emptyNoVideoAlt')" class="empty-image">
        </div>
        <!-- 视频列表 -->
        <template v-else>
          <div
            v-for="video in videos"
            :key="video.id"
            class="video-item"
            @click="handleVideoClick(video)"
          >
            <div class="video-thumbnail">
              <img :src="addWebpProcess(video.thumbnail)" :alt="video.title" >
              <div class="play-icon"/>
              <span class="video-duration">{{ video.duration }}</span>
            </div>
            <div class="video-info">
              <h3 class="video-title">{{ video.title }}</h3>
              <div class="video-meta">
                <span class="meta-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {{ video.viewCount }}
                </span>
                <span class="meta-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {{ video.updateTime }}
                </span>
              </div>
            </div>
          </div>
          <!-- 加载更多提示 -->
          <div v-if="isLoadingMoreVideos" class="video-loading">
            {{ t('loadMoreVideos') }}
          </div>
          <div v-else-if="!hasMoreVideos && videos.length > 0" class="video-loading">
            {{ t('allVideosLoaded') }}
          </div>
        </template>
      </div>

      <div v-show="activeTab === 'pdf'" class="pdf-content">
        <LearningMaterialPanel :items="learningMaterials" :themed="false" />
      </div>
    </div>
    </template>

    <template v-else>
      <div class="cover-container cover-container--themed">
        <img :src="`${addWebpProcess(column?.cover || '')},image/resize,w_750`" :alt="column?.name" class="cover-image">
      </div>
      <div v-if="columnDetail?.shelfStatus !== 1" class="shelf-status-warning">
        <img src="/images/blank.png" :alt="t('shelfOfflineAlt')" class="shelf-status-icon">
        <p class="shelf-status-text">{{ t('columnOfflineText') }}</p>
      </div>
      <ColumnInlineBody
        v-else
        :column-title="column?.name || ''"
        :column-intro="column?.intro || ''"
        :column-desc-html="column?.description || ''"
        :videos="videos"
        :active-tab="activeTab"
        show-pdf-tab
        :loading-more="isLoadingMoreVideos"
        :has-more="hasMoreVideos"
        @update:active-tab="handleTabChange"
        @select-video="handleVideoClick"
      >
        <template #pdf>
          <LearningMaterialPanel :items="learningMaterials" :themed="true" />
        </template>
      </ColumnInlineBody>
    </template>

    <!-- 底部固定订阅按钮（仅当专栏未下架且未订阅时显示） -->
    <div v-if="columnDetail?.shelfStatus === 1 && !isSubscribed" class="fixed-bottom-btn safe-area-bottom">
      <button
        class="subscribe-btn"
        :class="{ 'subscribe-btn--themed': !isLegacyTheme }"
        :disabled="isSubscribing"
        @click="handleSubscribe"
      >
        {{ isSubscribing ? t('subscribing') : t('subscribeColumn') }}
      </button>
    </div>

    <!-- 密码输入弹窗 -->
    <div
      v-if="showPasswordModal"
      class="password-modal-overlay"
      :style="passwordKeyboardInset ? { paddingBottom: `${passwordKeyboardInset}px` } : undefined"
      @click="closePasswordModal"
    >
      <div class="password-modal" @click.stop>
        <div class="password-modal-header">
          <h3 class="password-modal-title">{{ t('enterPasswordTitle') }}</h3>
          <button class="password-modal-close" @click="closePasswordModal">×</button>
        </div>
        <div class="password-modal-body">
          <input
            ref="passwordInputEl"
            v-model="passwordInput"
            type="password"
            class="password-input"
            :placeholder="t('placeholderPassword')"
            autocomplete="current-password"
            @change="syncPasswordFromEl"
            @keyup.enter="confirmPassword"
          >
        </div>
        <div class="password-modal-footer">
          <button
            type="button"
            class="password-confirm-btn"
            :disabled="isSubscribing"
            @click="confirmPassword"
          >
            {{ isSubscribing ? t('subscribing') : (hasFormTemplate && formReg.needFormBeforeSubscribe ? t('nextStep') : t('confirm')) }}
          </button>
        </div>
      </div>
    </div>

    <!-- 手机号输入弹窗 -->
    <div v-if="showPhoneModal" class="password-modal-overlay" @click="closePhoneModal">
      <div class="password-modal" @click.stop>
        <div class="password-modal-header">
          <h3 class="password-modal-title">{{ t('enterPhoneTitle') }}</h3>
          <button class="password-modal-close" @click="closePhoneModal">×</button>
        </div>
        <div class="password-modal-body">
          <input
            v-model="phoneInput"
            type="tel"
            class="password-input"
            :placeholder="t('placeholderPhone')"
            maxlength="16"
            @keyup.enter="confirmPhone"
          >
        </div>
        <div class="password-modal-footer">
          <button class="password-confirm-btn" :disabled="!phoneInput.trim() || isSubscribing" @click="confirmPhone">
            {{ isSubscribing ? t('subscribing') : t('confirm') }}
          </button>
        </div>
      </div>
    </div>

    <!-- 信息登记弹窗 -->
    <ColumnFormDialog
      :rid="rid"
      :visible="formReg.showFormDialog.value"
      :form-template="formReg.formTemplate.value"
      :last-form-data="formReg.lastFormData.value"
      :review-note="formReg.reviewNote.value"
      :submitting="formReg.isSubmitting.value"
      @update:visible="formReg.showFormDialog.value = $event"
      @submit="handleFormSubmit"
      @close="formReg.closeFormDialog"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import type { Column, Video } from '~/utils/mockData'
import { getColumn, getColumnVideosWithPagination, useColumnLearningMaterials } from '~/composables/useColumn'
import { checkLoginStatus } from '~/utils/mockData'
import { ensureViewerSessionForColumn } from '~/utils/columnAuth'
import {
  keyboardInsetPx,
  resolvePasswordFieldValue,
} from '~/utils/column-password-field'
import { subscribeColumn, getColumnSubscriptionStatus, getColumnLearningMaterials } from '~/apis/column'
import { appearanceStyleToThemeAttr, isLegacySwipeTheme, normalizeAppearanceStyle } from '~/utils/columnTheme'
import { useToast } from '~/composables/useToast'
import { useColumnFormRegistration } from '~/composables/useColumnFormRegistration'
import { addWebpProcess } from '~/utils/imageUrl'
import { getColumnVideoListStorageKey } from '~/utils/columnVideoListStorage'
import ColumnFormDialog from '~/components/ColumnFormDialog.vue'
import { viewerFormSubmitErrorMessage } from '~/utils/viewerFormSubmitErrorMessage'
import { isInternationalPhone } from '~/utils/is-international-phone'

const route = useRoute()
const rid = route.params.id as string
const toast = useToast()
const { t, lang } = useAppI18n()
const customPageAction = computed(() => route.query.custom_page_action as string | undefined)
const fromCustomPage = computed(() => route.query.from_custom_page === '1')
const customPageReturn = computed(() => route.query.custom_page_return as string | undefined)
const shouldAutoSubscribeAndPlayFromCustomPage = computed(
  () => fromCustomPage.value && customPageAction.value === 'play'
)

// 服务端渲染：获取专栏详情数据
const { data: columnDetail } = await useColumnDetailAsync(rid)
const themeAttr = computed(() => appearanceStyleToThemeAttr(columnDetail.value?.appearanceStyle))
const isLegacyTheme = computed(() =>
  isLegacySwipeTheme(normalizeAppearanceStyle(columnDetail.value?.appearanceStyle)),
)

// 服务端渲染：获取专栏数据（基于 columnDetail）
const { data: column } = await useAsyncData<Column | null>(
  `column-${rid}`,
  async () => {
    if (!columnDetail.value) {
      return null
    }
    return await getColumn(columnDetail.value)
  },
  {
    watch: [columnDetail]
  }
)

// 服务端渲染：获取视频列表（仅在专栏未下架时获取）
const videoPageSize = 10
const { data: videosData } = await useAsyncData(
  `column-videos-${rid}`,
  () => {
    // 如果专栏已下架，不获取视频列表
    if (columnDetail.value?.shelfStatus !== 1) {
      return Promise.resolve({
        list: [],
        total: 0,
        page: 1,
        pageSize: videoPageSize,
      })
    }
    return getColumnVideosWithPagination(rid, 1, videoPageSize)
  },
  {
    watch: [columnDetail]
  }
)

const videos = computed(() => videosData.value?.list || [])
const videoTotal = computed(() => videosData.value?.total || 0)
const videoPage = ref(1)

const activeTab = ref<'detail' | 'catalog' | 'pdf'>('catalog')
const isSubscribing = ref(false)
const isSubscribed = ref(false)
const { learningMaterials, refreshLearningMaterials } = useColumnLearningMaterials(
  () => getColumnLearningMaterials(rid),
)
const handleTabChange = (tab: 'detail' | 'catalog' | 'pdf') => {
  if (tab === 'pdf' && !isSubscribed.value) {
    void handleSubscribe()
    return
  }
  activeTab.value = tab
}
const showPasswordModal = ref(false)
const passwordInput = ref('')
const passwordInputEl = ref<HTMLInputElement | null>(null)
const passwordKeyboardInset = ref(0)
const showPhoneModal = ref(false)
const phoneInput = ref('')
const pendingPassword = ref<string | undefined>(undefined)

function syncPasswordFromEl() {
  const fromDom = passwordInputEl.value?.value
  if (typeof fromDom === 'string') {
    passwordInput.value = fromDom
  }
}

function currentPassword(): string {
  const password = resolvePasswordFieldValue(
    passwordInputEl.value,
    passwordInput.value,
  )
  if (password) {
    passwordInput.value = password
    pendingPassword.value = password
  }
  return password || pendingPassword.value || ''
}

function updatePasswordKeyboardInset() {
  if (!import.meta.client) {
    return
  }
  passwordKeyboardInset.value = keyboardInsetPx(
    window.visualViewport,
    window.innerHeight,
  )
}

watch(showPasswordModal, (open) => {
  if (!import.meta.client) {
    return
  }
  if (open) {
    updatePasswordKeyboardInset()
    window.visualViewport?.addEventListener('resize', updatePasswordKeyboardInset)
    window.visualViewport?.addEventListener('scroll', updatePasswordKeyboardInset)
    return
  }
  window.visualViewport?.removeEventListener('resize', updatePasswordKeyboardInset)
  window.visualViewport?.removeEventListener('scroll', updatePasswordKeyboardInset)
  passwordKeyboardInset.value = 0
})

// 信息登记
const formReg = useColumnFormRegistration(rid)
const hasFormTemplate = computed(() => !!columnDetail.value?.formTemplate)
/** 订阅前填表：表单提交成功后需再执行订阅 */
const pendingSubscribeAfterFormSubmit = ref(false)

// 分页相关状态
const isLoadingMoreVideos = ref(false)
const hasMoreVideos = computed(() => videos.value.length < videoTotal.value)

// 获取订阅状态（客户端）
const fetchSubscriptionStatus = async () => {
  // 只在客户端且有 token 时请求
  if (!import.meta.client || !(await checkLoginStatus(rid))) {
    return
  }

  try {
    const data = await getColumnSubscriptionStatus(rid);
    isSubscribed.value = data.isSubscribed
  } catch (error) {
    // 静默失败，不影响页面展示
    console.error('获取订阅状态失败:', error)
  }
}

// 更新订阅状态
const updateSubscriptionStatus = (status: boolean) => {
  isSubscribed.value = status
}

// 加载更多视频
const loadMoreVideos = async () => {
  if (isLoadingMoreVideos.value || !hasMoreVideos.value) {
    return
  }
  
  try {
    isLoadingMoreVideos.value = true
    const nextPage = videoPage.value + 1
    const data = await getColumnVideosWithPagination(rid, nextPage, videoPageSize)
    
    // 更新视频列表数据
    if (videosData.value) {
      videosData.value = {
        ...videosData.value,
        list: [...videosData.value.list, ...data.list],
        total: data.total,
        page: data.page,
        pageSize: data.pageSize,
      }
    }
    videoPage.value = nextPage
  } catch (error) {
    console.error('加载更多视频失败:', error)
    toast.error(t('toastLoadMoreFailed'))
  } finally {
    isLoadingMoreVideos.value = false
  }
}

// 页面滚动处理（监听整个页面滚动）
const handlePageScroll = () => {
  if (activeTab.value !== 'catalog' || isLoadingMoreVideos.value || !hasMoreVideos.value) {
    return
  }
  
  const scrollTop = window.pageYOffset || document.documentElement.scrollTop
  const windowHeight = window.innerHeight
  const documentHeight = document.documentElement.scrollHeight
  
  // 距离底部100px时加载更多
  if (documentHeight - scrollTop - windowHeight < 100) {
    loadMoreVideos()
  }
}

function delay(time: number) {
  return new Promise(resolve => setTimeout(resolve, time))
}

const redirectToCustomPage = () => {
  if (!import.meta.client) {
    return
  }

  const decodedReturn = (() => {
    const rawReturn = customPageReturn.value
    if (!rawReturn) return ''
    try {
      return decodeURIComponent(rawReturn)
    } catch {
      return rawReturn
    }
  })()

  if (decodedReturn.startsWith('/custom-page/')) {
    window.location.href = decodedReturn
  }
}

/** 与 handleVideoClick 一致：仅当已订阅且信息登记允许观看时，才允许回低代码页继续观看 */
const canReturnToCustomPageForPlay = async (): Promise<boolean> => {
  if (columnDetail.value?.shelfStatus !== 1) {
    toast.error(t('toastColumnOfflineWatch'))
    return false
  }
  if (!(await checkLoginStatus(rid))) {
    return false
  }
  await fetchSubscriptionStatus()
  if (!isSubscribed.value) {
    return false
  }
  if (hasFormTemplate.value) {
    await formReg.checkFormStatus()
    if (!formReg.canWatch.value) {
      if (formReg.isPendingReview.value) {
        toast.error(t('toastFormPending'))
      }
      return false
    }
  }
  return true
}

const tryRedirectToCustomPageAfterVerification = async () => {
  if (!shouldAutoSubscribeAndPlayFromCustomPage.value) {
    return
  }
  if (!(await canReturnToCustomPageForPlay())) {
    return
  }
  redirectToCustomPage()
}

// 客户端初始化
onMounted(async () => {
  // 初始化视频页码
  if (videosData.value) {
    videoPage.value = videosData.value.page
  }
  // Web 专栏：进入页面即尝试建立游客会话，便于拉取订阅状态
  if (import.meta.client) {
    await ensureViewerSessionForColumn(rid)
  }
  // 如果有 token，获取订阅状态（客户端）
  await fetchSubscriptionStatus();
  await refreshLearningMaterials()

  // 检查信息登记状态（需要登录后才有效）
  if (hasFormTemplate.value && (await checkLoginStatus(rid))) {
    await formReg.checkFormStatus()
  }

  // 自定义页面的验证需要自动订阅
  if (shouldAutoSubscribeAndPlayFromCustomPage.value && !isSubscribed.value) {
    await handleSubscribe();
  }

  // 检查是否需要自动订阅（登录成功后返回）
  if (import.meta.client) {
    const shouldAutoSubscribe = sessionStorage.getItem(`auto_subscribe_${rid}`)
    if (shouldAutoSubscribe && (await checkLoginStatus(rid))) {
      sessionStorage.removeItem(`auto_subscribe_${rid}`)
      // 延迟一下，确保页面已加载完成
      await delay(100);
      handleSubscribeWithPasswordAndForm();
    }

    if (shouldAutoSubscribeAndPlayFromCustomPage.value && (await checkLoginStatus(rid))) {
      if (isSubscribed.value) {
        await delay(100)
        await tryRedirectToCustomPageAfterVerification()
      } else {
        await delay(100)
        handleSubscribeWithPasswordAndForm()
      }
    }
    
    // 监听页面滚动，实现自动加载更多
    window.addEventListener('scroll', handlePageScroll)
  }
})

// 清理滚动监听
onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('scroll', handlePageScroll)
    window.visualViewport?.removeEventListener('resize', updatePasswordKeyboardInset)
    window.visualViewport?.removeEventListener('scroll', updatePasswordKeyboardInset)
  }
})

// 执行订阅操作
const performSubscribe = async (password?: string, phone?: string) => {
  if (isSubscribing.value || isSubscribed.value) {
    return
  }

  // 检查专栏是否已下架
  if (columnDetail.value?.shelfStatus !== 1) {
    toast.error(t('toastColumnOfflineSubscribe'))
    return
  }

  isSubscribing.value = true
  try {
    const response = await subscribeColumn({ rid, password, phone });
    if (response.statusCode === 501) {
      // 需要输入手机号，显示手机号输入弹窗
      // 保存当前密码（如果有），以便后续一起提交
      if (password) {
        pendingPassword.value = password
      }
      showPhoneModal.value = true
      phoneInput.value = ''
      isSubscribing.value = false
      return;
    }
    if (response.statusCode !== 200) {
      showPhoneModal.value = false;
      toast.error(response.message);
      return;
    } else {
      // 订阅成功，更新订阅状态
      updateSubscriptionStatus(true)
      // 关闭所有弹窗
      showPasswordModal.value = false
      showPhoneModal.value = false
      passwordInput.value = ''
      phoneInput.value = ''
      pendingPassword.value = undefined
      // 显示成功提示
      toast.success(t('toastSubscribeSuccess'))

      // 订阅成功后检查信息登记（配置为订阅后弹出的场景）
      if (hasFormTemplate.value) {
        await formReg.checkAfterSubscribe()
      }

      await tryRedirectToCustomPageAfterVerification()
    }
  } catch (error: unknown) {
    const fetchError = error as { statusCode?: number; data?: { message?: string }; message?: string };
    const statusCode = fetchError.statusCode;
    const message = fetchError?.data?.message || fetchError?.message;
    if (message) {
      toast.error(message);
    } else {
      switch(statusCode) {
        case 401:
          toast.error(t('toastWrongPassword'));
          break;
        case 404:
          toast.error(t('toastColumnNotFound'));
          break;
        case 403:
          toast.error(t('toastColumnNotListed'))
          break;
        case 500:
          toast.error(t('toastServerError'))
          break;
        default:
          toast.error(`${JSON.stringify(error)}`);
          break;
      }
    }
  } finally {
    isSubscribing.value = false
  }
}

// 视频点击
const handleVideoClick = async (video: Video) => {
  // 检查专栏是否已下架
  if (columnDetail.value?.shelfStatus !== 1) {
    toast.error(t('toastColumnOfflineVideo'))
    return
  }

  // 将视频信息存储到 sessionStorage，供播放页使用
  if (import.meta.client) {
    sessionStorage.setItem(`video_${video.id}`, JSON.stringify(video))
    // 将已加载的视频列表传给播放页，作为 videoList 的初始值
    const listPayload = {
      list: videosData.value?.list ?? [],
      total: videosData.value?.total ?? 0,
      page: videoPage.value,
      pageSize: videoPageSize,
    }
    sessionStorage.setItem(getColumnVideoListStorageKey(rid), JSON.stringify(listPayload))
  }

  // 检查登录状态（Web 专栏先尝试游客会话）
  if (!(await checkLoginStatus(rid))) {
    if (!(await ensureViewerSessionForColumn(rid))) {
      toast.error(t('toastServerError'))
      return
    }
  }

  // 检查订阅状态
  if (!isSubscribed.value) {
    // 已登录但未订阅，显示提示
    toast.error(t('toastSubscribeToWatch'))
    return
  }

  // 检查信息登记状态是否允许观看（点击观看时重新拉取最新状态，避免提交后管理员已审核通过但用户未刷新的情况）
  if (hasFormTemplate.value) {
    await formReg.checkFormStatus()
    if (!formReg.canWatch.value) {
      if (formReg.isPendingReview.value) {
        toast.error(t('toastFormPending'))
      }
      return
    }
  }

  // 已登录且已订阅，跳转到播放页
  window.location.href = `/column/${rid}/play/${video.id}`
}

// 订阅按钮
const handleSubscribe = async (e?: Event) => {
  // 阻止默认行为和事件冒泡
  if (e) {
    e.preventDefault()
    e.stopPropagation()
  }

  // 检查专栏是否已下架
  if (columnDetail.value?.shelfStatus !== 1) {
    toast.error(t('toastColumnOfflineSubscribe'))
    return
  }

  // 检查登录状态（Web 专栏先尝试游客会话）
  if (!(await checkLoginStatus(rid))) {
    if (!(await ensureViewerSessionForColumn(rid))) {
      if (import.meta.client) {
        sessionStorage.setItem(`auto_subscribe_${rid}`, 'true')
      }
      toast.error(t('toastServerError'))
      return
    }
  }

  // 已登录，检查是否需要密码
  handleSubscribeWithPasswordAndForm();
}

function handleSubscribeWithPasswordAndForm() {
  // 已登录，若为「订阅前填表」则先弹表单并拦截订阅，填完后再执行订阅
  const password = currentPassword();
  if (
    (columnDetail.value?.accessType !== 'password' || password) && 
    hasFormTemplate.value && 
    formReg.needFormBeforeSubscribe.value
  ) {
    formReg.openFormBeforeSubscribe()
    pendingSubscribeAfterFormSubmit.value = true
    return
  }
  
  handleSubscribeWithPassword();
}

function handleSubscribeWithPassword() {
  // 检查是否需要密码
  if (columnDetail.value?.accessType === 'password') {
    const password = currentPassword();
    if (password) {
      performSubscribe(password);
    } else {
      // 需要密码，显示密码输入弹窗
      showPasswordModal.value = true
      passwordInput.value = ''
    }
  } else {
    // 不需要密码，直接执行订阅
    performSubscribe()
  }
}

// 关闭密码弹窗
const closePasswordModal = () => {
  if (!isSubscribing.value) {
    showPasswordModal.value = false
    passwordInput.value = ''
  }
}

// 确认密码并订阅
const confirmPassword = async () => {
  const password = currentPassword()
  if (!password) {
    toast.error(t('toastEnterPassword'))
    return
  }

  // 已登录，若为「订阅前填表」则先弹表单并拦截订阅，填完后再执行订阅
  if (hasFormTemplate.value && formReg.needFormBeforeSubscribe.value) {
    pendingPassword.value = password
    showPasswordModal.value = false
    formReg.openFormBeforeSubscribe()
    pendingSubscribeAfterFormSubmit.value = true
    return
  }
  
  await performSubscribe(password)
}

// 关闭手机号弹窗
const closePhoneModal = () => {
  if (!isSubscribing.value) {
    showPhoneModal.value = false
    phoneInput.value = ''
    pendingPassword.value = undefined
  }
}

// 确认手机号并订阅
const confirmPhone = async () => {
  if (!phoneInput.value.trim()) {
    toast.error(t('toastEnterPhone'))
    return
  }
  
  if (!isInternationalPhone(phoneInput.value.trim())) {
    toast.error(t('toastInvalidPhone'))
    return
  }
  
  // 如果有待提交的密码，一起提交
  await performSubscribe(pendingPassword.value, phoneInput.value.trim())
}

// 信息登记表单提交
const handleFormSubmit = async (formData: Record<string, unknown>) => {
  try {
    const result = await formReg.submitForm(formData)
    if (result.canWatch) {
      toast.success(t('toastFormOk'))
    } else if (result.needReview) {
      toast.success(t('toastFormReview'))
    }
    // 若是「订阅前填表」流程，表单提交成功后执行订阅（订阅成功后在 performSubscribe 内回跳）
    const willContinueSubscribe = pendingSubscribeAfterFormSubmit.value
    if (willContinueSubscribe) {
      pendingSubscribeAfterFormSubmit.value = false
      handleSubscribeWithPassword()
    }
    if (!willContinueSubscribe) {
      await tryRedirectToCustomPageAfterVerification()
    }
  } catch (error: unknown) {
    toast.error(viewerFormSubmitErrorMessage(error, lang.value))
  }
}

// 设置页面标题
useHead(() => ({
  title: column.value?.name || t('columnDetailFallback'),
  meta: [{ name: 'description', content: column.value?.description || '' }]
}))
</script>

<style scoped>
.column-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: 80px;
}

.column-page--themed {
  background: var(--col-page-bg, #f5f5f5);
}

.column-page--themed .cover-container--themed {
  background: var(--col-hero-pad, #f0f2f5);
}

.column-page--themed .subscribe-btn--themed {
  background: var(--col-accent, #1890ff);
}

.column-page--themed .subscribe-btn--themed:hover {
  background: var(--col-accent-strong, #096dd9);
}

.column-page--themed .subscribe-btn--themed:disabled {
  background: var(--col-accent, #1890ff);
}

/* 封面 */
.cover-container {
  width: 100%;
  aspect-ratio: 16/9;
  overflow: hidden;
  background: #000;
}

.cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 专栏信息 */
.column-info {
  padding: 16px;
  background: #fff;
  border-bottom: 8px solid #f5f5f5;
}

.column-title {
  font-size: 18px;
  font-weight: 600;
  color: #000;
  margin-bottom: 8px;
}

.column-description {
  font-size: 14px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 8px;
  word-wrap: break-word;
  word-break: break-word;
  overflow-wrap: break-word;
  white-space: normal;
}

.column-update {
  font-size: 13px;
  color: #666;
}

/* Tabs：固定高度，切换时避免整页上下跳动 */
.tabs {
  display: flex;
  align-items: stretch;
  height: 44px;
  box-sizing: border-box;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.tab-btn {
  flex: 1;
  height: 100%;
  padding: 0;
  background: none;
  border: none;
  font-size: 14px;
  font-weight: 400;
  color: #999;
  cursor: pointer;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  box-sizing: border-box;
  transition: color 0.2s;
}

.tab-btn-label {
  display: inline-block;
  line-height: 1;
  font-weight: inherit;
  color: inherit;
  transition: transform 0.2s, font-weight 0.2s;
}

.tab-btn.active {
  color: #111;
}

.tab-btn.active .tab-btn-label {
  font-weight: 600;
  transform: scale(1.15);
  transform-origin: center center;
}

.tab-btn.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 4px;
  background: #1890ff;
  border-radius: 2px;
}

/* Tab 内容 */
.tab-content {
  min-height: 400px;
}

.detail-content {
  padding: 16px;
  background: #fff;
  position: relative;
}

.detail-text {
  font-size: 14px;
  color: #333;
  line-height: 1.8;
  width: 100%;
  max-width: 100%;
  overflow-wrap: break-word;
  word-wrap: break-word;
  word-break: break-word;
  overflow-x: hidden;
  box-sizing: border-box;
}

.detail-text :deep(*) {
  max-width: 100%;
  box-sizing: border-box;
}

.detail-text :deep(img) {
  max-width: 100%;
  height: auto;
  display: block;
}

.detail-text :deep(table) {
  max-width: 100%;
  table-layout: fixed;
  word-wrap: break-word;
}

.detail-text :deep(pre),
.detail-text :deep(code) {
  max-width: 100%;
  overflow-x: auto;
  word-wrap: break-word;
  white-space: pre-wrap;
}

.content-badge {
  position: absolute;
  top: 16px;
  right: 16px;
  background: #ff4d4f;
  color: #fff;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
}

.catalog-content {
  background: #fff;
}

.pdf-content {
  background: #fff;
  padding: 16px;
}

.video-loading {
  padding: 20px;
  text-align: center;
  font-size: 14px;
  color: #666;
  background: #fff;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  min-height: 400px;
}

.empty-image {
  width: 20%;
  height: auto;
  opacity: 0.6;
}

/* 底部固定按钮容器 */
.fixed-bottom-btn {
  position: fixed;
  bottom: 34px;
  left: 0;
  right: 0;
  padding: 12px 16px;
  z-index: 100;
}

.safe-area-bottom {
  padding-bottom: constant(safe-area-inset-bottom);
  padding-bottom: env(safe-area-inset-bottom);
}

/* 底部订阅按钮 */
.subscribe-btn {
  width: 100%;
  height: 44px;
  background: #1890ff;
  color: #fff;
  border: none;
  border-radius: 22px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  user-select: none;
}

.subscribe-btn:active {
  opacity: 0.8;
  transform: scale(0.98);
}

.subscribe-btn:hover {
  background: #40a9ff;
}

.subscribe-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 视频列表项 */
.video-item {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  background: #fff;
  cursor: pointer;
  transition: background 0.2s;
}

.video-item:active {
  background: #f5f5f5;
}

.video-thumbnail {
  position: relative;
  width: 160px;
  height: 90px;
  flex-shrink: 0;
  border-radius: 4px;
  overflow: hidden;
  background: #f0f0f0;
}

.video-thumbnail img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.play-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 40px;
  height: 40px;
  background: rgba(0, 0, 0, 0.6);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.play-icon::after {
  content: '';
  width: 0;
  height: 0;
  border-left: 12px solid #fff;
  border-top: 8px solid transparent;
  border-bottom: 8px solid transparent;
  margin-left: 3px;
}

.video-duration {
  position: absolute;
  bottom: 4px;
  right: 4px;
  padding: 2px 6px;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 12px;
  border-radius: 2px;
}

.video-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}

.video-title {
  font-size: 15px;
  color: #000;
  line-height: 1.4;
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.video-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #666;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.meta-item svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

/* 专栏已下架提示 */
.shelf-status-warning {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  background: #fff;
  border-bottom: 8px solid #f5f5f5;
  min-height: 300px;
}

.shelf-status-icon {
  width: 64px;
  height: 42px;
  opacity: 0.3;
  margin-bottom: 16px;
}

.shelf-status-text {
  font-size: 14px;
  color: #666;
  text-align: center;
}

/* 密码输入弹窗 */
.password-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.password-modal {
  width: 100%;
  max-width: 100%;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding: 0;
  animation: slideUp 0.3s;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

.password-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #eee;
}

.password-modal-title {
  font-size: 17px;
  font-weight: 600;
  color: #000;
  margin: 0;
}

.password-modal-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  font-size: 24px;
  color: #666;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  transition: color 0.2s;
}

.password-modal-close:active {
  color: #000;
}

.password-modal-body {
  padding: 20px;
}

.password-input {
  width: 100%;
  height: 48px;
  padding: 0 16px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  font-size: 16px;
  color: #000;
  background: #fff;
  box-sizing: border-box;
  transition: border-color 0.2s;
}

.password-input:focus {
  outline: none;
  border-color: #1890ff;
}

.password-input::placeholder {
  color: #666;
}

.password-modal-footer {
  padding: 12px 20px 20px;
  padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px));
}

.password-confirm-btn {
  width: 100%;
  height: 44px;
  background: #1890ff;
  color: #fff;
  border: none;
  border-radius: 22px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  user-select: none;
}

.password-confirm-btn:active:not(:disabled) {
  opacity: 0.8;
  transform: scale(0.98);
}

.password-confirm-btn:hover:not(:disabled) {
  background: #40a9ff;
}

.password-confirm-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 待审核遮罩 */
.pending-review-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.pending-review-card {
  background: #fff;
  border-radius: 16px;
  padding: 32px 24px;
  text-align: center;
  margin: 0 32px;
  max-width: 320px;
  width: 100%;
}

.pending-review-icon {
  font-size: 40px;
  margin-bottom: 16px;
}

.pending-review-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.pending-review-desc {
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}

/* ========== PC / 平板适配（≥768px） ========== */
@media (min-width: 768px) {
  .column-page {
    padding-top: 24px;
    padding-bottom: 100px;
  }

  /* 居中容器 */
  .cover-container,
  .column-info,
  .shelf-status-warning,
  .tabs,
  .tab-content {
    max-width: 960px;
    margin-left: auto;
    margin-right: auto;
  }

  /* 封面 */
  .cover-container {
    border-radius: 12px;
    max-height: 540px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }

  /* 专栏信息：白色卡片 */
  .column-info {
    margin-top: 16px;
    padding: 24px 28px;
    border-radius: 12px;
    border-bottom: none;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }

  .column-title {
    font-size: 22px;
    margin-bottom: 12px;
  }

  .column-description {
    font-size: 15px;
    margin-bottom: 12px;
  }

  .column-update {
    font-size: 14px;
  }

  /* 已下架提示卡片化 */
  .shelf-status-warning {
    margin-top: 16px;
    border-radius: 12px;
    border-bottom: none;
    padding: 60px 20px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }

  /* Tabs：顶部圆角 */
  .tabs {
    margin-top: 16px;
    height: 48px;
    border-radius: 12px 12px 0 0;
    border-bottom: 1px solid #eee;
  }

  .tab-btn {
    font-size: 15px;
    transition: color 0.2s, background 0.2s;
  }

  .tab-btn.active .tab-btn-label {
    transform: scale(1.12);
  }

  .tab-btn.active::after {
    width: 28px;
    height: 4px;
  }

  .tab-btn:hover:not(.active) {
    color: #666;
    background: #fafafa;
  }

  .tab-btn:first-child {
    border-top-left-radius: 12px;
  }

  .tab-btn:last-child {
    border-top-right-radius: 12px;
  }

  /* Tab 内容：底部圆角卡片（勿用 overflow:hidden，否则在部分布局下会阻断整页纵向滚动） */
  .tab-content {
    background: #fff;
    border-radius: 0 0 12px 12px;
    margin-bottom: 16px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }

  .detail-content {
    padding: 24px 28px;
  }

  .pdf-content {
    padding: 24px 28px;
  }

  .detail-text {
    font-size: 15px;
  }

  /* 视频列表：2 列网格 */
  .catalog-content {
    display: grid;
    grid-template-columns: 1fr;
    gap: 4px;
    padding: 8px;
  }

  .video-item {
    padding: 12px;
    border-radius: 8px;
    gap: 14px;
  }

  .video-item:hover {
    background: #f5f7fa;
  }

  .video-thumbnail {
    width: 200px;
    height: 112px;
  }

  .video-title {
    font-size: 15px;
  }

  /* 空状态与加载提示需要跨列 */
  .empty-state,
  .video-loading {
    grid-column: 1 / -1;
  }

  /* 底部订阅按钮：居中 + 定宽 + 阴影 */
  .fixed-bottom-btn {
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    width: 100%;
    max-width: 960px;
    bottom: 24px;
    padding: 12px 24px;
    pointer-events: none;
  }

  .subscribe-btn {
    max-width: 360px;
    margin: 0 auto;
    display: block;
    box-shadow: 0 6px 20px rgba(24, 144, 255, 0.3);
    pointer-events: auto;
  }

  /* 弹窗：居中显示 */
  .password-modal-overlay {
    align-items: center;
  }

  .password-modal {
    max-width: 420px;
    border-radius: 16px;
    animation: fadeInScale 0.2s ease-out;
  }

  @keyframes fadeInScale {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
}

/* ========== 大屏：视频列表改为双列 ========== */
@media (min-width: 1100px) {
  .catalog-content {
    grid-template-columns: repeat(2, 1fr);
  }

  .video-thumbnail {
    width: 160px;
    height: 90px;
  }
}
</style>

