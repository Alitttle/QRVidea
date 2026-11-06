<template>
  <unify-dialog
    :value="value"
    :video="video"
    :title="t('video_more_modal.change_cover_title')"
    @change="onVisibleChange"
  >
    <div v-if="video" class="change-cover">
      <div class="image-preview">
        <img
          v-for="image in video.ext.images"
          :key="image"
          :src="getVideoCover(image)"
          alt=""
          @click="changeCover(image)"
        />
      </div>
      <image-selector
        v-model="cover"
        style="width: auto; height: auto; display: inline-block"
      >
        <template #placeholder>
          <cuplayer-button type="new" class="upload-btn">
            {{ t('video_more_modal.change_cover_pick_image') }}
          </cuplayer-button>
        </template>
      </image-selector>
    </div>
  </unify-dialog>
</template>

<script lang="ts" setup>
import { editPoolFImageApi } from '@/apis/secure-video';
import UnifyDialog from '@/pages/secure-video/unify-dialog/index.vue';
import { getVideoCover } from '@/tools/common';
import { GetVideoListItem } from '@/types/secure-video';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { ref, watch } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import ImageSelector from '@/components/image-selector/image-selector.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

interface Props {
  value: boolean;
  video: GetVideoListItem;
}
const props = defineProps<Props>();
const emit = defineEmits(['input', 'change']);

function onVisibleChange(val: boolean) {
  emit('input', val);
}

const cover = ref('');
watch(cover, async (newVal: string, oldVal: string) => {
  if (newVal !== oldVal) {
    const url = newVal
      .replace(
        'http://vod-img.oss-cn-shenzhen-internal.aliyuncs.com',
        'http://img.videocc.net'
      )
      .replace('https://', 'http://');
    await editPoolFImageApi({
      vid: props.video.video_pool_id,
      firstImage: url
    });
    emit('change');
    emit('input', false);
  }
});

async function changeCover(image: string) {
  const firstImage = `http://img.videocc.net/uimage/${image.slice(0, 1)}/${image}!l1280Q85`;
  console.log('firstImage', firstImage);
  await editPoolFImageApi({
    vid: props.video.video_pool_id,
    firstImage: firstImage
  });
  Toast.success(t('video_more_modal.change_cover_toast_ok'));
  emit('change');
  emit('input', false);
}
</script>

<style lang="scss" scoped>
.change-cover {
  .image-preview {
    // 网格布局，每行3个
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
    box-sizing: border-box;

    img {
      cursor: pointer;
      width: calc(100% - 2px);
      height: calc(100% - 2px);
      min-height: 120px;
      object-fit: cover;
      border: 1px solid transparent;

      &:hover {
        border: 1px solid #0F766E;
      }
    }
  }

  .upload-btn {
    margin-top: 20px;
  }
}
</style>
