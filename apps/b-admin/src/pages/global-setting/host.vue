<template>
  <div class="host-setting-page">
    <secure-page-panel>
      <page-section-header
        :title="t('global_video_setting.host_page_title')"
        :subtitle="
          t('global_video_setting.host_page_subtitle', {
            n: hostSetting.domainNum || 5
          })
        "
      />
      <div class="content">
        <div class="form-container">
          <div class="setting-section">
            <div class="card-title">
              {{ t('global_video_setting.host_section_no_limit') }}
            </div>
            <div class="radio-item" @click="hostSetting.settingType = 0">
              <plv-radio :checked="hostSetting.settingType === 0">
                {{ t('global_video_setting.host_radio_no_limit') }}
              </plv-radio>
            </div>
            <div class="setting-note">
              {{ t('global_video_setting.host_note_no_limit') }}
            </div>
          </div>

          <div class="setting-section">
            <div class="card-title">
              {{ t('global_video_setting.host_section_forbid') }}
            </div>
            <div class="radio-item" @click="hostSetting.settingType = 1">
              <plv-radio :checked="hostSetting.settingType === 1">
                {{ t('global_video_setting.host_radio_forbid') }}
              </plv-radio>
            </div>
            <div class="setting-note">
              {{ t('global_video_setting.host_note_forbid') }}
            </div>
            <div class="domain-input-section">
              <div class="input-group">
                <plv-input
                  v-model="newDisableDomain"
                  :placeholder="
                    t('global_video_setting.host_placeholder_domain')
                  "
                  @keyup.enter="addDisableDomain"
                />
                <cuplayer-button type="new" @click="addDisableDomain">
                  {{ t('global_video_setting.host_btn_add') }}
                </cuplayer-button>
              </div>
              <div class="domain-list">
                <div
                  v-for="(domain, index) in disableDomainList"
                  :key="index"
                  class="domain-item"
                >
                  <span>{{ domain }}</span>
                  <cuplayer-button
                    type="delete"
                    size="small"
                    @click="removeDisableDomain(index)"
                  >
                    {{ t('global_video_setting.host_btn_delete') }}
                  </cuplayer-button>
                </div>
              </div>
            </div>
          </div>

          <div class="setting-section">
            <div class="card-title">
              {{ t('global_video_setting.host_section_allow') }}
            </div>
            <div class="radio-item" @click="hostSetting.settingType = 2">
              <plv-radio :checked="hostSetting.settingType === 2">
                {{ t('global_video_setting.host_radio_allow') }}
              </plv-radio>
            </div>
            <div class="setting-note">
              {{ t('global_video_setting.host_note_allow') }}
            </div>
            <div class="domain-input-section">
              <div class="input-group">
                <plv-input
                  v-model="newEnableDomain"
                  :placeholder="
                    t('global_video_setting.host_placeholder_domain')
                  "
                  @keyup.enter="addEnableDomain"
                />
                <cuplayer-button type="new" @click="addEnableDomain">
                  {{ t('global_video_setting.host_btn_add') }}
                </cuplayer-button>
              </div>
              <div class="domain-list">
                <div
                  v-for="(domain, index) in enableDomainList"
                  :key="index"
                  class="domain-item"
                >
                  <span>{{ domain }}</span>
                  <cuplayer-button
                    type="delete"
                    size="small"
                    @click="removeEnableDomain(index)"
                  >
                    {{ t('global_video_setting.host_btn_delete') }}
                  </cuplayer-button>
                </div>
              </div>
            </div>
          </div>

          <div class="setting-section">
            <div class="radio-item" @click="hostSetting.settingType = 3">
              <plv-radio :checked="hostSetting.settingType === 3">
                {{ t('global_video_setting.host_radio_composite') }}
              </plv-radio>
            </div>
            <div class="setting-note">
              {{ t('global_video_setting.host_note_composite') }}
            </div>
          </div>

          <div class="instructions">
            <p>{{ t('global_video_setting.host_help_line1') }}</p>
            <p>{{ t('global_video_setting.host_help_line2') }}</p>
          </div>

          <div class="action-buttons">
            <cuplayer-button @click="save">
              {{ t('global_video_setting.host_btn_submit') }}
            </cuplayer-button>
          </div>
        </div>
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import {
  Input as PlvInput,
  Radio as PlvRadio,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { getHostSettingApi, updateHostSettingApi } from '@/apis/secure-video';
import type {
  getHostSettingResult,
  UpdateHostSettingResult
} from '@/types/secure-video';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';

const hostSetting = ref<getHostSettingResult>({
  userid: '',
  enableHost: null,
  disableHost: null,
  settingType: 0,
  domainNum: 0
});

const newEnableDomain = ref('');
const newDisableDomain = ref('');

const enableDomainList = ref<string[]>([]);
const disableDomainList = ref<string[]>([]);

const currentEnableCount = computed(() => enableDomainList.value.length);
const currentDisableCount = computed(() => disableDomainList.value.length);

const parseDomainString = (domainStr: string | null): string[] => {
  if (!domainStr) return [];
  return domainStr.split(',').filter((domain) => domain.trim() !== '');
};

const arrayToDomainString = (domainArray: string[]): string => {
  return domainArray.join(',') + (domainArray.length > 0 ? ',' : '');
};

onMounted(async () => {
  const result = await getHostSettingApi();
  hostSetting.value = result;

  enableDomainList.value = parseDomainString(result.enableHost);
  disableDomainList.value = parseDomainString(result.disableHost);
});

const addEnableDomain = () => {
  const domain = newEnableDomain.value.trim();
  if (!domain) {
    Toast.warning(t('global_video_setting.host_toast_enter_domain'));
    return;
  }

  if (enableDomainList.value.includes(domain)) {
    Toast.warning(t('global_video_setting.host_toast_domain_exists'));
    return;
  }

  const maxN = hostSetting.value.domainNum || 5;
  if (currentEnableCount.value >= maxN) {
    Toast.warning(
      t('global_video_setting.host_toast_max_domains', { n: maxN })
    );
    return;
  }

  enableDomainList.value.push(domain);
  newEnableDomain.value = '';
};

const removeEnableDomain = (index: number) => {
  enableDomainList.value.splice(index, 1);
};

const addDisableDomain = () => {
  const domain = newDisableDomain.value.trim();
  if (!domain) {
    Toast.warning(t('global_video_setting.host_toast_enter_domain'));
    return;
  }

  if (disableDomainList.value.includes(domain)) {
    Toast.warning(t('global_video_setting.host_toast_domain_exists'));
    return;
  }

  const maxN = hostSetting.value.domainNum || 5;
  if (currentDisableCount.value >= maxN) {
    Toast.warning(
      t('global_video_setting.host_toast_max_domains', { n: maxN })
    );
    return;
  }

  disableDomainList.value.push(domain);
  newDisableDomain.value = '';
};

const removeDisableDomain = (index: number) => {
  disableDomainList.value.splice(index, 1);
};

async function save() {
  const payload: UpdateHostSettingResult = {
    settingType: hostSetting.value.settingType,
    enableHost: arrayToDomainString(enableDomainList.value),
    disableHost: arrayToDomainString(disableDomainList.value)
  };

  await updateHostSettingApi(payload);
  Toast.success(t('global_video_setting.toast_save_success'));
}
</script>

<style lang="scss" scoped>
.host-setting-page {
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

.content {
  display: flex;
  justify-content: center;
}

.form-container {
  width: 100%;
}

.setting-section {
  margin-bottom: 32px;
  padding: 20px;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
}

.card-title {
  padding: 14px 16px;
  border-bottom: 1px solid #F1F5F9;
  font-weight: 600;
  color: #172554;
  background: #F8FAFC;
  margin: -20px -20px 16px;
  border-top-left-radius: 5px;
  border-top-right-radius: 5px;
}

.radio-item {
  margin-bottom: 12px;

  :deep(.plv-radio) {
    font-size: 16px;
    font-weight: 500;
  }
}

.setting-note {
  font-size: 14px;
  color: #475569;
  margin-bottom: 16px;
  line-height: 1.5;
}

.domain-input-section {
  margin-top: 16px;
}

.input-group {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;

  .plv-input {
    flex: 1;
  }
}

.domain-list {
  .domain-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    background: #FFFFFF;
    border: 1px solid #F1F5F9;
    border-radius: 4px;
    margin-bottom: 8px;

    &:last-child {
      margin-bottom: 0;
    }

    span {
      font-size: 14px;
      color: #172554;
    }
  }
}

.instructions {
  margin: 32px 0;
  padding: 16px;
  background: #F8FAFC;
  border: 1px solid #14B8A6;
  border-radius: 6px;

  p {
    margin: 0 0 8px;
    font-size: 14px;
    color: #0F766E;
    line-height: 1.5;

    &:last-child {
      margin-bottom: 0;
    }
  }
}

.action-buttons {
  text-align: left;

  .cuplayer-button {
    min-width: 100px;
  }
}
</style>
