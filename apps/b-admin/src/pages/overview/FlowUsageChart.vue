<template>
  <div class="flow-usage-chart">
    <!-- 升级入口在 overview/index.vue，由 billingEnabled 控制；本图仅展示用量 -->
    <div ref="chartRef" class="chart-container"></div>
  </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import * as echarts from 'echarts';
import { useI18n } from '@/intl/i18n';

interface FlowUsageData {
  total: number;
  used: number;
  available: number;
  totalFormat: string;
  usedFormat: string;
  availableFormat: string;
  periodAvailable: number;
  periodAvailableFormat: string;
  tempAvailable: number;
  tempAvailableFormat: string;
  permanentAvailable: number;
  permanentAvailableFormat: string;
}

const props = defineProps<{
  data: FlowUsageData;
}>();

const { t, currentLang } = useI18n();

const chartRef = ref<HTMLElement>();
let chartInstance: echarts.ECharts | null = null;

const updateChart = () => {
  if (!chartInstance || !props.data) return;

  const {
    used,
    available,
    periodAvailable: periodAvailableProp,
    tempAvailable: tempAvailableProp,
    permanentAvailable: permanentAvailableProp,
    usedFormat,
    availableFormat,
    periodAvailableFormat: periodAvailableFormatProp,
    tempAvailableFormat: tempAvailableFormatProp,
    permanentAvailableFormat: permanentAvailableFormatProp
  } = props.data;

  // 当后端未提供详细分类（均为0）但给出了总可用 available 时，
  // 回退为将 available 作为“剩余套餐流量”展示，避免图表全部为0。
  let periodAvailable = periodAvailableProp;
  const tempAvailable = tempAvailableProp;
  const permanentAvailable = permanentAvailableProp;
  let periodAvailableFormat = periodAvailableFormatProp;
  const tempAvailableFormat = tempAvailableFormatProp;
  const permanentAvailableFormat = permanentAvailableFormatProp;

  if (
    (periodAvailableProp || 0) === 0 &&
    (tempAvailableProp || 0) === 0 &&
    (permanentAvailableProp || 0) === 0 &&
    (available || 0) > 0
  ) {
    periodAvailable = available;
    periodAvailableFormat = availableFormat;
  }

  const usedName = t('chart_usage.flow_used', { value: usedFormat });
  const planName = t('chart_usage.flow_plan', { value: periodAvailableFormat });
  const tempName = t('chart_usage.flow_temp', { value: tempAvailableFormat });
  const packName = t('chart_usage.flow_pack', {
    value: permanentAvailableFormat
  });
  const seriesName = t('chart_usage.flow_series');

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}'
    },
    legend: {
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      itemGap: 12,
      itemWidth: 10,
      itemHeight: 10,
      data: [
        { name: usedName, icon: 'rect' },
        { name: planName, icon: 'rect' },
        { name: tempName, icon: 'rect' },
        { name: packName, icon: 'rect' }
      ],
      textStyle: {
        fontSize: 12,
        overflow: 'break',
        width: 160
      }
    },
    series: [
      {
        name: seriesName,
        type: 'pie',
        radius: ['36%', '62%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: true,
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
            value: periodAvailable,
            name: planName,
            itemStyle: {
              color: '#0F766E'
            }
          },
          {
            value: tempAvailable,
            name: tempName,
            itemStyle: {
              color: '#0F766E'
            }
          },
          {
            value: permanentAvailable,
            name: packName,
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
.flow-usage-chart {
  width: 100%;
  height: 360px;

  .chart-container {
    width: 100%;
    height: 100%;
  }
}
</style>
