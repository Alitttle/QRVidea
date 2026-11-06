<template>
  <div class="video-column-create-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <cuplayer-breadcrumb />
        </template>
      </page-section-header>

      <div class="page-content">
        <div v-loading="loading" class="form-container">
          <pwc-form-wrap
            ref="formRef"
            label-model="inline"
            :label-width="100"
            :form-data="form"
            :form-rules="rules"
          >
            <div class="section-title">
              {{ t('video_column_create.section_info') }}
            </div>
            <pwc-form-item
              form-field="columnName"
              :label="t('video_column_create.field_name')"
              required
            >
              <pwc-input
                v-model="form.columnName"
                :placeholder="t('video_column_create.placeholder_name')"
                :maxlength="64"
                show-word-limit
              />
            </pwc-form-item>

            <pwc-form-item :label="t('video_column_create.field_intro')">
              <pwc-input
                v-model="form.columnIntro"
                use-textarea
                :placeholder="t('video_column_create.placeholder_intro')"
                :maxlength="120"
                show-word-limit
                :rows="4"
                class="intro-textarea"
              />
            </pwc-form-item>

            <pwc-form-item
              form-field="coverUrl"
              :label="t('video_column_create.field_cover')"
              required
            >
              <div class="image-upload-wrapper">
                <image-selector
                  v-model="form.coverUrl"
                  style="width: 224px; height: 126px"
                />
                <span class="tip">
                  {{ t('video_column_create.cover_tip') }}
                </span>
              </div>
            </pwc-form-item>

            <pwc-form-item :label="t('video_column_create.field_desc')">
              <plv-editor
                v-model="form.columnDesc"
                :upload-image-action="handleEditorUploadImage"
                style="height: 400px; width: 546px"
                :placeholder="t('video_column_create.placeholder_desc')"
              />
            </pwc-form-item>

            <div class="section-title" style="margin-top: 30px">
              {{ t('video_column_create.section_shelf') }}
            </div>

            <div class="shelf-setting-section">
              <pwc-form-item
                :label="t('video_column_create.field_publish_channel')"
                :label-tooltip="t('video_column_create.publish_channel_tip')"
                required
              >
                <pwc-radio-group v-model="publishChannel">
                  <pwc-radio
                    radio-value="web"
                    :label="t('video_column_create.channel_web')"
                  />
                </pwc-radio-group>
              </pwc-form-item>

              <pwc-form-item
                :label="t('video_column_create.field_shelf_time')"
                :label-tooltip="t('video_column_create.shelf_time_tip')"
                required
              >
                <pwc-radio-group v-model="shelfOption">
                  <pwc-radio
                    radio-value="immediate"
                    :label="t('video_column_create.shelf_immediate')"
                  />
                  <pwc-radio
                    radio-value="later"
                    :label="t('video_column_create.shelf_later')"
                  />
                </pwc-radio-group>
              </pwc-form-item>

              <pwc-form-item
                :label="t('video_column_create.field_access')"
                :label-tooltip="t('video_column_create.access_tip')"
                required
                class="access-type-item"
              >
                <div class="access-type-wrapper">
                  <div class="radio-row">
                    <pwc-radio-group v-model="form.accessType">
                      <pwc-radio
                        radio-value="free"
                        :label="t('video_column_create.access_free')"
                      />
                      <pwc-radio
                        radio-value="password"
                        :label="t('video_column_create.access_password')"
                      />
                      <pwc-radio
                        radio-value="premission"
                        :label="t('video_column_create.access_designated')"
                      />
                    </pwc-radio-group>
                    <span v-if="form.accessType === 'password'" class="tip">
                      {{ t('video_column_create.access_password_hint') }}
                    </span>
                  </div>
                  <div
                    v-if="form.accessType === 'password'"
                    class="password-input"
                  >
                    <pwc-input
                      v-model="form.accessPassword"
                      :placeholder="
                        t('video_column_create.placeholder_access_password')
                      "
                      :maxlength="12"
                    />
                  </div>
                  <div
                    v-if="form.accessType === 'premission'"
                    class="tag-permission"
                  >
                    <div class="permission-row">
                      <cuplayer-button
                        type="operate"
                        class="tag-button"
                        @click="tagDialogVisible = true"
                      >
                        <pwc-icon-add class="add-icon" />
                        {{ t('video_column_create.btn_assign_tags') }}
                      </cuplayer-button>
                      <span class="tag-count-text">
                        {{
                          t('video_column_create.tags_selected', {
                            count: selectedTags.length
                          })
                        }}
                      </span>
                    </div>
                    <div class="permission-row">
                      <cuplayer-button
                        type="operate"
                        class="tag-button"
                        @click="viewerDialogVisible = true"
                      >
                        <pwc-icon-add class="add-icon" />
                        {{ t('video_column_create.btn_assign_viewers') }}
                      </cuplayer-button>
                      <span class="tag-count-text">
                        {{
                          t('video_column_create.viewers_selected', {
                            count: selectedViewers.length
                          })
                        }}
                      </span>
                    </div>
                  </div>
                </div>
              </pwc-form-item>
            </div>

            <pwc-form-item
              :label="t('video_column_create.field_form_collection')"
              :label-tooltip="t('video_column_create.form_collection_tip')"
            >
              <div class="form-collection-setting">
                <div v-if="!selectedTemplate" class="template-select-row">
                  <cuplayer-button
                    type="operate"
                    @click="templateDialogVisible = true"
                  >
                    {{ t('video_column_create.btn_select_template') }}
                  </cuplayer-button>
                </div>
                <div v-else class="template-selected-row">
                  <cuplayer-button
                    type="operate"
                    @click="templateDialogVisible = true"
                  >
                    {{ t('video_column_create.btn_reselect_template') }}
                  </cuplayer-button>
                  <span class="template-tag">
                    {{ selectedTemplate.name }}
                    <pwc-icon-delete
                      class="template-tag-close"
                      @click="handleRemoveTemplate"
                    />
                  </span>
                </div>
                <div v-if="selectedTemplate" class="form-collection-options">
                  <div class="option-row">
                    <pwc-checkbox
                      :checked="formNeedReview"
                      :label="t('video_column_create.form_review_enabled')"
                      @change="formNeedReview = $event"
                    />
                  </div>
                  <div class="option-row">
                    <span class="option-label">
                      {{ t('video_column_create.form_timing_label') }}
                    </span>
                    <pwc-radio-group v-model="formShowTiming">
                      <pwc-radio
                        radio-value="before"
                        :label="
                          t('video_column_create.timing_before_subscribe')
                        "
                      />
                      <pwc-radio
                        radio-value="after"
                        :label="t('video_column_create.timing_after_subscribe')"
                      />
                    </pwc-radio-group>
                  </div>
                </div>
              </div>
            </pwc-form-item>

            <pwc-form-item
              :label="t('video_column_create.field_appearance_style')"
              :label-tooltip="t('video_column_create.appearance_style_tip')"
              required
              class="appearance-style-item"
            >
              <div class="appearance-style-options">
                <button
                  v-for="option in appearanceStyleOptions"
                  :key="option.value"
                  type="button"
                  class="appearance-card"
                  :class="{
                    'is-selected': form.appearanceStyle === option.value
                  }"
                  :aria-pressed="form.appearanceStyle === option.value"
                  @click="form.appearanceStyle = option.value"
                >
                  <span
                    class="appearance-card-thumb"
                    :style="{ backgroundColor: option.thumbHeroColor }"
                  >
                    <i
                      v-for="line in 3"
                      :key="line"
                      class="appearance-card-line"
                      :style="{ backgroundColor: option.thumbLineColor }"
                    />
                  </span>
                  <span class="appearance-card-footer">
                    <span class="appearance-card-label">
                      {{ t(`video_column_create.${option.labelKey}`) }}
                    </span>
                    <span
                      v-if="
                        isAppearanceStyleInUse(
                          option.value,
                          savedAppearanceStyle
                        )
                      "
                      class="appearance-card-inuse"
                    >
                      {{ t('video_column_create.style_in_use') }}
                    </span>
                  </span>
                </button>
              </div>
            </pwc-form-item>

            <pwc-form-item
              :label="t('video_column_create.field_anti_record')"
              :label-tooltip="t('video_column_create.anti_record_tip')"
              required
            >
              <div class="anti-record-row">
                <span class="anti-record-note">
                  {{ t('video_column_create.anti_record_note') }}
                </span>
                <cuplayer-button
                  type="operate"
                  @click="antiRecordDialogVisible = true"
                >
                  {{ t('video_column_create.btn_anti_record_settings') }}
                </cuplayer-button>
                <pwc-radio-group v-model="antiRecordEnabled">
                  <pwc-radio
                    :radio-value="true"
                    :label="t('video_column_create.anti_record_on')"
                  />
                  <pwc-radio
                    :radio-value="false"
                    :label="t('video_column_create.anti_record_off')"
                  />
                </pwc-radio-group>
              </div>
            </pwc-form-item>
          </pwc-form-wrap>

          <div class="action-buttons">
            <cuplayer-button
              type="new"
              :loading="submitting"
              @click="handleSubmit"
            >
              {{ t('video_column_create.btn_save') }}
            </cuplayer-button>
          </div>
        </div>

        <user-tag-dialog
          v-model="tagDialogVisible"
          :viewer="null"
          :selected-tags="selectedTags"
          @selectSuccess="handleTagDialogSelect"
        />

        <user-viewer-dialog
          v-model="viewerDialogVisible"
          :selected-viewers="selectedViewers"
          @selectSuccess="handleViewerDialogSelect"
        />

        <template-select-dialog
          :model-value="templateDialogVisible"
          @update:modelValue="templateDialogVisible = $event"
          @confirm="handleTemplateSelect"
        />

        <column-anti-record-dialog
          v-model="antiRecordDialogVisible"
          :config="antiRecordForm"
          @save="handleAntiRecordSave"
        />
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useI18n } from '@/intl/i18n';
import {
  ImageUpload as PlvImageUpload,
  Editor as PlvEditor,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import ImageSelector from '@/components/image-selector/image-selector.vue';
// @ts-expect-error: Breadcrumb SFC has no explicit TS declaration
import CuplayerBreadcrumb from '@/components/breadcrumb.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import {
  createVideoColumnApi,
  updateVideoColumnApi,
  getVideoColumnDetailApi,
  type AccessPermissionSettingDto,
  type AccessTypeString
} from '@/apis/video-column';
import { useRouter, useRoute } from '@/hooks/use-router';
import UserTagDialog from '@/components/tag/user-tag-dialog.vue';
import UserViewerDialog, {
  type SelectedViewer
} from '@/components/viewer/user-viewer-dialog.vue';
import type { Tag } from '@/types/tag';
import {
  PwcCheckbox,
  PwcFormItem,
  PwcFormWrap,
  PwcIconAdd,
  PwcIconDelete,
  PwcInput,
  PwcRadio,
  PwcRadioGroup,
  type ValidatorRules
} from '@polyv/vue-components';
import { defaultAvatar } from '@/utils/const';
import TemplateSelectDialog from '@/pages/user-messages/components/template-select-dialog.vue';
import ColumnAntiRecordDialog from '@/pages/video-column/components/column-anti-record-dialog.vue';
import type { FormTemplate, FormSetting } from '@/types/column-form-template';
import {
  buildColumnAntiRecordPayload,
  cloneColumnAntiRecordForm,
  columnAntiRecordConfigToForm,
  columnAntiRecordSaveErrorKey,
  createColumnAntiRecordFormDefault,
  normalizeColumnAntiRecordConfig,
  type ColumnAntiRecordConfig,
  type ColumnAntiRecordForm
} from '@/tools/column-anti-record';
import {
  APPEARANCE_STYLE_OPTIONS,
  isAppearanceStyleInUse,
  resolveCreateInitialStyle,
  resolveEditInitialStyle,
  type AppearanceStyle
} from '@/tools/column-appearance-style';

const router = useRouter();
const route = useRoute();
const { t } = useI18n();
const formRef = ref<InstanceType<typeof PwcFormWrap>>();
const submitting = ref(false);
const loading = ref(false);

// 判断是否为编辑模式
const isEditMode = computed(() => !!route.params.id);
const columnId = computed(() => route.params.id as string);

const form = reactive<{
  columnName: string;
  columnIntro: string;
  coverUrl: string;
  columnDesc: string;
  accessType: AccessTypeString;
  accessPassword: string;
  appearanceStyle: AppearanceStyle;
}>({
  columnName: '',
  columnIntro: '',
  coverUrl: '',
  columnDesc: '',
  accessType: 'free',
  accessPassword: '',
  // 新建默认 white（决策 D4）；编辑态由 loadColumnDetail 回显库值
  appearanceStyle: resolveCreateInitialStyle()
});

// 外观风格选项与「使用中」角标判定（纯函数见 @/tools/column-appearance-style）
const appearanceStyleOptions = APPEARANCE_STYLE_OPTIONS;
/** 当前已保存值：新建态为 null（无角标）；编辑态为库值（角标留在已保存值上） */
const savedAppearanceStyle = ref<string | null>(null);

const selectedTags = ref<Tag[]>([]);
const tagDialogVisible = ref(false);

const selectedViewers = ref<SelectedViewer[]>([]);
const viewerDialogVisible = ref(false);

const publishChannel = ref<'web'>('web');
const shelfOption = ref('immediate');

const templateDialogVisible = ref(false);
const selectedTemplate = ref<FormTemplate | null>(null);
const formNeedReview = ref(false);
const formShowTiming = ref('after');

// 专栏级防录屏配置（PQYO-22908 需求3）：默认关闭（D5），编辑按库值回显
const antiRecordForm = reactive<ColumnAntiRecordForm>(
  createColumnAntiRecordFormDefault()
);
const antiRecordDialogVisible = ref(false);
/** 行 radio 与弹窗内总开关双向同步（§3.1） */
const antiRecordEnabled = computed({
  get: () => antiRecordForm.enabled === 'Y',
  set: (value: boolean) => {
    antiRecordForm.enabled = value ? 'Y' : 'N';
  }
});

function handleAntiRecordSave(config: ColumnAntiRecordForm) {
  Object.assign(antiRecordForm, cloneColumnAntiRecordForm(config));
}

// 加载专栏详情
const loadColumnDetail = async () => {
  if (!isEditMode.value) return;

  try {
    loading.value = true;
    const detail = await getVideoColumnDetailApi(columnId.value);

    // 填充表单数据
    form.columnName = detail.columnName || '';
    form.columnIntro = detail.columnIntro || '';
    form.coverUrl = detail.coverUrl || '';
    form.columnDesc = detail.columnDesc || '';
    form.accessType = detail.accessType || 'free';
    form.accessPassword = detail.accessPassword || '';

    // 标签权限
    if (detail.accessType === 'premission' && detail.accessPermissions) {
      selectedTags.value =
        detail.accessPermissions
          .filter((item) => item.type === 'tag')
          .map((item) => ({
            id: item.value,
            name: item.vtag ? item.vtag.name : item.value
          })) || [];

      // 用户权限
      selectedViewers.value =
        detail.accessPermissions
          .filter((item) => item.type === 'viewer_id')
          .map((item) => {
            const { nickname, realName, phone, avatar } = item.viewerInfo || {};
            return {
              id: item.value,
              nickname: realName || nickname || phone || item.value, // 优先用户姓名，其次昵称/手机号
              realName,
              phone,
              avatar: avatar || defaultAvatar
            };
          }) || [];
    } else {
      selectedTags.value = [];
      selectedViewers.value = [];
    }

    // 设置上架状态
    if (detail.shelfStatus === 1) {
      shelfOption.value = 'immediate';
    } else {
      shelfOption.value = 'later';
    }

    publishChannel.value = 'web';

    // 外观风格回显（D4）：库值合法即用库值，异常兜底 whiteSlide；角标挂已保存值
    savedAppearanceStyle.value = detail.appearanceStyle ?? null;
    form.appearanceStyle = resolveEditInitialStyle(detail);

    // 专栏级防录屏回显（§3.1）：库值归一，NULL/异常 → 默认关闭（D5）
    Object.assign(
      antiRecordForm,
      columnAntiRecordConfigToForm(
        normalizeColumnAntiRecordConfig(detail.antiRecord)
      )
    );

    // 信息采集设置
    if (detail.formTemplate?.id) {
      selectedTemplate.value = {
        id: detail.formTemplate.id,
        name: detail.formTemplate.name ?? '',
        fields: [],
        created_at: '',
        updated_at: ''
      };
      formNeedReview.value = detail.formNeedReview === 1;
      formShowTiming.value =
        detail.formShowBeforeSubscribe === 1 ? 'before' : 'after';
    }
  } catch (error) {
    Toast.error(t('video_column_create.toast_load_fail'));
  } finally {
    loading.value = false;
  }
};

const rules = computed<ValidatorRules>(() => ({
  columnName: [
    {
      required: true,
      message: t('video_column_create.rule_name_required'),
      trigger: 'blur'
    },
    {
      min: 1,
      max: 64,
      message: t('video_column_create.rule_name_length'),
      trigger: 'blur'
    }
  ],
  coverUrl: [
    {
      required: true,
      message: t('video_column_create.rule_cover_required'),
      trigger: 'change'
    }
  ]
}));

function handleTagDialogSelect(payload: {
  toAdd: string[];
  toRemove: string[];
  selectedTags?: Tag[];
}) {
  if (payload.selectedTags && Array.isArray(payload.selectedTags)) {
    selectedTags.value = payload.selectedTags;
  }
}

function handleViewerDialogSelect(payload: {
  toAdd: string[];
  toRemove: string[];
  selectedViewers?: SelectedViewer[];
}) {
  if (payload.selectedViewers && Array.isArray(payload.selectedViewers)) {
    selectedViewers.value = payload.selectedViewers;
  }
}

function handleTemplateSelect(template: FormTemplate) {
  selectedTemplate.value = template;
}

function handleRemoveTemplate() {
  selectedTemplate.value = null;
  formNeedReview.value = false;
  formShowTiming.value = 'after';
}

async function handleEditorUploadImage(
  files: File[],
  cb: (url: string) => void
) {
  try {
    // Use PlvImageUpload.imgUpload directly if available on the instance or class
    // Since we don't have a vid, we pass empty data.
    // If this fails, we might need a different approach.
    let url = await PlvImageUpload.imgUpload({
      data: { vid: '' },
      autoFileSource: files[0]
    });
    try {
      const imageUrl = new URL(url);
      imageUrl.search = '';
      url = imageUrl.toString();
    } catch (error) {}
    cb(
      url.replace(
        'http://vod-img.oss-cn-shenzhen-internal.aliyuncs.com',
        'https://img.videocc.net'
      )
    );
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Upload failed', error);
    Toast.error(t('video_column_create.toast_upload_fail'));
  }
}

async function handleSubmit() {
  if (!formRef.value) return;

  try {
    await formRef.value.validateCurrentForm({
      showErrorMessage: true,
      scrollIntoViewOnFailed: true
    });
  } catch {
    return;
  }

  if (form.accessType === 'password') {
    if (!form.accessPassword) {
      Toast.error(t('video_column_create.toast_password_required'));
      return;
    }
    if (form.accessPassword.length < 3 || form.accessPassword.length > 12) {
      Toast.error(t('video_column_create.toast_password_length'));
      return;
    }
    // check regex for password if needed (alphanumeric)
    const reg = /^[a-zA-Z0-9]+$/;
    if (!reg.test(form.accessPassword)) {
      Toast.error(t('video_column_create.toast_password_alnum'));
      return;
    }
  } else if (form.accessType === 'premission') {
    if (!selectedTags.value.length && !selectedViewers.value.length) {
      Toast.error(t('video_column_create.toast_permission_required'));
      return;
    }
  }

  // 防录屏 fixed 内容必填（对齐点播弹窗校验文案，§3.1）
  const antiRecordErrorKey = columnAntiRecordSaveErrorKey(antiRecordForm);
  if (antiRecordErrorKey) {
    Toast.error(t(antiRecordErrorKey));
    return;
  }

  submitting.value = true;
  try {
    const accessPermissions: AccessPermissionSettingDto[] | undefined =
      form.accessType === 'premission'
        ? [
            ...selectedTags.value.map((tag) => ({
              type: 'tag' as const,
              value: tag.id
            })),
            ...selectedViewers.value.map((viewer) => ({
              type: 'viewer_id' as const,
              value: viewer.id
            }))
          ]
        : undefined;

    const formSettingPayload: FormSetting | undefined = selectedTemplate.value
      ? {
          formTemplateId: selectedTemplate.value.id,
          formNeedReview: formNeedReview.value,
          formShowBeforeSubscribe: formShowTiming.value === 'before'
        }
      : undefined;

    const params: {
      columnName: string;
      columnIntro: string;
      coverUrl: string;
      columnDesc: string;
      accessType: AccessTypeString;
      accessPassword: string;
      publishChannel: string;
      shelfStatus: number;
      shelfAt: string | undefined;
      appearanceStyle: AppearanceStyle;
      antiRecord: ColumnAntiRecordConfig;
      accessPermissions?: AccessPermissionSettingDto[];
      formSetting?: FormSetting;
    } = {
      ...form,
      publishChannel: publishChannel.value,
      shelfStatus: shelfOption.value === 'immediate' ? 1 : 0,
      shelfAt:
        shelfOption.value === 'immediate'
          ? new Date().toISOString()
          : undefined,
      // 专栏级防录屏配置随专栏保存一起提交（§3.2）
      antiRecord: buildColumnAntiRecordPayload(antiRecordForm),
      accessPermissions,
      formSetting: formSettingPayload
    };

    if (isEditMode.value) {
      // 编辑模式：调用更新接口
      await updateVideoColumnApi(columnId.value, params);
      Toast.success(t('video_column_create.toast_update_ok'));
      router.push(`/secure/video-column/edit/${columnId.value}`);
    } else {
      // 创建模式：调用创建接口
      const res = await createVideoColumnApi(params);
      // eslint-disable-next-line no-console
      console.log('createVideoColumnApi res:', res);
      Toast.success(t('video_column_create.toast_create_ok'));
      const newColumnId = res.videoColumn.columnId;
      if (newColumnId) {
        localStorage.setItem('video_column_created', 'true');
        router.push(`/secure/video-column/edit/${newColumnId}`);
      } else {
        router.push('/secure/video-column');
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    const errorMessage = isEditMode.value
      ? t('video_column_create.toast_update_fail')
      : t('video_column_create.toast_create_fail');
    Toast.error(error.message || errorMessage);
  } finally {
    submitting.value = false;
  }
}

// 页面加载时，如果是编辑模式则加载数据
onMounted(() => {
  if (isEditMode.value) {
    loadColumnDetail();
  }
});
</script>

<style lang="scss" scoped>
/* 与专栏列表 index、详情 edit 一致：外层灰底 + 白面板内标题与可滚动表单区 */
.video-column-create-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background-color: #F8FAFC;
}

.video-column-create-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.page-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.form-container {
  width: 100%;
  max-width: 645px;
}

.section-title {
  font-size: 16px;
  font-weight: 500;
  color: #172554;
  margin-bottom: 20px;
  padding-left: 10px;
  border-left: 4px solid #0F766E;
  line-height: 1;
}

.password-input {
  margin-top: 10px;
  display: flex;
  align-items: center;

  :deep(.pwc-form-base),
  :deep(.pwc-input) {
    width: 546px;
  }
}

:deep(.pwc-form-base),
:deep(.pwc-input) {
  width: 546px;
}

.intro-textarea {
  width: 546px;
}

.radio-row {
  display: flex;
  align-items: center;

  .tip {
    color: #64748B;
    font-size: 12px;
    margin-left: 10px;
  }
}

.image-upload-wrapper {
  display: flex;
  flex-direction: column;

  .tip {
    margin-top: 8px;
    color: #64748B;
    font-size: 12px;
    line-height: 1.5;
  }
}

.access-type-item {
  align-items: flex-start !important;

  :deep(.pwc-form-item__label),
  :deep(.pwc-form-item__content) {
    vertical-align: top;
    padding-top: 0;
    align-items: flex-start;
  }

  :deep(.pwc-form-item__content) {
    display: flex;
    align-items: flex-start;
  }
}

.shelf-setting-section {
  /* 三项包在子容器里，吃不到 pwc-form-wrap 的 gap；radio 行较矮，行距略大于表单默认 gap */
  :deep(.pwc-form-item) {
    align-items: center;
    margin-bottom: 32px;
  }

  :deep(.access-type-item) {
    align-items: flex-start !important;
  }

  :deep(.pwc-form-item__content) {
    display: flex;
    align-items: center;
  }

  .access-type-item :deep(.pwc-form-item__content) {
    display: flex;
    align-items: flex-start;
  }

  :deep(.pwc-radio-group) {
    display: flex;
    align-items: center;
    line-height: 1;
    margin: 0;
  }

  :deep(.pwc-radio) {
    display: inline-flex;
    align-items: center;
    line-height: 1;
    margin-right: 20px;
    margin-bottom: 0;

    &:last-child {
      margin-right: 0;
    }
  }

  .access-type-wrapper {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
  }
}

/* 专栏级防录屏行（PQYO-22908 需求3，设计图 01-tu3）：外观风格之后、保存之前 */
/* 注记 DOM 居前（契约测试窗口），视觉顺序靠 order 排在行尾（与设计图一致） */
.anti-record-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;

  .anti-record-note {
    order: 3;
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12px;
    color: #64748B;
  }

  > :deep(button) {
    order: 1;
    flex-shrink: 0;
  }

  :deep(.pwc-radio-group) {
    order: 2;
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin: 0;
  }
}

/* 外观风格选择器（PQYO-22908 需求1，设计图 03-tu2-admin-ref-A） */
.appearance-style-item {
  align-items: flex-start !important;

  :deep(.pwc-form-item__label),
  :deep(.pwc-form-item__content) {
    align-items: flex-start;
  }
}

.appearance-style-options {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.appearance-card {
  width: 108px;
  padding: 0;
  border: 2px solid #F1F5F9;
  border-radius: 6px;
  background: #FFFFFF;
  cursor: pointer;
  overflow: hidden;
  text-align: left;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: #E2E8F0;
  }

  &:focus-visible {
    outline: 2px solid #0F766E;
    outline-offset: 2px;
  }

  /* 选中态 = 蓝色描边（后台主色，与主题无关） */
  &.is-selected {
    border-color: #0F766E;
  }
}

.appearance-card-thumb {
  display: flex;
  flex-direction: column;
  gap: 6px;
  height: 64px;
  padding: 10px;
}

.appearance-card-line {
  height: 6px;
  border-radius: 3px;

  &:nth-child(1) {
    width: 72%;
  }

  &:nth-child(2) {
    width: 56%;
  }

  &:nth-child(3) {
    width: 40%;
  }
}

.appearance-card-footer {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-top: 1px solid #F1F5F9;
}

.appearance-card-label {
  font-size: 12px;
  color: #172554;
  line-height: 1.4;
}

/* 「使用中」角标 = 当前已保存值所在卡片右下角蓝色小标签 */
.appearance-card-inuse {
  margin-left: auto;
  flex-shrink: 0;
  padding: 1px 4px;
  border-radius: 2px;
  background: #0F766E;
  color: #FFFFFF;
  font-size: 10px;
  line-height: 1.4;
}

.tag-permission {
  margin-top: 10px;
  margin-bottom: 4px;
  background-color: #F8FAFC;
  border-radius: 4px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  .permission-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .tag-button {
    display: inline-flex;
    align-items: center;
    gap: 4px;

    .add-icon {
      font-size: 14px;
      color: inherit;
    }
  }

  .tag-count-text {
    color: #475569;
    font-size: 14px;
  }
}

.form-collection-setting {
  .template-select-row,
  .template-selected-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .template-tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: #F8FAFC;
    padding: 4px 10px;
    border-radius: 4px;
    font-size: 14px;
    color: #172554;

    .template-tag-close {
      cursor: pointer;
      color: #64748B;
      font-size: 16px;
      line-height: 1;

      &:hover {
        color: #DC2626;
      }
    }
  }

  .form-collection-options {
    margin-top: 12px;

    .option-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 24px;

      .option-label {
        font-size: 14px;
        color: #172554;
        white-space: nowrap;
      }
    }
  }
}

.action-buttons {
  margin-top: 120px;
  display: flex;
  justify-content: left;

  button {
    min-width: 100px;
  }
}
</style>
