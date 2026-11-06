import type VodPlayerCore from "@/core/vod-player-core";

export const useAppendBody = (vodPlayer: VodPlayerCore) => {
  function appendToBody(elem: HTMLDivElement) {
    const renderIsMobile = vodPlayer.renderIsMobile;
    const forceMobile = vodPlayer.playerOptions?.forceMobile ?? false;
    if (renderIsMobile && !forceMobile) {
      document.body.append(elem);
    }
  }

  return {
    appendToBody,
  };
};
