<template>
  <plv-dialog
    v-model="visible"
    :title="t('video_more_modal.watch_title')"
    width="800px"
    @close="handleClose"
  >
    <div class="watch-permission-dialog">
      <div class="watch-permission-select">
        <span>{{ t('video_more_modal.watch_heading') }}</span>
        <div class="radio-item" @click="permissionType = 'none'">
          <plv-radio
            :label="t('video_more_modal.watch_radio_none')"
            :checked="permissionType === 'none'"
          />
        </div>
        <div class="radio-item" @click="permissionType = 'password'">
          <plv-radio
            :label="t('video_more_modal.watch_radio_password')"
            :checked="permissionType === 'password'"
          />
        </div>
      </div>
      <div class="watch-permission-content">
        <div v-if="permissionType === 'password'" class="setting-password">
          <label>{{ t('video_more_modal.watch_label_password') }}</label>
          <plv-input
            v-model="form.password"
            :placeholder="t('video_more_modal.watch_password_placeholder')"
          ></plv-input>
        </div>
        <div class="setting-note">
          {{ t('video_more_modal.watch_note_line1') }}
          <br />
          {{ t('video_more_modal.watch_note_line2') }}
          <br />
          {{ t('video_more_modal.watch_note_line3') }}
        </div>
      </div>
      <cuplayer-button width="120px" @click="onSave">
        {{ t('video_more_modal.btn_save') }}
      </cuplayer-button>
    </div>
  </plv-dialog>
</template>

<script lang="ts" setup>
import {
  Radio as PlvRadio,
  Input as PlvInput,
  Dialog as PlvDialog,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { computed, ref, watch } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { GetVideoListItem } from '@/types/secure-video';
import { saveVideoBasicSettingsApi } from '@/apis/secure-video';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = defineProps<{
  value: boolean;
  video: GetVideoListItem;
}>();
const emit = defineEmits(['input', 'save']);

const visible = computed({
  get: () => props.value,
  set: (value) => {
    emit('input', value);
  }
});

// 关闭弹窗
const handleClose = () => {
  visible.value = false;
};

const permissionType = ref<'none' | 'password'>('none');
const form = ref({
  password: ''
});

watch(
  () => props.video,
  (newVideo: GetVideoListItem) => {
    permissionType.value = newVideo.ext.password ? 'password' : 'none';
    form.value.password = newVideo.ext.password || '';
  }
);

const onSave = async () => {
  if (permissionType.value === 'password' && !form.value.password) {
    Toast.error(t('video_more_modal.watch_toast_need_password'));
    return;
  }
  await saveVideoBasicSettingsApi({
    videoPoolId: props.video.video_pool_id,
    ext: {
      password: permissionType.value === 'password' ? form.value.password : ''
    }
  });
  emit('save');
  Toast.success(t('video_more_modal.watch_toast_save_ok'));
  handleClose();
};
</script>

<style scoped lang="scss">
.watch-permission-dialog {
  display: flex;
  flex-direction: column;
  gap: 30px;
}
.watch-permission-select {
  display: flex;
  align-items: center;
  gap: 20px;
}

.setting-note {
  color: #64748B;
  margin-top: 10px;
}

.setting-password {
  display: flex;
  align-items: center;
  gap: 10px;

  :deep(.plv-input) {
    width: 250px;
  }
}
</style>
