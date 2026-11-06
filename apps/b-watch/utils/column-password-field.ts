/**
 * WeChat / iOS may paint password autofill into the input without updating Vue v-model.
 * Confirm actions must read the live DOM value.
 */
export function resolvePasswordFieldValue(
  inputEl: { value?: string } | null | undefined,
  boundValue: string,
): string {
  const fromDom = typeof inputEl?.value === 'string' ? inputEl.value : ''
  return (fromDom || boundValue || '').trim()
}

/** Keyboard overlap: layout viewport minus visual viewport. */
export function keyboardInsetPx(
  visualViewport: { height: number; offsetTop?: number } | null | undefined,
  windowInnerHeight: number,
): number {
  if (!visualViewport || windowInnerHeight <= 0) {
    return 0
  }
  const offsetTop = visualViewport.offsetTop ?? 0
  return Math.max(0, Math.round(windowInnerHeight - visualViewport.height - offsetTop))
}
