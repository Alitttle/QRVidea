<template>
  <div class="space-usage-chart">
    <div ref="chartRef" class="chart-container"></div>
  </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import * as echarts from 'echarts';
import { useI18n } from '@/intl/i18n';

interface SpaceUsageData {
  total: number;
  used: number;
  available: number;
  totalFormat: string;
  usedFormat: string;
  availableFormat: string;
}

const props = defineProps<{
  data: SpaceUsageData;
}>();

const { t, currentLang } = useI18n();

const chartRef = ref<HTMLElement>();
let chartInstance: echarts.ECharts | null = null;

const updateChart = () => {
  if (!chartInstance || !props.data) return;

  const { used, available, usedFormat, availableFormat } = props.data;

  const usedName = t('chart_usage.space_used', { value: usedFormat });
  const remainingName = t('chart_usage.space_remaining', {
    value: availableFormat
  });
  const seriesName = t('chart_usage.space_series');

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}'
    },
    legend: {
      orient: 'horizontal',
      top: '90%',
      data: [
        { name: usedName, icon: 'rect' },
        { name: remainingName, icon: 'rect' }
      ],
      textStyle: {
        fontSize: 12
      }
    },
    series: [
      {
        name: seriesName,
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '45%'],
        avoidLabelOverlap: false,
        label: {
          show: true,
          formatter: '{b}',
          color: '#475569'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold'
          },
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(11, 18, 32, 0.2)'
          }
        },
        labelLine: {
          show: true,
          length: 16,
          length2: 10,
          lineStyle: { color: '#94A3B8' }
        },
        data: [
          {
            value: used,
            name: usedName,
            itemStyle: {
              color: '#C2410C'
            }
          },
          {
            value: available,
            name: remainingName,
            itemStyle: {
              color: '#0F766E'
            }
          }
        ]
      }
    ]
  };

  chartInstance.setOption(option);
};

const initChart = () => {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
};

const handleResize = () => {
  if (chartInstance) {
    chartInstance.resize();
  }
};

watch(() => props.data, updateChart, { deep: true });
watch(currentLang, () => {
  if (chartInstance) {
    updateChart();
  }
});

onMounted(() => {
  nextTick(() => {
    initChart();
    window.addEventListener('resize', handleResize);
  });
});

onUnmounted(() => {
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped lang="scss">
.space-usage-chart {
  width: 100%;
  height: 300px;

  .chart-container {
    width: 100%;
    height: 100%;
  }
}
</style>
