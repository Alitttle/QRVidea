<template>
  <plv-select
    v-model="selectedValue"
    :placeholder="placeholder"
    :clearable="clearable"
    :multiple="multiple"
    :filterable="filterable"
    :remote="remote"
    :remote-method="handleRemoteSearch"
    :loading="loading"
    :popper-class="popperClass"
    @change="handleChange"
    @visible-change="handleVisibleChange"
  >
    <plv-select-option
      v-for="tag in tagList"
      :key="tag.id"
      :label="tag.name"
      :value="tag.id"
    />
    <plv-select-option
      v-if="hasMore && !loading"
      :key="'load-more'"
      :label="'加载更多...'"
      :value="'load-more'"
      class="load-more-option"
    />
    <plv-select-option
      v-if="loading"
      :key="'loading'"
      :label="'加载中...'"
      :value="'loading'"
      disabled
    />
  </plv-select>
</template>

<script setup lang="ts">
import { ref, onUnmounted, nextTick, watch, computed } from 'vue';
import {
  Select as PlvSelect,
  SelectOption as PlvSelectOption
} from '@polyv/polyv-ui/lib-admin';
import { getTagsApi } from '@/apis/tag';
import type { Tag } from '@/types/tag';

interface Props {
  modelValue?: string | string[];
  placeholder?: string;
  clearable?: boolean;
  multiple?: boolean;
  filterable?: boolean;
  remote?: boolean;
  popperClass?: string;
  pageSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  placeholder: '请选择',
  clearable: true,
  multiple: true,
  filterable: true,
  remote: true,
  popperClass: 'infinite-scroll-tag-select-popper',
  pageSize: 10
});

const emit = defineEmits({
  'update:modelValue': (value: string | string[]) => true,
  change: (value: string | string[]) => true
});

// 状态
const selectedValue = ref<string | string[]>(
  props.modelValue || (props.multiple ? [] : '')
);
const tagList = ref<Tag[]>([]);
const loading = ref(false);
const searchKeyword = ref('');
const currentPage = ref(1);
const totalItems = ref(0);
const hasMore = ref(true);

// 滚动监听
let scrollListener: (() => void) | null = null;

// 计算属性
const popperClass = computed(() => {
  return `${props.popperClass} infinite-scroll-tag-select`;
});

// 监听外部值变化
watch(
  () => props.modelValue,
  (newValue) => {
    selectedValue.value = newValue;
  }
);

// 监听选中值变化
watch(selectedValue, (newValue) => {
  emit('update:modelValue', newValue);
});

// 获取标签列表
const fetchTagList = async (keyword = '', reset = false) => {
  if (loading.value) return;

  try {
    loading.value = true;

    if (reset) {
      currentPage.value = 1;
      tagList.value = [];
      hasMore.value = true;
    }

    const res = await getTagsApi({
      page: currentPage.value,
      pageSize: props.pageSize,
      name: keyword || undefined
    });

    if (reset) {
      tagList.value = res.contents || [];
    } else {
      tagList.value = [...tagList.value, ...(res.contents || [])];
    }

    totalItems.value = res.totalItems || 0;

    // 判断是否还有更多数据
    const loadedCount = tagList.value.length;
    hasMore.value = loadedCount < totalItems.value;

    if (hasMore.value) {
      currentPage.value += 1;
    }
  } catch (e) {
    // console.error('获取标签列表失败:', e);
    if (reset) {
      tagList.value = [];
    }
  } finally {
    loading.value = false;
  }
};

// 加载更多标签
const loadMoreTags = () => {
  if (!loading.value && hasMore.value) {
    fetchTagList(searchKeyword.value, false);
  }
};

const removeScrollListener = () => {
  if (scrollListener) {
    const popper = document.querySelector(
      `.${props.popperClass} .plv-select-dropdown`
    );
    if (popper) {
      popper.removeEventListener('scroll', scrollListener);
    }
    scrollListener = null;
  }
};

// 设置滚动监听
const setupScrollListener = () => {
  // 查找下拉框的DOM元素
  const popper = document.querySelector(
    `.${props.popperClass} .plv-select-dropdown`
  );
  if (!popper) return;

  // 移除旧的监听器
  removeScrollListener();

  // 添加新的滚动监听
  scrollListener = () => {
    const { scrollTop, scrollHeight, clientHeight } = popper;
    // 滚动到底部时加载更多
    if (scrollHeight - scrollTop - clientHeight < 50) {
      loadMoreTags();
    }
  };

  popper.addEventListener('scroll', scrollListener);
};

// 远程搜索方法
const handleRemoteSearch = (keyword: string) => {
  searchKeyword.value = keyword;
  fetchTagList(keyword, true);
};

// 选择变化处理
const handleChange = (value: string | string[]) => {
  // 过滤掉特殊值（load-more, loading）
  let filteredValue = value;

  if (Array.isArray(value)) {
    filteredValue = value.filter((v) => v !== 'load-more' && v !== 'loading');

    // 如果选择了"加载更多"，则触发加载
    if (value.includes('load-more')) {
      loadMoreTags();
      // 保持选中状态不变（不添加load-more到选中值）
      selectedValue.value = filteredValue;
      // 即使选择了加载更多，也需要触发 change 事件
      // 先触发 update:modelValue，再触发 change
      emit('update:modelValue', filteredValue);
      emit('change', filteredValue);
      return;
    }
  } else if (value === 'load-more' || value === 'loading') {
    loadMoreTags();
    selectedValue.value = '';
    // 先触发 update:modelValue，再触发 change
    emit('update:modelValue', '');
    emit('change', '');
    return;
  }

  selectedValue.value = filteredValue;

  // 直接传递 filteredValue，让父组件处理
  // 先触发 update:modelValue，再触发 change
  emit('update:modelValue', filteredValue);
  emit('change', filteredValue);
};

// Select可见性变化处理
const handleVisibleChange = (visible: boolean) => {
  if (visible) {
    // 下拉框显示时，设置滚动监听
    nextTick(() => {
      setupScrollListener();
    });
  } else {
    // 下拉框隐藏时，移除滚动监听
    removeScrollListener();
  }
};

// 初始化加载
const init = () => {
  fetchTagList('', true);
};

// 暴露方法给父组件
defineExpose({
  refresh: () => fetchTagList(searchKeyword.value, true),
  clear: () => {
    selectedValue.value = props.multiple ? [] : '';
    tagList.value = [];
    searchKeyword.value = '';
    currentPage.value = 1;
    hasMore.value = true;
  }
});

// 生命周期
onUnmounted(() => {
  removeScrollListener();
});

// 初始化
init();
</script>
