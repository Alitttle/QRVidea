/**
 * 单个视频分享 / 二维码链接没有 channelBoxId，不应进入相关视频 feed。
 * 从分类 / 频道盒子点进来时带 channelBoxId，才允许上下滑。
 */
export function parseChannelBoxId(
  raw: unknown,
): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value == null || value === "") {
    return undefined;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

export function shouldEnableMobileVideoFeed(
  channelBoxId?: number,
): boolean {
  return typeof channelBoxId === "number" && Number.isFinite(channelBoxId);
}
