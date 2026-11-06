<template>
  <div
    class="nav-container"
    :class="`nav-${direction}`"
    :style="{
      '--primary-color': tabConfigs.primaryColor,
      '--bg-color': tabConfigs.bgColor,
      '--active-bg': tabConfigs.activeBg,
      '--border-radius': tabConfigs.borderRadius,
      '--width': tabConfigs.width
    }"
  >
    <ul ref="tabsContainer" class="nav-tabs" :class="`nav-tabs-${direction}`">
      <li
        v-for="(tab, index) in tabs"
        :key="index"
        :ref="(el) => (tabRefs[index] = el)"
        class="tab-item"
        :class="{ active: activeIndex === index }"
        @click="switchTab(index)"
      >
        {{ tab }}
      </li>
      <div class="highlight-bar" :style="highlightStyle" />
    </ul>
  </div>
</template>

<script setup>
import {
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick
} from 'vue';

const props = defineProps({
  modelValue: {
    type: Number,
    default: 0
  },
  tabs: {
    type: Array,
    default: () => ['选项一', '选项二', '选项三']
  },
  config: {
    type: Object,
    default: () => ({
      primaryColor: '#0F766E',
      bgColor: '#F8FAFC',
      activeBg: '#FFFFFF',
      borderRadius: '2px',
      width: '100%'
    })
  },
  direction: {
    type: String,
    default: 'vertical', // 'horizontal' or 'vertical'
    validator: (v) => ['horizontal', 'vertical'].includes(v)
  }
});

const emit = defineEmits(['update:modelValue', 'tab-changed']);

const activeIndex = ref(props.modelValue);
const highlightStyle = ref({
  width: '0px',
  height: '0px',
  transform: 'translateX(0)'
});
const tabRefs = ref([]);
const tabsContainer = ref(null);

const tabConfigs = computed(() => ({
  primaryColor: '#0F766E',
  bgColor: '#F8FAFC',
  activeBg: '#FFFFFF',
  borderRadius: '2px',
  width: '100%',
  ...props.config
}));

watch(
  () => props.modelValue,
  (val) => {
    activeIndex.value = val;
    nextTick(() => calculatePosition());
  }
);

watch(
  () => props.tabs,
  () => {
    nextTick(() => calculatePosition());
  }
);

watch(activeIndex, (val) => {
  emit('update:modelValue', val);
  emit('tab-changed', props.tabs[val]);
});

function switchTab(index) {
  activeIndex.value = index;
  nextTick(() => {
    calculatePosition();
    setTimeout(() => {
      calculatePosition();
    }, 10);
  });
}

function calculatePosition() {
  const activeTab = tabRefs.value[activeIndex.value];
  if (!activeTab || !tabsContainer.value) return;

  const tabRect = activeTab.getBoundingClientRect();
  const containerRect = tabsContainer.value.getBoundingClientRect();

  if (props.direction === 'vertical') {
    highlightStyle.value = {
      width: `${tabRect.width - 12}px`,
      height: `${tabRect.height - 8}px`,
      transform: `translateY(${tabRect.top - containerRect.top - 4}px)`
    };
  } else {
    highlightStyle.value = {
      width: `${tabRect.width - 12}px`,
      height: `${tabRect.height - 8}px`,
      transform: `translateX(${tabRect.left - containerRect.left - 8}px)`
    };
  }
}

function handleResize() {
  calculatePosition();
}

onMounted(() => {
  nextTick(() => {
    calculatePosition();
    window.addEventListener('resize', handleResize);
  });
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped>
.nav-container {
  position: relative;
  background: var(--bg-color);
  padding: 4px;
  border-radius: 4px;
  user-select: none;
  width: var(--width);
}

.nav-horizontal {
  /* 横向默认样式 */
}

.nav-vertical {
  width: auto;
  display: inline-block;
  min-width: 120px;
}

.nav-tabs {
  display: flex;
  list-style: none;
  padding: 0;
  margin: 0;
  position: relative;
}

.nav-tabs-horizontal {
  flex-direction: row;
}

.nav-tabs-vertical {
  flex-direction: column;
  min-width: 120px;
}

.tab-item {
  flex: 1;
  text-align: center;
  padding: 5px 0;
  color: #475569;
  position: relative;
  z-index: 2;
  transition: color 0.3s;
  font-size: 14px;
  cursor: pointer;
}

.nav-tabs-vertical .tab-item {
  flex: none;
  text-align: left;
  padding: 8px 12px;
}

.tab-item.active {
  color: var(--primary-color);
  font-weight: 500;
}

.highlight-bar {
  position: absolute;
  top: 0;
  left: 12px;
  height: 100%;
  background: var(--active-bg);
  border-radius: var(--border-radius);

  /* box-shadow: 0 2px 8px rgb(23 37 84 / 10%); */
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 1;
  pointer-events: none;
}

.nav-tabs-vertical .highlight-bar {
  left: 0;
  top: 4px;
  width: calc(100% - 12px);
  height: 0;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
</style>
