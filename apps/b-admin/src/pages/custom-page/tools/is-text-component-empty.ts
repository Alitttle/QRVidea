/** 文字组件是否无有效文本（仅空白/空标签，与画布 Delete 逻辑一致） */
export function isTextComponentEmpty(
  component:
    | {
        getEl?: () =>
          | Pick<HTMLElement, 'innerText' | 'textContent'>
          | null
          | undefined;
      }
    | null
    | undefined
): boolean {
  const el = component?.getEl?.();
  if (!el) return true;
  const text = (el.innerText ?? el.textContent ?? '').trim();
  return text === '';
}
