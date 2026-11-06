<template>
  <plv-dialog
    v-model="visible"
    :title="t('anti_record.dialog_title')"
    width="760px"
    @close="handleClose"
  >
    <div class="column-anti-record-dialog">
      <p class="scope-tip">
        {{ t('anti_record.column_scope_tip') }}
      </p>

      <!-- 总开关（与专栏表单【防录屏】行 radio 双向同步） -->
      <div class="switch-row">
        <span class="switch-label">
          {{ t('anti_record.enable_label') }}
        </span>
        <plv-switch
          v-model="form.enabled"
          active-value="Y"
          inactive-value="N"
        />
      </div>

      <template v-if="form.enabled === 'Y'">
        <!-- 类型二选一：跑马灯 / 水印 -->
        <div class="type-row">
          <span class="switch-label">
            {{ t('anti_record.type_label') }}
          </span>
          <div class="radio-item" @click="form.type = 'marquee'">
            <plv-radio
              :label="t('anti_record.type_marquee')"
              :checked="form.type === 'marquee'"
            />
          </div>
          <div class="radio-item" @click="form.type = 'watermark'">
            <plv-radio
              :label="t('anti_record.type_watermark')"
              :checked="form.type === 'watermark'"
            />
          </div>
        </div>

        <!-- 跑马灯表单 -->
        <div v-if="form.type === 'marquee'" class="form-section">
          <div class="form-row">
            <label>{{ t('anti_record.content_type') }}</label>
            <div class="radio-item" @click="form.marqueeType = 'fixed'">
              <plv-radio
                :label="t('anti_record.content_fixed')"
                :checked="form.marqueeType === 'fixed'"
              />
            </div>
            <div class="radio-item" @click="form.marqueeType = 'nickname'">
              <plv-radio
                :label="t('anti_record.content_nickname')"
                :checked="form.marqueeType === 'nickname'"
              />
            </div>
            <div class="radio-item" @click="form.marqueeType = 'nicknamePhone'">
              <plv-radio
                :label="t('anti_record.content_nickname_phone')"
                :checked="form.marqueeType === 'nicknamePhone'"
              />
            </div>
          </div>
          <div v-if="form.marqueeType === 'fixed'" class="form-row">
            <label class="is-required">
              {{ t('anti_record.content_value') }}
            </label>
            <plv-input
              v-model="form.marquee"
              :maxlength="50"
              :placeholder="t('anti_record.content_placeholder')"
              style="width: 320px"
            />
          </div>
          <div v-else class="form-row">
            <label>&nbsp;</label>
            <span class="tip-text">
              {{
                form.marqueeType === 'nicknamePhone'
                  ? t('anti_record.marquee_nickname_phone_tip')
                  : t('anti_record.marquee_nickname_tip')
              }}
            </span>
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.font_size') }}</label>
            <plv-input-number
              v-model="form.marqueeFontSize"
              :min="1"
              :max="256"
            />
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.font_color') }}</label>
            <plv-color-picker v-model="form.marqueeFontColor" />
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.opacity') }}</label>
            <plv-input-number
              v-model="form.marqueeOpacity"
              :min="0"
              :max="100"
            />
            <span class="percent">%</span>
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.show_mode') }}</label>
            <div class="radio-item" @click="form.marqueeShowMode = 'roll'">
              <plv-radio
                :label="t('anti_record.mode_roll')"
                :checked="form.marqueeShowMode === 'roll'"
              />
            </div>
            <div class="radio-item" @click="form.marqueeShowMode = 'flicker'">
              <plv-radio
                :label="t('anti_record.mode_flicker')"
                :checked="form.marqueeShowMode === 'flicker'"
              />
            </div>
          </div>
          <div v-if="form.marqueeShowMode === 'roll'" class="form-row">
            <label>{{ t('anti_record.speed') }}</label>
            <plv-select v-model="form.marqueeSpeed" style="width: 120px">
              <plv-select-option
                v-for="opt in speedOptions"
                :key="opt.value"
                :value="opt.value"
                :label="opt.label"
              />
            </plv-select>
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.double_marquee') }}</label>
            <plv-switch
              v-model="form.marqueeDoubleEnabled"
              active-value="Y"
              inactive-value="N"
            />
          </div>
          <p class="tip-text dark-marquee-tip">
            {{ t('anti_record.double_marquee_tip') }}
          </p>
        </div>

        <!-- 水印表单 -->
        <div v-else class="form-section">
          <div class="form-row">
            <label>{{ t('anti_record.content_type') }}</label>
            <div class="radio-item" @click="form.watermarkType = 'fixed'">
              <plv-radio
                :label="t('anti_record.content_fixed')"
                :checked="form.watermarkType === 'fixed'"
              />
            </div>
            <div class="radio-item" @click="form.watermarkType = 'nickname'">
              <plv-radio
                :label="t('anti_record.content_nickname')"
                :checked="form.watermarkType === 'nickname'"
              />
            </div>
            <div
              class="radio-item"
              @click="form.watermarkType = 'nicknamePhone'"
            >
              <plv-radio
                :label="t('anti_record.content_nickname_phone')"
                :checked="form.watermarkType === 'nicknamePhone'"
              />
            </div>
          </div>
          <div v-if="form.watermarkType === 'fixed'" class="form-row">
            <label class="is-required">
              {{ t('anti_record.content_value') }}
            </label>
            <plv-input
              v-model="form.watermarkContent"
              :maxlength="20"
              :placeholder="t('anti_record.content_placeholder')"
              style="width: 320px"
            />
          </div>
          <div v-else class="form-row">
            <label>&nbsp;</label>
            <span class="tip-text">
              {{
                form.watermarkType === 'nicknamePhone'
                  ? t('anti_record.watermark_nickname_phone_tip')
                  : t('anti_record.watermark_nickname_tip')
              }}
            </span>
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.font_size') }}</label>
            <plv-select v-model="form.watermarkFontSize" style="width: 120px">
              <plv-select-option
                v-for="opt in fontSizeOptions"
                :key="opt.value"
                :value="opt.value"
                :label="opt.label"
              />
            </plv-select>
          </div>
          <div class="form-row">
            <label>{{ t('anti_record.watermark_opacity') }}</label>
            <plv-input-number
              v-model="form.watermarkOpacity"
              :min="0"
              :max="100"
            />
            <span class="percent">%</span>
          </div>
        </div>

        <!-- 预览（1:1 复用点播三端预览叠加层，D7） -->
        <div class="preview-section">
          <div class="preview-tabs">
            <span
              v-for="(tab, index) in previewTabs"
              :key="index"
              class="preview-tab"
              :class="{ active: previewTab === index }"
              @click="previewTab = index"
            >
              {{ tab }}
            </span>
          </div>
          <div class="preview-box" :class="previewBoxClass">
            <img :src="previewImg" :alt="t('anti_record.preview_alt')" />
            <anti-record-preview-overlay :state="previewState" />
          </div>
        </div>
      </template>

      <div class="actions">
        <cuplayer-button @click="handleSave">
          {{ t('anti_record.save') }}
        </cuplayer-button>
      </div>
    </div>
  </plv-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  Dialog as PlvDialog,
  Input as PlvInput,
  InputNumber as PlvInputNumber,
  Radio as PlvRadio,
  Select as PlvSelect,
  SelectOption as PlvSelectOption,
  Switch as PlvSwitch,
  ColorPicker as PlvColorPicker,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';
import MobileVsPreview from '@/assets/images/mobile-vs-preview.png';
import MobileLsPreview from '@/assets/images/mobile-ls-preview.png';
import PcWatchPreview from '@/assets/images/pc-watch-preview.png';
import AntiRecordPreviewOverlay from '@/pages/secure-video/components/anti-record-preview-overlay.vue';
import {
  buildAntiRecordPreviewState,
  previewDeviceFromTab,
  type AntiRecordExtLike
} from '@/pages/secure-video/utils/anti-record-preview';
import {
  cloneColumnAntiRecordForm,
  columnAntiRecordSaveErrorKey,
  type ColumnAntiRecordForm
} from '@/tools/column-anti-record';

const { t } = useI18n();

const props = defineProps<{
  value: boolean;
  /** 回显配置：专栏表单 model（与点播弹窗 form 同构） */
  config?: ColumnAntiRecordForm | null;
}>();

const emit = defineEmits(['input', 'save']);

const visible = computed({
  get: () => props.value,
  set: (value) => {
    emit('input', value);
  }
});

const previewTabs = [
  t('anti_record.preview_mobile_v'),
  t('anti_record.preview_mobile_h'),
  t('anti_record.preview_pc')
];
const previewTab = ref(0);

const speedOptions = [
  { label: t('anti_record.speed_slowest'), value: '340' },
  { label: t('anti_record.speed_slower'), value: '270' },
  { label: t('anti_record.speed_slow'), value: '200' },
  { label: t('anti_record.speed_normal'), value: '140' },
  { label: t('anti_record.speed_fast'), value: '60' }
];

const fontSizeOptions = [
  { label: t('anti_record.font_small'), value: 'small' },
  { label: t('anti_record.font_middle'), value: 'middle' },
  { label: t('anti_record.font_large'), value: 'large' }
];

const form = ref<ColumnAntiRecordForm>(cloneColumnAntiRecordForm(props.config));

watch(
  () => [props.value, props.config],
  () => {
    if (props.value) {
      form.value = cloneColumnAntiRecordForm(props.config);
    }
  },
  { immediate: true, deep: true }
);

/**
 * 专栏配置 → 点播预览叠加层消费的 ext 同款键（预览 1:1 复用，D7）
 */
function buildExtLike(f: ColumnAntiRecordForm): AntiRecordExtLike {
  if (f.enabled !== 'Y') {
    return { marqueeEnabled: 'N', watermarkEnabled: 'N' };
  }
  // 预览叠加层只认 fixed/昵称两档：nicknamePhone 预览按昵称占位渲染（占位文案另计）
  const toPreviewContentType = (type?: string) =>
    (type || 'fixed') === 'fixed' ? 'fixed' : 'nickname';
  if (f.type === 'watermark') {
    return {
      marqueeEnabled: 'N',
      watermarkEnabled: 'Y',
      watermarkType: toPreviewContentType(f.watermarkType),
      watermarkContent:
        (f.watermarkType || 'fixed') === 'fixed' ? f.watermarkContent : '',
      watermarkFontSize: f.watermarkFontSize,
      watermarkOpacity: f.watermarkOpacity
    };
  }
  return {
    marqueeEnabled: 'Y',
    watermarkEnabled: 'N',
    marqueeType: toPreviewContentType(f.marqueeType),
    marquee: (f.marqueeType || 'fixed') === 'fixed' ? f.marquee : '',
    marqueeFontSize: f.marqueeFontSize,
    marqueeFontColor: f.marqueeFontColor,
    marqueeOpacity: f.marqueeOpacity,
    marqueeShowMode: f.marqueeShowMode,
    marqueeSpeed: f.marqueeSpeed,
    marqueeDoubleEnabled: f.marqueeDoubleEnabled
  };
}

const previewImg = computed(() => {
  switch (previewTab.value) {
    case 1:
      return MobileLsPreview;
    case 2:
      return PcWatchPreview;
    default:
      return MobileVsPreview;
  }
});

const previewBoxClass = computed(() => {
  if (previewTab.value === 1) return 'preview-box--h';
  if (previewTab.value === 2) return 'preview-box--pc';
  return 'preview-box--v';
});

/** 昵称+手机号预览占位（D6 第三选项） */
const previewNicknamePlaceholder = computed(() => {
  const contentType =
    form.value.type === 'watermark'
      ? form.value.watermarkType || 'fixed'
      : form.value.marqueeType || 'fixed';
  return contentType === 'nicknamePhone'
    ? t('anti_record.preview_nickname_phone_placeholder')
    : t('anti_record.preview_nickname_placeholder');
});

const previewState = computed(() =>
  buildAntiRecordPreviewState(
    form.value.enabled ? buildExtLike(form.value) : {},
    previewNicknamePlaceholder.value,
    { device: previewDeviceFromTab(previewTab.value) }
  )
);

function handleSave() {
  // fixed 内容必填（对齐点播弹窗校验文案）
  const errorKey = columnAntiRecordSaveErrorKey(form.value);
  if (errorKey) {
    Toast.warning(t(errorKey));
    return;
  }
  // 弹窗保存 = 写回表单 model，随专栏保存一起提交（§3.2）
  emit('save', cloneColumnAntiRecordForm(form.value));
  visible.value = false;
}

function handleClose() {
  visible.value = false;
}
</script>

<style scoped lang="scss">
.column-anti-record-dialog {
  .scope-tip {
    margin: 0 0 16px;
    font-size: 12px;
    color: #64748B;
  }

  .switch-row,
  .type-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }

  .switch-label {
    font-size: 14px;
    color: #172554;
    min-width: 72px;
  }

  .radio-item {
    display: inline-flex;
    align-items: center;
    cursor: pointer;
  }

  .form-section {
    border-top: 1px dashed #F1F5F9;
    padding-top: 16px;
  }

  .form-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 14px 0;

    // 仅命中 form-row 直属的行标签：plv-radio 渲染为 <label class="plv-radio">，
    // 且嵌套在 .radio-item 内，用子代选择器避免把 radio 也钉成 100px 导致标签折行
    > label {
      width: 100px;
      font-size: 14px;
      color: #475569;
      flex-shrink: 0;
      text-align: right;

      &.is-required::before {
        content: '*';
        color: #DC2626;
        margin-right: 4px;
      }
    }
  }

  .percent {
    color: #475569;
  }

  .tip-text {
    font-size: 12px;
    color: #64748B;
  }

  .preview-section {
    margin-top: 20px;
    border-top: 1px solid #F1F5F9;
    padding-top: 16px;
  }

  .preview-tabs {
    display: flex;
    gap: 12px;
    margin-bottom: 12px;
  }

  .preview-tab {
    padding: 4px 12px;
    font-size: 13px;
    color: #475569;
    cursor: pointer;
    border: 1px solid #F1F5F9;
    border-radius: 4px;

    &.active {
      color: #0F766E;
      border-color: #0F766E;
    }
  }

  .preview-box {
    position: relative;
    overflow: hidden;
    container-type: inline-size;
    background: #172554;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &--v {
      width: 220px;
      height: 400px;
      margin: 0 auto;
    }

    &--h {
      width: 400px;
      height: 220px;
      margin: 0 auto;
    }

    &--pc {
      width: 480px;
      height: 270px;
      margin: 0 auto;
    }
  }

  .dark-marquee-tip {
    margin: -8px 0 12px 84px;
  }

  .actions {
    text-align: right;
    margin-top: 20px;
  }
}
</style>
