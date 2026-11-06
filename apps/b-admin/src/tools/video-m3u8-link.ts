/**
 * 从视频行解析可复制的 m3u8 地址。
 * 优先 ext.default_hls_videolink，其次 ext.m3u8_link1。
 * 私有化部署：历史编码可能把 127.0.0.1:30090 写入 ext，复制前改写为运行时 HLS 域名。
 * 注意：保持相对导入，tests/deploy-info-private.test.ts 直接以 strip-types 运行本文件。
 */
import { rewriteLocalhostUrl } from '../utils/vod-private-runtime.ts';

export function getVideoM3u8Link(
  video:
    | {
        ext?: {
          default_hls_videolink?: string;
          m3u8_link1?: string;
        } | null;
      }
    | null
    | undefined
): string {
  if (!video?.ext) {
    return '';
  }
  const raw = String(
    video.ext.default_hls_videolink || video.ext.m3u8_link1 || ''
  ).trim();
  if (!raw) {
    return '';
  }
  return rewriteLocalhostUrl(raw);
}
