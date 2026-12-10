import { onBeforeUnmount, onMounted, ref } from 'vue';

export function useCompactViewport() {
  const media = window.matchMedia('(max-width: 760px)');
  const compact = ref(media.matches);
  const sync = () => {
    compact.value = media.matches;
  };

  onMounted(() => media.addEventListener('change', sync));
  onBeforeUnmount(() => media.removeEventListener('change', sync));
  return compact;
}
