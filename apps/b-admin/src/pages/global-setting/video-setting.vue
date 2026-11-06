<template>
  <div class="video-setting-page">
    <secure-page-panel>
      <page-section-header :title="t('global_video_setting.page_title')" />
      <div class="content">
        <div class="form-container">
          <section class="card">
            <div class="card-title">
              {{ t('global_video_setting.section_play') }}
            </div>
            <div class="card-body">
              <div class="form-row">
                <label>{{ t('global_video_setting.label_player_size') }}</label>
                <plv-select
                  v-model="playerSize"
                  class="w-200"
                  :options="playerSizeOptions"
                  @change="onPlayerSizeChange"
                />
                <template v-if="playerSize === 'diy'">
                  <plv-input
                    v-model="form.width"
                    :placeholder="t('global_video_setting.placeholder_width')"
                  />
                  <plv-input
                    v-model="form.height"
                    :placeholder="t('global_video_setting.placeholder_height')"
                  />
                </template>
              </div>
              <div class="setting-note">
                {{ t('global_video_setting.note_height') }}
              </div>

              <div class="form-row">
                <label>{{ t('global_video_setting.label_preferred') }}</label>
                <plv-select
                  v-model="form.definition"
                  class="w-200"
                  :options="definitionOptions"
                />
              </div>
              <div class="setting-note">
                {{ t('global_video_setting.note_new_video_only') }}
              </div>

              <div class="form-row">
                <label>{{ t('global_video_setting.label_autoplay') }}</label>
                <div class="radio-item" @click="form.autoplay = '1'">
                  <plv-radio :checked="form.autoplay === '1'">
                    {{ t('global_video_setting.yes') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.autoplay = '0'">
                  <plv-radio :checked="form.autoplay === '0'">
                    {{ t('global_video_setting.no') }}
                  </plv-radio>
                </div>
              </div>

              <div class="form-row">
                <label>{{ t('global_video_setting.label_speed_mode') }}</label>
                <div class="radio-item" @click="form.preload = '1'">
                  <plv-radio :checked="form.preload === '1'">
                    {{ t('global_video_setting.open') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.preload = '0'">
                  <plv-radio :checked="form.preload === '0'">
                    {{ t('global_video_setting.close') }}
                  </plv-radio>
                </div>
              </div>
              <div class="setting-note">
                {{ t('global_video_setting.note_new_video_only') }}
              </div>
              <div class="setting-note">
                {{ t('global_video_setting.note_speed_detail') }}
              </div>
            </div>
          </section>

          <div class="card-title">
            {{ t('global_video_setting.section_watermark') }}
          </div>
          <section id="video-watermark" class="card">
            <div class="card-body">
              <div class="form-row">
                <label>
                  {{ t('global_video_setting.label_watermark_show') }}
                </label>
                <div class="radio-item" @click="form.watermark_show = '1'">
                  <plv-radio :checked="form.watermark_show === '1'">
                    {{ t('global_video_setting.show') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.watermark_show = '0'">
                  <plv-radio :checked="form.watermark_show === '0'">
                    {{ t('global_video_setting.hide') }}
                  </plv-radio>
                </div>
              </div>
              <div v-if="form.watermark_show === '1'" class="form-row">
                <label>
                  {{ t('global_video_setting.label_watermark_upload') }}
                </label>
                <plv-image-upload
                  ref="watermarkUploader"
                  v-model="form.watermarkurl1"
                  preview
                  preview-width="36px"
                  preview-height="36px"
                  accept-type="image/png"
                  :data="{
                    imgType: 'watermark'
                  }"
                  @click-local="openWatermarkFilePicker"
                />
              </div>
              <div v-if="form.watermark_show === '1'" class="form-row">
                <label>
                  {{ t('global_video_setting.label_watermark_pos') }}
                </label>
                <div class="radio-item" @click="form.watermarklocation = '1'">
                  <plv-radio :checked="form.watermarklocation === '1'">
                    {{ t('global_video_setting.pos_tl') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.watermarklocation = '2'">
                  <plv-radio :checked="form.watermarklocation === '2'">
                    {{ t('global_video_setting.pos_tr') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.watermarklocation = '3'">
                  <plv-radio :checked="form.watermarklocation === '3'">
                    {{ t('global_video_setting.pos_bl') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.watermarklocation = '4'">
                  <plv-radio :checked="form.watermarklocation === '4'">
                    {{ t('global_video_setting.pos_br') }}
                  </plv-radio>
                </div>
              </div>
              <div class="instructions">
                <p>{{ t('global_video_setting.wm_tip_1') }}</p>
                <p>
                  {{ t('global_video_setting.wm_tip_2_prefix') }}
                  <span style="color: red">png</span>
                  {{ t('global_video_setting.wm_tip_2_suffix') }}
                </p>
                <p>
                  {{ t('global_video_setting.wm_tip_3_prefix') }}
                  <span style="color: red">ass</span>
                  {{ t('global_video_setting.wm_tip_3_suffix') }}
                </p>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-title">
              {{ t('global_video_setting.section_courseware_opt') }}
            </div>
            <div class="card-body">
              <div class="form-row">
                <label>
                  {{ t('global_video_setting.label_courseware_clarity') }}
                </label>
                <div class="radio-item" @click="form.isEdu = '1'">
                  <plv-radio :checked="form.isEdu === '1'">
                    {{ t('global_video_setting.open') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.isEdu = '0'">
                  <plv-radio :checked="form.isEdu === '0'">
                    {{ t('global_video_setting.close') }}
                  </plv-radio>
                </div>
              </div>
              <div class="setting-note">
                {{ t('global_video_setting.note_courseware_clarity') }}
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-title">
              {{ t('global_video_setting.section_preview_duration') }}
            </div>
            <div class="card-body">
              <div class="form-row">
                <label>
                  {{ t('global_video_setting.label_preview_duration_sec') }}
                </label>
                <plv-input
                  v-model.number="form.previewDuration"
                  type="number"
                  min="0"
                />
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-title">
              {{ t('global_video_setting.section_qr_preview') }}
            </div>
            <div class="card-body">
              <div class="form-row">
                <label>
                  {{ t('global_video_setting.label_preview_page_switch') }}
                </label>
                <div class="radio-item" @click="form.closeview = '1'">
                  <plv-radio :checked="form.closeview === '1'">
                    {{ t('global_video_setting.close') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.closeview = '0'">
                  <plv-radio :checked="form.closeview === '0'">
                    {{ t('global_video_setting.open') }}
                  </plv-radio>
                </div>
              </div>
              <div class="setting-note">
                {{ t('global_video_setting.note_preview_page_all_categories') }}
              </div>
            </div>
          </section>

          <section v-if="traceStreamShow" class="card">
            <div class="card-title">
              {{ t('global_video_setting.section_trace_watermark') }}
            </div>
            <div class="card-body">
              <div class="form-row">
                <label>
                  {{ t('global_video_setting.label_trace_watermark') }}
                </label>
                <div class="radio-item" @click="form.traceStream = '0'">
                  <plv-radio :checked="form.traceStream === '0'">
                    {{ t('global_video_setting.close') }}
                  </plv-radio>
                </div>
                <div class="radio-item" @click="form.traceStream = '1'">
                  <plv-radio :checked="form.traceStream === '1'">
                    {{ t('global_video_setting.open') }}
                  </plv-radio>
                </div>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-title">
              {{ t('global_video_setting.section_auth_marquee') }}
            </div>
            <div class="card-body">
              <div class="form-row">
                <label>
                  {{ t('global_video_setting.label_api_endpoint') }}
                </label>
                <plv-input
                  v-model="form.validUrl2"
                  :placeholder="t('global_video_setting.placeholder_api_url')"
                />
              </div>
            </div>
          </section>

          <div class="actions">
            <cuplayer-button :disabled="saving" @click="onSubmit">
              {{ t('global_video_setting.submit') }}
            </cuplayer-button>
          </div>
        </div>
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, nextTick, computed } from 'vue';
import {
  getGlobalVideoSettingApi,
  saveGlobalVideoSettingApi
} from '@/apis/secure-video';
import {
  Input as PlvInput,
  Radio as PlvRadio,
  Select as PlvSelect,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { getWatermarkUrl } from '@/tools/common';
import { useI18n } from '@/intl/i18n';
import {
  DEFAULT_WATERMARK_LOCATION,
  resolveWatermarkLocation
} from './watermark-location';

const { t } = useI18n();
const watermarkUploader = ref<{
  $refs?: { uploadInput?: HTMLInputElement };
} | null>(null);

function openWatermarkFilePicker() {
  const input = watermarkUploader.value?.$refs?.uploadInput;
  if (!input) return;
  input.value = '';
  input.click();
}
const loading = ref(false);
const saving = ref(false);
const traceStreamShow = ref(true);
const playerSize = ref<'300' | '600' | '970' | 'diy'>('600');
const playerSizeOptions = computed(() => [
  { label: '300', value: '300' },
  { label: '600', value: '600' },
  { label: '970', value: '970' },
  { label: t('global_video_setting.player_diy'), value: 'diy' }
]);
const definitionOptions = computed(() => [
  { label: t('global_video_setting.def_fluent'), value: '1' },
  { label: t('global_video_setting.def_hd'), value: '2' },
  { label: t('global_video_setting.def_uhd'), value: '3' }
]);

const form = reactive({
  // PlayProfile.ext
  definition: '2',
  width: 600,
  height: 0,
  autoplay: '0',
  preload: '1',
  watermark_show: '0',
  watermarkurl1: '',
  watermarklocation: DEFAULT_WATERMARK_LOCATION,
  closeview: '0',
  isEdu: '0',
  traceStream: '0',
  validUrl2: '',
  // UserConfig
  previewDuration: 180
});

async function fetchData() {
  loading.value = true;
  try {
    const payload = await getGlobalVideoSettingApi();
    const playProfile = payload.playProfile || {};
    const userconfig = payload.userconfig || {};
    const ext = playProfile.ext || {};

    form.definition = String(ext.my_br ?? ext.definition ?? form.definition);
    form.width = Number(ext.width ?? form.width);
    form.height = Number(ext.height ?? form.height);
    form.autoplay = ext.autoplay ?? form.autoplay;
    form.preload =
      ext.preload === 'true'
        ? '1'
        : ext.preload === 'false'
          ? '0'
          : form.preload;
    form.watermark_show = ext.watermark_show ?? form.watermark_show;
    form.watermarkurl1 = getWatermarkUrl(
      ext.watermarkurl1 ?? form.watermarkurl1
    );
    form.watermarklocation = resolveWatermarkLocation(
      ext.watermarklocation ?? form.watermarklocation
    );
    form.closeview = ext.closeview ?? form.closeview;
    form.isEdu = (ext.isEdu ?? form.isEdu) || '0';
    form.traceStream = String(
      typeof ext.traceStream === 'number'
        ? ext.traceStream
        : (ext.traceStream ?? form.traceStream)
    );
    form.validUrl2 = ext.validUrl2 ?? form.validUrl2 ?? '';
    form.previewDuration = Number(
      userconfig.previewDuration ?? form.previewDuration
    );
    traceStreamShow.value = payload.traceStreamShow ?? true;

    if (form.width === 300 || form.width === 600 || form.width === 970) {
      playerSize.value = String(form.width) as any;
      form.height = 0;
    } else {
      playerSize.value = 'diy';
    }
  } finally {
    loading.value = false;
  }
}

function onPlayerSizeChange() {
  if (playerSize.value === 'diy') return;
  const w = Number(playerSize.value);
  form.width = w;
  form.height = 0;
}

async function onSubmit() {
  saving.value = true;
  try {
    const payload = {
      previewDuration: form.previewDuration,
      definition: form.definition,
      width: String(form.width),
      height: String(form.height),
      autoplay: form.autoplay,
      preload: form.preload === '1' ? 'true' : 'false',
      watermarkshow: form.watermark_show,
      watermarklocation: resolveWatermarkLocation(form.watermarklocation),
      closeview: form.closeview,
      isEdu: form.isEdu,
      traceStream: Number(form.traceStream),
      validUrl2: form.validUrl2,
      watermarkurl1: form.watermarkurl1
        .split('?')[0]
        .replace('https://img.videocc.net', '')
    } as Record<string, any>;

    await saveGlobalVideoSettingApi(payload);
    Toast.success(t('global_video_setting.toast_save_success'));
    await fetchData();
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  await fetchData();
  // 检查 URL 中的锚点并滚动到对应位置
  await nextTick();
  const hash = window.location.hash;
  if (hash === '#video-watermark') {
    setTimeout(() => {
      const element = document.getElementById('video-watermark');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }
});
</script>

<style scoped>
.video-setting-page {
  background-color: #F8FAFC;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.video-setting-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.content {
  display: flex;
  justify-content: center;
}

.form-container {
  width: 100%;
}

.setting-note {
  font-size: 14px;
  color: #475569;
  margin: 4px 0 0 172px;
  color: red;
}

.instructions {
  margin: 12px 0 0 160px;
  padding: 12px;
  background: #F8FAFC;
  border: 1px solid #F1F5F9;
  border-radius: 6px;
  color: #172554;
}

.instructions p {
  margin: 0 0 6px;
  font-size: 14px;
}

.instructions p:last-child {
  margin-bottom: 0;
}

.card {
  background: #FFFFFF;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  margin-bottom: 16px;
}

.card-title {
  padding: 14px 16px;
  border-bottom: 1px solid #F1F5F9;
  font-weight: 600;
  color: #172554;
  background: #F8FAFC;
  border-top-left-radius: 5px;
  border-top-right-radius: 5px;
}

.card-body {
  padding: 16px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0;
}

.form-row > label:first-child {
  width: 160px;
  color: #475569;
}

.w-200 {
  width: 200px;
}

.actions {
  text-align: left;
  margin-top: 16px;
}

input[type='number'] {
  width: 200px;
}

@media (width <= 720px) {
  .card-body {
    padding: 12px;
  }

  .form-row {
    align-items: stretch;
    flex-direction: column;
    gap: 7px;
  }

  .form-row > label:first-child {
    width: auto;
    font-size: 12px;
    line-height: 1.45;
    white-space: normal;
  }

  .w-200,
  input[type='number'] {
    width: 100%;
  }

  .setting-note,
  .instructions {
    margin-left: 0;
  }
}
</style>
