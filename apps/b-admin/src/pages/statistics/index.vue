<template>
  <div />
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from '@/hooks/use-router';

const router = useRouter();

onMounted(() => router.replace('/secure/overview'));
</script>
