<template>
  <workspace-shell>
    <app-main :show-back-link="false">
      <overview-page />
    </app-main>
  </workspace-shell>
</template>

<script setup lang="ts">
import WorkspaceShell from '@/layout/workspace-shell.vue';
import AppMain from '@/layout/components/app-main.vue';
import OverviewPage from '@/pages/overview/index.vue';
</script>
