import { writable } from 'svelte/store';
import type { ProcessPreviewConfig } from '../types';

export function createProcessPreviewStore() {
  const previewConfig = writable<ProcessPreviewConfig | undefined>();

  return {
    previewConfig,
  };
}
