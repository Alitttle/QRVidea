<template>
  <nuxt-link v-bind="{ ...$props, to: computedTo }">
    <slot />
  </nuxt-link>
</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  type RouteLocationAsPathGeneric,
  type RouteLocationAsRelativeGeneric
} from "vue-router";
import { useRouterParams } from '~/hooks/use-router-params';
import { PropUtils } from '~/utils/vue-utils/props-utils';

const props = defineProps({
  to: PropUtils.object<RouteLocationAsRelativeGeneric | RouteLocationAsPathGeneric>().isRequired,
});

const { formatTo } = useRouterParams();

const computedTo = computed(() => {
  return formatTo(props.to);
});
</script>
