import { htmlToText } from "html-to-text";
import { changeProtocol } from "@polyv/utils/es/net";
import { type ResolvableMeta } from "@unhead/vue";
import { useLocation } from "../use-location";
import type { HeadTagOptions, MetaData } from "./types";
import type { GoogleSEOVideoObject, VideoResolution } from "~/interface/video";

export const useMeta = (options: HeadTagOptions = {}) => {
  const { autoHrefMeta = true } = options;

  const { getCurrentUrl } = useLocation();

  let metaList: ResolvableMeta[] = [];

  /**
   * 添加 meta 标签
   * @param content 内容
   * @param keys 标签名
   */
  function addMeta(content: string | number | undefined, keys: string[]) {
    if (!content) {
      return;
    }

    keys.forEach((key) => {
      if (key.startsWith("og:")) {
        metaList.push({
          property: key,
          content,
        });
      } else {
        metaList.push({
          name: key,
          content,
        });
      }
    });
  }

  /**
   * 获取 meta 标签
   * @param data 数据
   * @returns meta 标签
   */
  function getMetas(data: MetaData = {}) {
    metaList = [];

    if (autoHrefMeta && !data.href) {
      data.href = getCurrentUrl();
    }

    if (data.href) {
      addMeta(changeProtocol(data.href, "https"), ["twitter:url", "og:url"]);
    }

    addMeta(data.title, ["twitter:title", "og:title"]);
    addMeta(htmlToText(data.description || ""), [
      "description",
      "twitter:description",
      "og:description",
    ]);
    addMeta(data.image, ["twitter:image", "og:image"]);
    if (data.needNoIndex) {
      addMeta("noindex", ["robots"]);
    }

    if (data.resolutions) {
      const midItem = getMidResolution(
        data.resolutions,
        data.googleSEOVideoObject,
      );
      if (midItem) {
        data.video = midItem.m3u8Url || data.href;
        data.videoWidth = midItem.width;
        data.videoHeight = midItem.height;
      }
    }

    if (data.video) {
      addMeta(data.video, [
        "twitter:player",
        "og:video",
        "og:video:secure_url",
      ]);
      addMeta("player", ["twitter:card"]);
      addMeta("video.other", ["og:type"]);
      addMeta("text/html", ["og:video:type"]);
    }

    if (data.videoWidth && data.videoHeight) {
      addMeta(data.videoWidth, ["twitter:player:width", "og:video:width"]);
      addMeta(data.videoHeight, ["twitter:player:height", "og:video:height"]);
    }

    return metaList;
  }

  /**
   * 获取中间分辨率
   * @param resolutions 分辨率列表
   */
  function getMidResolution(
    resolutions: VideoResolution[],
    googleSEOVideoObject?: GoogleSEOVideoObject,
  ) {
    if (resolutions.length === 0) {
      return;
    }

    const destItem = resolutions.find((item) => {
      if (googleSEOVideoObject?.contentUrl === item.m3u8Url) {
        return true;
      }
      if (
        (item.width >= item.height && item.height <= 720) ||
        (item.width < item.height && item.width <= 720)
      ) {
        return true;
      }

      return false;
    });

    return destItem || resolutions[resolutions.length - 1];
  }

  return {
    getMetas,
  };
};
