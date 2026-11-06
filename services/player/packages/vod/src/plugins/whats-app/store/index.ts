import { writable } from 'svelte/store';
import type { WhatsAppPhoneItem } from '../types';

export function createWhatsAppStore() {
  const isOpen = writable(false);
  const color = writable('');
  const phones = writable<WhatsAppPhoneItem[]>([]);

  return {
    isOpen,
    color,
    phones,
  };
}
