/**
 * 解析 ext 里的逗号分隔串（如 out_br="400,1000,1665"、resolution="202x360,404x720"）。
 *
 * 为什么需要它：未编码完成的视频 ext 里没有这两个字段（后端 VideoExtDto 均为可选），
 * 调用方直接 `.split(',')` 会抛 TypeError: Cannot read properties of undefined，
 * 且会导致整个列表/弹窗渲染崩溃。所有 ext 列表字段统一走这里容错。
 */
export function parseCsvList(raw?: string | number | null): string[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  return String(raw)
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}
