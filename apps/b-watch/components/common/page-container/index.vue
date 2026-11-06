<template>
  <error-page
    v-if="innerErrorCode"
    :error-code="innerErrorCode"
    :error-message="innerErrorMessage"
  />
  <slot v-else></slot>
</template>

<script setup lang="ts">
import ErrorPage from "./error-page.vue";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  errorData: PropUtils.object<{
    errorCode: number | undefined;
    errorMessage: string | undefined;
  }>(),
});

const errorStore = useErrorStore();
const { errorCode, errorMessage } = storeToRefs(errorStore);

const innerErrorCode = computed(() => {
  return props.errorData?.errorCode ?? errorCode.value;
});

const innerErrorMessage = computed(() => {
  return props.errorData?.errorMessage ?? errorMessage.value;
});

// onBeforeUnmount(() => {
//   errorStore.setError(undefined);
// });
</script>
