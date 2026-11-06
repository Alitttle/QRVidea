import type { SortType } from "~/components/common/sort-switch/types";
import type { ListParams, ListResponse } from "~/hooks/use-pagination/use-offset-list";
import type { ClassifyType } from "~/interface/classify";
import type { VideoBasicInfo } from "~/interface/video";

export const videoColumnTypes = ['waterfall', 'swiper', 'grid', 'single'] as const;

export type VideoColumnType = (typeof videoColumnTypes)[number];

export type CustomNextFunc = (params: ListParams & { classifyId?: number, classifyType?: ClassifyType, sortType?: SortType }) => Promise<ListResponse<VideoBasicInfo>>;
