/**
 * Parse "1080x1920" / "1920X1080" into width and height.
 */
export function parseWxHResolution(
  raw?: string | null
): { w: number; h: number } | null {
  if (!raw) {
    return null;
  }
  const match = String(raw)
    .trim()
    .match(/^(\d+)\s*[xX×]\s*(\d+)$/);
  if (!match) {
    return null;
  }
  const w = Number(match[1]);
  const h = Number(match[2]);
  if (!w || !h) {
    return null;
  }
  return { w, h };
}

/** CSS aspect-ratio pair; landscape 16/9 when the string is missing or invalid. */
export function resolutionAspectPair(
  raw?: string | null,
  fallback: { w: number; h: number } = { w: 16, h: 9 }
): { w: number; h: number } {
  return parseWxHResolution(raw) ?? fallback;
}
