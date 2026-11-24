export function sliderValueFromPosition(
  client: number,
  bounds: { left: number; bottom: number; width: number; height: number },
  min: number,
  max: number,
  direction: 'horizontal' | 'vertical',
): number {
  if (!Number.isFinite(client) || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) return min;
  const length = direction === 'horizontal' ? bounds.width : bounds.height;
  if (length <= 0) return min;
  const distance = direction === 'horizontal' ? client - bounds.left : bounds.bottom - client;
  const fraction = Math.min(1, Math.max(0, distance / length));
  return Math.round((min + (max - min) * fraction) * 100) / 100;
}
