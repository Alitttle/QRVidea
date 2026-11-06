import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface BreadcrumbItem {
  text: string;
  to?: string;
}

export const useCommonStore = defineStore('common', () => {
  const breadcrumbRightVisible = ref(false);
  const breadcrumbContent = ref<string | { name: string; desc?: string }>();
  const breadcrumbPrefixsOverride = ref<BreadcrumbItem[] | null>(null);

  const setBreadcrumbRightVisible = (visible: boolean) => {
    breadcrumbRightVisible.value = visible;
  };

  const setBreadcrumbContent = (
    content: string | { name: string; desc?: string }
  ) => {
    breadcrumbContent.value = content;
  };

  const setBreadcrumbPrefixsOverride = (items: BreadcrumbItem[] | null) => {
    breadcrumbPrefixsOverride.value = items;
  };

  return {
    breadcrumbRightVisible,
    breadcrumbContent,
    breadcrumbPrefixsOverride,
    setBreadcrumbRightVisible,
    setBreadcrumbContent,
    setBreadcrumbPrefixsOverride
  };
});
