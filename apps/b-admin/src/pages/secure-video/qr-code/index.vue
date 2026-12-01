<template>
  <div class="qr-code-page">
    <div class="config-panel">
      <!-- 样式选择 -->
      <h3 class="section-title">{{ t('qr_code_dialog.style_title') }}</h3>
      <div class="config-section">
        <div class="style-grid">
          <div
            v-for="(style, index) in QRStryle"
            :key="index"
            class="style-item"
            :class="{ active: selectedPresetStyle === index }"
            @click="selectPresetStyle(index)"
          >
            <div :data-ref="style.itemRef"></div>
            <div v-if="selectedPresetStyle === index" class="check-icon">✓</div>
          </div>
        </div>
      </div>
      <!-- 颜色选择 -->
      <h3 class="section-title">{{ t('qr_code_dialog.color_title') }}</h3>
      <div class="config-section">
        <div class="color-content">
          <div class="color-item">
            <label>{{ t('qr_code_dialog.foreground_color') }}</label>
            <plv-color-picker v-model="userConfig.color" class="color-picker" />
          </div>
          <div class="color-item">
            <label>{{ t('qr_code_dialog.background_color') }}</label>
            <plv-color-picker
              v-model="userConfig.backgroundColor"
              class="color-picker"
            />
          </div>
        </div>
      </div>
      <!-- 设置图标 -->
      <h3 class="section-title">{{ t('qr_code_dialog.icon_title') }}</h3>
      <div class="config-section">
        <div class="icon-options">
          <div class="icon-grid">
            <div
              v-for="(icon, index) in iconOptions"
              :key="index"
              class="icon-item"
              :class="{ active: selectedIcon === index }"
              @click="
                () => {
                  selectedIcon = index;
                  imageUrl = '';
                }
              "
            >
              <img
                :src="icon.icon"
                :class="index === 0 ? 'icon-item__no-logo' : 'icon-item__image'"
                :alt="icon.name"
              />
            </div>

            <div class="icon-item" :class="{ active: !!imageUrl }">
              <image-selector
                v-model="imageUrl"
                style="width: 36px; height: 36px"
              />
            </div>
          </div>
        </div>
      </div>
      <!-- 添加文字 -->
      <h3 class="section-title">{{ t('qr_code_dialog.text_title') }}</h3>
      <div class="config-section">
        <div class="text-input-content">
          <label>{{ t('qr_code_dialog.text_title') }}</label>
          <plv-input
            v-model="qrText"
            :placeholder="t('qr_code_dialog.text_placeholder')"
          />
        </div>
      </div>
    </div>
    <div class="preview-panel">
      <div class="qr-preview">
        <div ref="qrCodeContainerRef" class="qr-code-container">
          <div ref="qrCodeRef" class="qr-code-img"></div>
          <div class="qr-description">{{ qrText }}</div>
        </div>
        <div class="qr-link-card">
          <div class="qr-link-card__head">
            <span class="qr-link-card__title">
              {{ t('qr_code_dialog.link_title') }}
            </span>
            <cuplayer-button
              type="operate"
              size="small"
              class="copy-link-btn"
              @click="copyQRCodeLink"
            >
              {{ t('qr_code_dialog.copy_link') }}
            </cuplayer-button>
          </div>
          <a
            class="qr-link-card__url"
            :href="props.url"
            :title="props.url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ props.url }}
          </a>
        </div>
        <cuplayer-button
          type="operate"
          class="save-btn"
          @click="saveQRCode(false)"
        >
          {{ t('qr_code_dialog.save') }}
        </cuplayer-button>
        <cuplayer-button
          type="operate"
          class="save-btn"
          @click="saveQRCode(true)"
        >
          {{ t('qr_code_dialog.save_large') }}
        </cuplayer-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, nextTick, computed } from 'vue';
import QRCodeStyling from 'qr-code-styling';
import {
  Input as PlvInput,
  ColorPicker as PlvColorPicker,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { defaultQRStyles } from './constant';
import NoLogoImage from './images/logo/no-logo.png';
import WeChatLogo from './images/logo/we-chat.png';
import LinkLogo from './images/logo/link.png';
import LockLogo from './images/logo/lock.png';
import AnswerLogo from './images/logo/answer.png';
import RocketLogo from './images/logo/rocket.png';
import { BRAND_LOGO_URL } from '@/constants/brand';
import GbosLogo from './images/logo/gbos.png';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import ImageSelector from '@/components/image-selector/image-selector.vue';
import { useI18n } from '@/intl/i18n';
import { copyTextToClipboard } from '@/tools/common';
import { request } from '@/request';
import { qrResource } from '@/utils/qr-resource';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';

const props = withDefaults(
  defineProps<{
    data?: Record<string, string>;
    url: string;
  }>(),
  {
    data: () => ({}) // 返回空对象
  }
);

const uploadData = computed(() => {
  return props.data;
});

const selectedPresetStyle = ref(0); // 预设样式选中
const selectedIcon = ref(0);
const qrText = ref('');
const qrCodeRef = ref<HTMLDivElement | null>(null);
const qrCodeContainerRef = ref<HTMLDivElement | null>(null);
const imageUrl = ref('');
let qrCode: QRCodeStyling | null = null;
const { t } = useI18n();
const reservations = new Map<string, Promise<unknown>>();
async function reserveQRCode() {
  const resource = qrResource(props.url);
  if (!resource) return;
  const key = `${resource.pageType}:${resource.resourceId}`;
  if (!reservations.has(key)) {
    reservations.set(key, request.post('/watch-resolver/register-qr', resource).catch(error => {
      reservations.delete(key);
      throw error;
    }));
  }
  await reservations.get(key);
}

const iconOptions = [
  { name: 'no-logo', icon: NoLogoImage, image: '' },
  { name: 'we-chat', icon: WeChatLogo, image: WeChatLogo },
  { name: 'link', icon: LinkLogo, image: LinkLogo },
  { name: 'lock', icon: LockLogo, image: LockLogo },
  { name: 'answer', icon: AnswerLogo, image: AnswerLogo },
  { name: 'rocket', icon: RocketLogo, image: RocketLogo },
  { name: 'qrveo', icon: BRAND_LOGO_URL + '#mark', image: BRAND_LOGO_URL + '#mark' },
  { name: 'gbos', icon: GbosLogo, image: GbosLogo }
];

const QRStryle = ref(
  defaultQRStyles.map((item, index) => {
    return {
      itemRef: `defaultRef${index}`,
      ...item
    };
  })
);

// 当前二维码样式
const currentStyle = ref(defaultQRStyles[0].getOptions());
// 用户配置
const userConfig = ref({
  color: '#172554',
  backgroundColor: '#ffffff'
});

// 切换预设样式
function selectPresetStyle(idx: number) {
  selectedPresetStyle.value = idx;
  // 用预设样式覆盖当前样式
  const preset = defaultQRStyles[idx].getOptions();
  currentStyle.value = preset;
}

function getImage() {
  if (imageUrl.value) {
    return `${imageUrl.value}?x-oss-process=image/resize,w_120`;
  }
  return iconOptions[selectedIcon.value].image;
}

const getQRCode = (size = 200) => {
  const userQRCode = {
    ...currentStyle.value,
    width: size,
    height: size,
    margin: 0,
    data: props.url,
    image: getImage(),
    imageOptions: {
      imageSize: 0.4,
      crossOrigin: 'anonymous'
    },
    dotsOptions: {
      ...currentStyle.value.dotsOptions,
      color: userConfig.value.color,
      gradient: undefined
    },
    backgroundOptions: {
      ...currentStyle.value.backgroundOptions,
      color: userConfig.value.backgroundColor,
      gradient: undefined
    },
    cornersSquareOptions: {
      ...currentStyle.value.cornersSquareOptions,
      color: userConfig.value.color,
      gradient: undefined
    },
    cornersDotOptions: {
      ...currentStyle.value.cornersDotOptions,
      color: userConfig.value.color,
      gradient: undefined
    }
  };
  return userQRCode;
};

const updateQRCode = async (size = 200) => {
  if (!qrCodeRef.value) {
    return;
  }
  try { await reserveQRCode(); } catch (error) {
    qrCodeRef.value.replaceChildren();
    qrCode = null;
    Toast.error(formatRequestErrorMessage(error));
    return;
  }
  const userQRCode = getQRCode(size);
  if (!qrCode) {
    qrCode = new QRCodeStyling(userQRCode);
    qrCode.append(qrCodeRef.value);
  } else {
    qrCode.update(userQRCode);
  }
};

watch(imageUrl, () => {
  if (imageUrl.value) {
    selectedIcon.value = -1;
    return;
  }
  selectedIcon.value = 0;
});

watch(
  [() => props.url, selectedPresetStyle, selectedIcon, userConfig, imageUrl],
  () =>
    nextTick(() => {
      updateQRCode();
    }),
  {
    immediate: true,
    deep: true
  }
);

/**
 * 将文本按最大宽度分割为多行
 * @param ctx - Canvas 2D 上下文
 * @param text - 要分割的文本
 * @param maxWidth - 每行的最大宽度
 * @param fontSize - 字体大小
 * @returns 分割后的文本行数组
 */
const splitTextIntoLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontSize: number
): string[] => {
  ctx.font = `${fontSize}px Arial`;
  const lines: string[] = [];
  let currentLine = '';

  for (const char of text) {
    const testLine = currentLine + char;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine !== '') {
      lines.push(currentLine);
      currentLine = char;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
};

/**
 * 计算文字区域的高度
 * @param ctx - Canvas 2D 上下文
 * @param text - 要计算的文本
 * @param qrSize - 二维码尺寸
 * @param fontSize - 字体大小
 * @param paddingSize - 内边距大小
 * @returns 文字区域的高度
 */
const calculateTextHeight = (
  ctx: CanvasRenderingContext2D,
  text: string,
  qrSize: number,
  fontSize: number,
  paddingSize: number
): number => {
  if (!text) {
    return 0;
  }

  const maxWidth = Math.max(qrSize, 10);
  const lineHeight = fontSize * 1.2;
  const lines = splitTextIntoLines(ctx, text, maxWidth, fontSize);

  return lines.length * lineHeight + paddingSize;
};

/**
 * 在 canvas 上绘制文字（支持自动换行）
 * @param ctx - Canvas 2D 上下文
 * @param text - 要绘制的文本
 * @param qrSize - 二维码尺寸
 * @param paddingSize - 内边距大小
 * @param fontSize - 字体大小
 * @param canvasWidth - Canvas 宽度
 */
const drawText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  qrSize: number,
  paddingSize: number,
  fontSize: number,
  canvasWidth: number
): void => {
  if (!text) {
    return;
  }

  ctx.fillStyle = '#475569';
  ctx.font = `${fontSize}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const maxWidth = Math.max(qrSize, 10);
  const lineHeight = fontSize * 1.2;
  const lines = splitTextIntoLines(ctx, text, maxWidth, fontSize);
  const textStartY = paddingSize + qrSize + paddingSize;

  lines.forEach((line, index) => {
    const y = textStartY + index * lineHeight;
    ctx.fillText(line, canvasWidth / 2, y);
  });
};

/**
 * 创建临时二维码实例并获取图像
 * @param qrSize - 二维码尺寸
 * @returns 二维码图像对象
 */
const createTempQRCodeImage = async (
  qrSize: number
): Promise<HTMLImageElement> => {
  // 创建临时容器用于生成大图二维码
  const tempContainer = document.createElement('div');
  tempContainer.style.position = 'absolute';
  tempContainer.style.left = '-9999px';
  tempContainer.style.top = '-9999px';
  tempContainer.style.display = 'none';
  document.body.appendChild(tempContainer);

  try {
    // 创建独立的二维码实例用于保存，不影响页面显示
    const userQRCode = getQRCode(qrSize);
    const tempQRCode = new QRCodeStyling(userQRCode);
    tempQRCode.append(tempContainer);

    // 等待二维码渲染完成
    await nextTick();

    // 获取二维码的图像数据
    const qrCodeImageBlob = await tempQRCode.getRawData('png');
    const image = new Image();

    // 创建临时URL用于图像加载
    const imageUrl = URL.createObjectURL(qrCodeImageBlob);

    // 等待图像加载完成
    await new Promise<void>((resolve) => {
      image.onload = () => {
        URL.revokeObjectURL(imageUrl);
        resolve();
      };
      image.src = imageUrl;
    });

    return image;
  } finally {
    // 清理临时容器
    document.body.removeChild(tempContainer);
  }
};

/**
 * 保存二维码图片（支持普通尺寸和大图）
 * @param isBig - 是否保存大图（true: 650px, false: 200px）
 */
const saveQRCode = async (isBig: boolean) => {
  try { await reserveQRCode(); } catch (error) {
    Toast.error(formatRequestErrorMessage(error));
    return;
  }
  // 检查二维码实例是否存在
  if (!qrCode) {
    return;
  }

  const qrSize = isBig ? 650 : 200;
  const paddingSize = isBig ? 60 : 20;
  const fontSize = isBig ? 42 : 14;

  try {
    // 创建临时二维码并获取图像
    const image = await createTempQRCodeImage(qrSize);

    // 创建 canvas 用于绘制二维码和文字
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    // 计算文字区域高度
    const textHeight = calculateTextHeight(
      ctx,
      qrText.value,
      qrSize,
      fontSize,
      paddingSize
    );

    // 设置 canvas 尺寸
    // 宽度：左padding + 二维码 + 右padding
    // 高度：上padding + 二维码 + 文字区域 + 下padding
    canvas.width = paddingSize * 2 + qrSize;
    canvas.height = paddingSize * 2 + qrSize + textHeight;

    // 绘制白色背景
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制二维码（留出上下左右padding）
    ctx.drawImage(image, paddingSize, paddingSize, qrSize, qrSize);

    // 绘制文字（支持自动换行）
    drawText(ctx, qrText.value, qrSize, paddingSize, fontSize, canvas.width);

    // 创建下载链接并触发下载
    const link = document.createElement('a');
    link.download = t('qr_code_dialog.download_filename');
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (error) {
    Toast.error(t('qr_code_dialog.toast_save_failed'));
  }
};

const copyQRCodeLink = async () => {
  const copied = await copyTextToClipboard(props.url);
  if (copied) {
    Toast.success(t('qr_code_dialog.toast_copy_success'));
    return;
  }
  Toast.error(t('qr_code_dialog.toast_copy_failed'));
};

onMounted(() => {
  nextTick(() => {
    selectPresetStyle(0);
    // 渲染默认二维码样式
    QRStryle.value.forEach((item, index) => {
      const refKey = `defaultRef${index}`;
      const element = document.querySelector(
        `[data-ref="${refKey}"]`
      ) as HTMLElement;
      if (element) {
        const qrCode = new QRCodeStyling({
          ...item.getOptions(),
          data: props.url
        });
        qrCode.append(element);
      }
    });
  });
});
</script>

<style scoped lang="scss">
.qr-code-page {
  display: flex;
  padding: 0;
}

.config-panel {
  flex: 8;
  background: none;
  overflow: auto;

  .section-title {
    font-size: 16px;
    font-weight: 500;
    line-height: 22px;
  }

  .config-section {
    background: #F8FAFC;
    border-radius: 8px;
    padding: 8px;
    margin-bottom: 10px;

    .style-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, 120px);
      height: 120px;
      gap: 12px;
      justify-content: start; // 左对齐
    }

    .style-item {
      position: relative;
      overflow: hidden;
      cursor: pointer;
      border: 2px solid transparent;
      transition: all 0.2s;
      background: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .style-item.active {
      border-color: #0F766E;
    }

    .check-icon {
      position: absolute;
      top: 2px;
      right: 2px;
      width: 16px;
      height: 16px;
      background: #0F766E;
      color: white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
    }

    .color-content {
      display: flex;
      gap: 24px;

      .color-item {
        display: flex;
        align-items: center;
        gap: 8px;

        label {
          font-size: 12px;
          color: #475569;
          margin-right: 8px;
          min-width: 48px;
        }

        .color-picker {
          width: 150px;
        }
      }
    }

    .icon-options {
      display: flex;
      gap: 24px;
      align-items: center;

      .icon-grid {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;

        .icon-item {
          width: 40px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border: 2px solid transparent;
          transition: all 0.2s;
          background: #FFFFFF;

          .icon-item__no-logo {
            width: 80%;
            height: 80%;
          }

          .icon-item__image {
            width: 100%;
            height: 100%;
          }
        }

        .icon-item.active {
          border-color: #0F766E;
          background: #F1F5F9;
        }
      }
    }

    .text-input-content {
      display: flex;
      align-items: center;
      gap: 12px;
    }
  }
}

.preview-panel {
  flex: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  position: sticky;
  margin-top: 50px;
}

.qr-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 280px;

  .qr-code-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 1px solid #F1F5F9;
  }

  .qr-code-img {
    width: 200px;
    height: 200px;
    background: #FFFFFF;
    object-fit: contain;
    box-sizing: unset;
  }

  .qr-description {
    font-size: 14px;
    color: #475569;
    text-align: center;
    margin-bottom: 8px;
  }

  .save-btn {
    min-width: 132px;
  }

  .qr-link-card {
    width: 100%;
    box-sizing: border-box;
    padding: 12px;
    border: 1px solid #E2E8F0;
    border-radius: 8px;
    background: #F8FAFC;
  }

  .qr-link-card__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .qr-link-card__title {
    color: #475569;
    font-size: 12px;
    font-weight: 600;
  }

  .qr-link-card__url {
    display: block;
    margin-top: 8px;
    overflow: hidden;
    color: #0F766E;
    font-size: 12px;
    line-height: 18px;
    text-decoration: none;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .qr-link-card__url:hover {
    text-decoration: underline;
  }

  .copy-link-btn {
    flex: 0 0 auto;
  }

  .copy-link-btn :deep(.plv-button) {
    height: 30px;
    min-height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }
}

@media (max-width: 900px) {
  .qr-code-page {
    flex-direction: column;
    gap: 16px;
  }

  .preview-panel {
    order: -1;
    position: static;
    margin-top: 0;
  }

  .qr-preview {
    max-width: 100%;

    .qr-code-container,
    .qr-code-img {
      max-width: 100%;
    }

    .qr-code-img {
      height: auto;
      aspect-ratio: 1;

      :deep(canvas),
      :deep(svg),
      :deep(img) {
        display: block;
        width: 100%;
        height: auto;
      }
    }

    .qr-link-card__head {
      flex-wrap: wrap;
    }

    .qr-description {
      overflow-wrap: anywhere;
    }
  }

  .config-panel {
    overflow: visible;

    .config-section {
      .style-grid {
        height: auto;
        grid-template-columns: repeat(auto-fit, minmax(min(100px, 100%), 1fr));
        gap: 8px;
      }

      .style-item :deep(svg),
      .style-item :deep(canvas) {
        display: block;
        max-width: 100%;
        height: auto;
      }

      .color-content,
      .text-input-content {
        flex-wrap: wrap;
        gap: 8px;
      }

      .color-content .color-item {
        flex-wrap: wrap;
      }
    }
  }
}
</style>
