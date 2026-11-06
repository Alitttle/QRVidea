import { ref } from 'vue';
import {
  getOverviewPlaybackTodayApi,
  getOverviewPlaybackTopVideosApi,
  getOverviewPlaybackTrendApi,
  type OverviewPlaybackTodayData,
  type OverviewPlaybackTopVideo,
  type OverviewPlaybackTrendData
} from '@/apis/overview-playback';
import {
  buildPlaybackTrendRequest,
  type PlaybackTrendFilter
} from '@/pages/overview/utils/playback-stats';

export const useOverviewPlaybackStats = () => {
  const today = ref<OverviewPlaybackTodayData | null>(null);
  const trend = ref<OverviewPlaybackTrendData | null>(null);
  const topVideos = ref<OverviewPlaybackTopVideo[]>([]);
  const loading = ref(false);
  const error = ref<Error | null>(null);
  let todayRequestId = 0;
  let trendRequestId = 0;
  let topRequestId = 0;

  const runWithLoading = async <T>(
    loader: () => Promise<T>,
    isCurrent: () => boolean
  ) => {
    loading.value = true;
    error.value = null;
    try {
      const result = await loader();
      if (isCurrent()) error.value = null;
      return result;
    } catch (err) {
      if (isCurrent()) {
        error.value = err instanceof Error ? err : new Error(String(err));
      }
      throw err;
    } finally {
      if (isCurrent()) loading.value = false;
    }
  };

  const loadToday = async () => {
    const requestId = ++todayRequestId;
    const isCurrent = () => requestId === todayRequestId;
    const data = await runWithLoading(
      () => getOverviewPlaybackTodayApi(),
      isCurrent
    );
    if (requestId === todayRequestId) {
      today.value = data;
    }
    return data;
  };

  const loadTrend = async (filter: PlaybackTrendFilter = { preset: '7d' }) => {
    const requestId = ++trendRequestId;
    const isCurrent = () => requestId === trendRequestId;
    const data = await runWithLoading(
      () => getOverviewPlaybackTrendApi(buildPlaybackTrendRequest(filter)),
      isCurrent
    );
    if (requestId === trendRequestId) {
      trend.value = data;
    }
    return data;
  };

  const loadTopVideos = async () => {
    const requestId = ++topRequestId;
    const isCurrent = () => requestId === topRequestId;
    const data = await runWithLoading(
      () => getOverviewPlaybackTopVideosApi(5),
      isCurrent
    );
    if (requestId === topRequestId) {
      topVideos.value = data;
    }
    return data;
  };

  const reset = () => {
    todayRequestId += 1;
    trendRequestId += 1;
    topRequestId += 1;
    loading.value = false;
    error.value = null;
    today.value = null;
    trend.value = null;
    topVideos.value = [];
  };

  return {
    today,
    trend,
    topVideos,
    loading,
    error,
    loadToday,
    loadTrend,
    loadTopVideos,
    reset
  };
};
