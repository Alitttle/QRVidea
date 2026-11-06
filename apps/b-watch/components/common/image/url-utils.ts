import { assetConfig } from "~/config";

type BuildCosImageUrlOptions = {
  useWebp?: boolean;
  width?: number;
  /** 图片质量（1-100），用于在画质可接受的前提下压缩体积 */
  quality?: number;
};

export function buildCosImageUrl(
  src?: string,
  options: BuildCosImageUrlOptions = {},
) {
  if (!src || !src.startsWith(assetConfig.cosDomain)) {
    return src || "";
  }

  if (src.includes("imageMogr2/")) {
    return src;
  }

  const { useWebp = true, width, quality } = options;
  const symbol = src.includes("?") ? "&" : "?";
  const attrs: string[] = [];

  if (useWebp) {
    attrs.push("format/webp");
  }

  if (width) {
    attrs.push(`thumbnail/${Math.max(1, Math.floor(width))}x`);
  }

  if (quality) {
    attrs.push(`quality/${Math.min(100, Math.max(1, Math.floor(quality)))}`);
  }

  if (!attrs.length) {
    return src;
  }

  return `${src}${symbol}imageMogr2/${attrs.join("/")}`;
}
