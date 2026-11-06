import type { VideoOutlineItem } from '@/types/secure-video';

/** 每条要点用对象包一层，避免 Vue 2 对 summary[i] 下标赋值无法正确收集到保存数据 */
export type OutlineSummaryPoint = { text: string };

export type OutlineFormItem = {
  id?: number;
  title: string;
  startTime: string;
  endTime: string;
  summary: OutlineSummaryPoint[];
  keywordText: string;
};

/**
 * 将接口返回的 outline 转为表单结构。
 * 兼容服务端异常返回的「章节为纯数组」形态（如 [[], []]）。
 */
export const toOutlineFormItems = (
  items: Array<VideoOutlineItem | unknown> = []
): OutlineFormItem[] => {
  return items.map((raw) => {
    if (Array.isArray(raw)) {
      const strings = raw.filter((x): x is string => typeof x === 'string');
      return {
        title: '',
        startTime: '',
        endTime: '',
        summary: strings.map((text) => ({ text })),
        keywordText: ''
      };
    }
    if (raw && typeof raw === 'object') {
      const item = raw as VideoOutlineItem;
      return {
        id: item.id,
        title: item.title || '',
        startTime: item.startTime || '',
        endTime: item.endTime || '',
        summary: (item.summary || []).map((text) => ({
          text: text || ''
        })),
        keywordText: (item.keyword || []).join('、')
      };
    }
    return {
      title: '',
      startTime: '',
      endTime: '',
      summary: [],
      keywordText: ''
    };
  });
};

export const toOutlinePayload = (
  items: OutlineFormItem[] = []
): VideoOutlineItem[] => {
  return items.map((item) => ({
    id: item.id,
    title: item.title.trim(),
    startTime: item.startTime.trim(),
    endTime: item.endTime.trim(),
    summary: (item.summary || []).map((p) => p.text.trim()).filter(Boolean),
    keyword: item.keywordText
      .split(/[、,，]/)
      .map((text) => text.trim())
      .filter(Boolean)
  }));
};
