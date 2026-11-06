<template>
  <div class="pwc-image-upload" :class="{ 'is-small-style': isSmallStyle }">
    <div class="pwc-image-upload__list">
      <div
        v-for="(url, i) in listValue"
        :key="i"
        class="pwc-image-upload__item"
      >
        <img :src="addWebpProcessForMobile(url)" alt="" class="pwc-image-upload__img" >
        <button
          type="button"
          class="pwc-image-upload__delete"
          :aria-label="t('deleteAria')"
          @click="remove(i)"
        >
          ×
        </button>
      </div>
      <div
        class="pwc-image-upload__add"
        :class="{ 'is-uploading': uploading }"
        :style="addStyle"
        @click="!uploading && triggerInput()"
      >
        <template v-if="uploading">
          <span class="pwc-image-upload__spinner" aria-hidden="true" />
          <span v-if="!isSmallStyle" class="pwc-image-upload__add__text">{{ t('uploadingLabel') }}</span>
        </template>
        <template v-else>
          <span class="pwc-image-upload__add__icon">+</span>
          <span v-if="!isSmallStyle" class="pwc-image-upload__add__text">{{ t('tapUpload') }}</span>
        </template>
      </div>
    </div>
    <input
      ref="inputRef"
      type="file"
      accept="image/jpeg,image/jpg,image/png"
      class="pwc-image-upload__input"
      @change="onFileChange"
    >
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { getMaterialCredential } from '~/apis'
import { uploadFileToCos, toUploadError } from '~/utils/cosImageUpload'
import {
  isRustfsUploadCredential,
  uploadFileToRustfs,
} from '~/utils/rustfsImageUpload'

const { t } = useAppI18n()

const props = withDefaults(
  defineProps<{
    modelValue?: string[] | string
    /** 专栏 id，使用默认上传时必传 */
    rid?: string
    customUpload?: (file: File) => Promise<string>
    width?: number
    height?: number
  }>(),
  { modelValue: () => [], rid: undefined, customUpload: undefined, width: 80, height: 80 }
)

const isSmallStyle = computed(() => props.width <= 80 && props.height <= 80)
const addStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
}))

const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>()

const inputRef = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

function triggerInput() {
  inputRef.value?.click()
}

const listValue = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue : props.modelValue ? [props.modelValue] : []
)

function remove(index: number) {
  const list = [...listValue.value]
  list.splice(index, 1)
  emit('update:modelValue', list)
}

/**
 * 默认上传：按凭证 provider 分流。
 * - 私有化 RustFS：浏览器 S3 path-style PUT（不加载腾讯云 SDK）
 * - 云端 / 墨西哥：腾讯云 COS 直传
 */
async function defaultMaterialUpload(file: File): Promise<string> {
  if (!props.rid) {
    throw new Error(t('imageUploadNeedRid'))
  }
  const credential = await getMaterialCredential(props.rid)
  if (isRustfsUploadCredential(credential)) {
    return uploadFileToRustfs(file, credential)
  }
  const { default: COS } = await import('cos-js-sdk-v5')
  return uploadFileToCos(file, credential, (opts) => {
    const client = new COS(opts)
    return {
      putObject(params, cb) {
        client.putObject(
          {
            Bucket: params.Bucket,
            Region: params.Region,
            Key: params.Key,
            Body: params.Body,
          },
          (err) => cb(err ? toUploadError(err) : null),
        )
      },
    }
  })
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const upload = props.customUpload ?? defaultMaterialUpload
  uploading.value = true
  try {
    const url = await upload(file)
    if (url) {
      const list = [...listValue.value, url]
      emit('update:modelValue', list)
    }
  } catch (err) {
    console.error('Image upload failed:', err)
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.pwc-image-upload__list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.pwc-image-upload__item {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e8e8e8;
}
.pwc-image-upload__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.pwc-image-upload__delete {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pwc-image-upload__add {
  width: 80px;
  height: 80px;
  border: 1px dashed #d9d9d9;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  color: #999;
  font-size: 12px;
  background: #fafafa;
}
.pwc-image-upload__add:hover {
  border-color: #1890ff;
  color: #1890ff;
}
.pwc-image-upload__add.is-uploading {
  cursor: not-allowed;
  pointer-events: none;
}
.pwc-image-upload__add.is-uploading:hover {
  border-color: #d9d9d9;
  color: #999;
}
.pwc-image-upload__spinner {
  width: 20px;
  height: 20px;
  border: 2px solid #e8e8e8;
  border-top-color: #1890ff;
  border-radius: 50%;
  animation: pwc-image-upload-spin 0.7s linear infinite;
}
@keyframes pwc-image-upload-spin {
  to {
    transform: rotate(360deg);
  }
}
.pwc-image-upload__add__icon {
  font-size: 20px;
  display: flex;
}
.pwc-image-upload__add__text {
  font-size: 12px;
}
.pwc-image-upload.is-small-style .pwc-image-upload__add__text {
  display: none;
}
.pwc-image-upload__input {
  position: absolute;
  width: 0;
  height: 0;
  opacity: 0;
  pointer-events: none;
}
</style>
