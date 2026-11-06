/* eslint-disable no-useless-escape */
import { supportOriginalM3u8 } from "@/common/utils/support";
import { isAbrMasterM3u8 } from "@/core/utils/playback-source";
import type { LanguageTrackItem } from "@/types";
import type { SrtUrlItem } from "@/types/video";

export function formatLanguageTrack(originalLanguage: string, originSource: string, srtUrls: SrtUrlItem[]): LanguageTrackItem[] {
  const res: LanguageTrackItem[] = [];

  const originSrtItem = srtUrls.find(item => item.language === originalLanguage);
  if (!originSrtItem) {
    return res;
  }

  const isAbrMaster = isAbrMasterM3u8(originSource);
  const supportM3u8 = supportOriginalM3u8();

  srtUrls.forEach((item) => {
    let targetLanguage = item.language;
    let targetM3u8Url = originSource;

    if (isAbrMaster) {
      if (!item.isHaveAudio || item.isHideAudio) {
        targetLanguage = originalLanguage;
      }
      targetM3u8Url = originSource;
    } else if (supportM3u8) {
      targetM3u8Url = originSource.replace(/\/([^\/?]+)(\?.*)?$/, `/${targetLanguage}.m3u8$2`);
    }

    if (!isAbrMaster && (!item.isHaveAudio || item.isHideAudio)) {
      targetLanguage = originalLanguage;

      if (supportM3u8) {
        targetM3u8Url = originSource.replace(/\/([^\/?]+)(\?.*)?$/, `/${originalLanguage}.m3u8$2`)
      } else {
        targetM3u8Url = originSource;
      }
    }

    if (!isAbrMaster && item.m3u8Url) {
      targetM3u8Url = item.m3u8Url;
    }

    res.push({
      language: item.language,
      srtUrl: item.url || '',
      targetLanguage,
      targetM3u8Url,
    });
  });

  return res;
}
