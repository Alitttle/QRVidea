import { writable } from 'svelte/store';

export function createSocialShareStore() {
  /** 分享开关 */
  const shareEnabled = writable(false);
  /** 分享平台 */
  const sharePlatform = writable<string[]>([]);
  /** 分享地址 */
  const shareUrl = writable('');

  return {
    shareEnabled,
    sharePlatform,
    shareUrl,
  };
}
