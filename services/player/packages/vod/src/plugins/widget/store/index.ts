import { writable } from "svelte/store";
import type { WidgetType } from "../types";

export function createWidgetStore() {
  const isOpen = writable(false);
  const type = writable<WidgetType>('WeChat');
  const title = writable('');
  const linkUrl = writable('');
  const qrCodeUrl = writable('');
  const buttonColor = writable('#2eb742');

  return {
    isOpen,
    type,
    title,
    linkUrl,
    qrCodeUrl,
    buttonColor,
  };
}
