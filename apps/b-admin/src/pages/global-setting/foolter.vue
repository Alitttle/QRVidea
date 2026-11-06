<template>
  <div class="footer-setting-page">
    <secure-page-panel>
      <page-section-header :title="t('global_video_setting.footer_page_title')">
        <template #append>
          <span v-if="footerSetting.isFreePackageUser === 'Y'" class="free-tip">
            {{ t('global_video_setting.footer_free_tip') }}
          </span>
        </template>
      </page-section-header>
      <div class="content">
        <div class="form-container">
          <pwc-form-wrap
            :form-data="footerSetting"
            label-model="inline"
            :label-width="120"
          >
            <pwc-form-item
              :label="t('global_video_setting.footer_label_enable')"
            >
              <pwc-switch
                v-model="footerSetting.sharePageFooterEnabled"
                active-value="Y"
                inactive-value="N"
                :disabled="footerSetting.isFreePackageUser === 'Y'"
              />
            </pwc-form-item>
            <pwc-form-item
              :label="t('global_video_setting.footer_label_content')"
            >
              <pwc-input
                v-model="footerSetting.sharePageFooterContent"
                :maxlength="FOOTER_CONTENT_MAX_LENGTH"
                show-word-limit
                :placeholder="
                  t('global_video_setting.footer_placeholder_content')
                "
                :disabled="
                  footerSetting.isFreePackageUser === 'Y' ||
                  footerSetting.sharePageFooterEnabled === 'N'
                "
              />
            </pwc-form-item>
            <pwc-form-item :label="t('global_video_setting.footer_label_link')">
              <pwc-input
                v-model="footerSetting.sharePageFooterUrl"
                :maxlength="FOOTER_URL_MAX_LENGTH"
                show-word-limit
                :placeholder="t('global_video_setting.footer_placeholder_url')"
                :disabled="
                  footerSetting.isFreePackageUser === 'Y' ||
                  footerSetting.sharePageFooterEnabled === 'N'
                "
              />
            </pwc-form-item>
          </pwc-form-wrap>
          <div class="action-buttons">
            <pwc-button
              type="primary"
              :disabled="footerSetting.isFreePackageUser === 'Y'"
              @click="save"
            >
              {{ t('global_video_setting.footer_btn_save') }}
            </pwc-button>
          </div>
        </div>
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  PwcButton,
  PwcFormItem,
  PwcFormWrap,
  PwcInput,
  PwcSwitch,
  useToast
} from '@polyv/vue-components';
import {
  getSharePageFoolterSettingApi,
  updateSharePageFooterApi
} from '@/apis/secure-video';
import type {
  SharePageFoolterSettingResult,
  UpdateSharePageFooterDto
} from '@/types/secure-video';
import { useI18n } from '@/intl/i18n';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { resolveRegisterPageHref } from '@/utils/login-page-href';

function defaultSharePageFooterUrl(): string {
  return resolveRegisterPageHref({
    webDomain: String(import.meta.env.WEB_DOMAIN || ''),
    isDev: Boolean(import.meta.env.IS_DEV),
    windowOrigin:
      typeof window !== 'undefined' ? window.location.origin : undefined
  });
}

const { t } = useI18n();
const { toast } = useToast();

/** 与服务端 updateSharePageFooterConfig 限制保持一致 */
const FOOTER_CONTENT_MAX_LENGTH = 12;
const FOOTER_URL_MAX_LENGTH = 255;

const footerSetting = ref<SharePageFoolterSettingResult>({
  isFreePackageUser: 'Y',
  sharePageFooterEnabled: 'Y',
  sharePageFooterContent: '技术支持：QRVeo二维码',
  sharePageFooterUrl: defaultSharePageFooterUrl()
});

onMounted(async () => {
  const result = await getSharePageFoolterSettingApi();
  if (result.isFreePackageUser === 'N') {
    footerSetting.value = result;
  }
});

async function save() {
  const content = (footerSetting.value.sharePageFooterContent || '').trim();
  const url = (footerSetting.value.sharePageFooterUrl || '').trim();

  if (content.length > FOOTER_CONTENT_MAX_LENGTH) {
    toast.error(t('global_video_setting.footer_toast_content_max'));
    return;
  }
  if (url.length > FOOTER_URL_MAX_LENGTH) {
    toast.error(t('global_video_setting.footer_toast_url_max'));
    return;
  }

  const payload: UpdateSharePageFooterDto = {
    sharePageFooterEnabled: footerSetting.value.sharePageFooterEnabled,
    sharePageFooterContent: footerSetting.value.sharePageFooterContent,
    sharePageFooterUrl: footerSetting.value.sharePageFooterUrl
  };

  await updateSharePageFooterApi(payload);
  toast.success(t('global_video_setting.toast_save_success'));
}
</script>

<style lang="scss" scoped>
.footer-setting-page {
  background-color: #F8FAFC;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;

  :deep(.secure-page-panel) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
}

.free-tip {
  font-size: 14px;
  color: #DC2626;
}

.content {
  display: flex;
  justify-content: space-between;
  gap: 40px;
}

.form-container {
  flex: 1;
  max-width: 500px;
}

.action-buttons {
  margin-top: 32px;
  margin-left: 120px;
}
</style>
