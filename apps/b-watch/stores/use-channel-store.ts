import type { BrandChannel } from "~/interface/brand-channel";
import { type ChannelNavigationData } from "~/interface/navigation";

export const useChannelStore = defineStore('channel', () => {
  const brandChannel = ref<BrandChannel>();

  const channelContact = computed(() => {
    return brandChannel.value?.channelContact;
  });

  const channelNavigation = ref<ChannelNavigationData[]>([]);

  /**
   * 设置品牌频道
   * @param channel 品牌频道
   */
  function setBrandChannel(channel?: BrandChannel) {
    brandChannel.value = channel;
  }

  return {
    brandChannel,
    channelContact,
    channelNavigation,
    setBrandChannel,
  };
});
