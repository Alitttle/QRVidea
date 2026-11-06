import { computed, ref } from 'vue';
import {
  getOverviewWatchStatsApi,
  type OverviewWatchStatsData,
  type OverviewWatchStatsParams
} from '@/apis/overview-watch';
import {
  emptyWatchStats,
  normalizeWatchStats
} from '@/pages/overview/utils/watch-stats';

export function useOverviewWatchStats(
  initialParams: OverviewWatchStatsParams = {}
) {
  const loading = ref(false);
  const error = ref<Error | null>(null);
  const data = ref<OverviewWatchStatsData>(emptyWatchStats());
  const params = ref<OverviewWatchStatsParams>({
    preset: '7d',
    ...initialParams
  });
  let requestId = 0;

  const hasData = computed(() => {
    return (
      data.value.today.qrcodeVisit.pv > 0 ||
      data.value.today.qrcodeVisit.uv > 0 ||
      data.value.conversionDetails.length > 0 ||
      data.value.qrcodeRanking.length > 0
    );
  });

  const load = async (nextParams: OverviewWatchStatsParams = params.value) => {
    const currentRequest = ++requestId;
    loading.value = true;
    error.value = null;
    params.value = { ...params.value, ...nextParams };
    try {
      const result = normalizeWatchStats(
        await getOverviewWatchStatsApi(params.value)
      );
      if (currentRequest === requestId) {
        data.value = result;
      }
    } catch (e) {
      if (currentRequest !== requestId) return;
      error.value =
        e instanceof Error ? e : new Error('load watch stats failed');
      data.value = emptyWatchStats();
    } finally {
      if (currentRequest === requestId) {
        loading.value = false;
      }
    }
  };

  const reset = () => {
    requestId += 1;
    loading.value = false;
    error.value = null;
    data.value = emptyWatchStats();
  };

  return {
    data,
    params,
    loading,
    error,
    hasData,
    load,
    reset
  };
}
