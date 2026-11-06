import { getMaxMin } from '@/common/utils/utils';
import type VodPlayerCore from '@/core/vod-player-core';

/**
 * 获取右上角按钮的基础样式
 * @param vodPlayer
 */
export function getTopRightButtonBasicStyle(vodPlayer: VodPlayerCore) {
  const styles: Record<string, string> = {};

  const videoContainer = vodPlayer.getRootElement() as HTMLDivElement;
  const videoWidth = videoContainer.offsetWidth;
  const videoHeight = videoContainer.offsetHeight;

  // 是否横向视频
  const isTransverse = videoWidth > videoHeight;

  const minSize = {
    fontSize: isTransverse ? 12 : 14,
    paddingX: isTransverse ? 12 : 14,
    paddingY: isTransverse ? 10 : 12,
  };

  const maxSize = {
    fontSize: 18,
    paddingX: 14,
    paddingY: 12,
  };

  const fontSize = getMaxMin(Math.floor(videoWidth / 60), maxSize.fontSize, minSize.fontSize);
  const paddingX = getMaxMin(Math.floor(videoWidth * 0.013), maxSize.paddingX, minSize.paddingX);
  const paddingY = getMaxMin(Math.floor(videoWidth * 0.01), maxSize.paddingY, minSize.paddingY);

  styles['font-size'] = `${fontSize}px`;
  styles.padding = `${paddingY}px ${paddingX}px`;

  return styles;
}
