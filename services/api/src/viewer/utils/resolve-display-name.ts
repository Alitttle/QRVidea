/**
 * 防录屏/水印展示名：real_name 优先，空则回退 nickname（D3/D4/D14）。
 */
export function resolveDisplayName(
  realName?: string | null,
  nickname?: string | null,
): string {
  const real = (realName ?? '').trim();
  if (real) return real;
  return (nickname ?? '').trim();
}
