import { useLocation } from "~/hooks/use-location";

export const useChannelNavigation = () => {
  const channelStore = useChannelStore();
  const { isCname } = useLocation();

  /**
   * 墨西哥版没有 brand-channel。本地 127.0.0.1 会被当成自定义域名，
   * 再请求 get-navigation-by-cname 只会 404。
   */
  async function initChannelNavigation() {
    if (channelStore.channelNavigation.length || !isCname()) {
      return;
    }
    channelStore.$patch({
      channelNavigation: [],
    });
  }

  return {
    initChannelNavigation,
  };
};
