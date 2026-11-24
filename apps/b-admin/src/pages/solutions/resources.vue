<template>
  <main class="solution-page">
    <section class="solution-hero">
      <span class="solution-kicker">
        {{ t('common_nav.solutions_resources') }}
      </span>
      <h1>{{ t('common_nav.solutions_resources') }}</h1>
      <p class="solution-hero__lead">{{ copy.resources.lead }}</p>
      <div class="solution-actions">
        <button
          type="button"
          class="solution-button solution-button--primary"
          @click="downloadManifest"
        >
          {{ copy.resources.manifest }}
        </button>
        <router-link class="solution-button" to="/solutions/acceptance">
          {{ t('common_nav.solutions_acceptance') }}
        </router-link>
      </div>
      <p v-if="statusMessage" class="resource-status" role="status">
        {{ statusMessage }}
      </p>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.resources.entriesTitle }}</h2>
        </div>
        <p>{{ copy.resources.entriesLead }}</p>
      </header>
      <div class="solution-grid solution-grid--4">
        <router-link
          v-for="(entry, index) in entries"
          :key="entry.route"
          class="solution-card"
          :to="entry.route"
        >
          <span class="solution-card__index">
            {{ String(index + 1).padStart(2, '0') }}
          </span>
          <h3>{{ entry.title }}</h3>
          <p>{{ entry.description }}</p>
          <span class="solution-link">{{ t('common.toLook') }} →</span>
        </router-link>
      </div>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.resources.deploymentTitle }}</h2>
        </div>
        <p>{{ copy.resources.deploymentLead }}</p>
      </header>

      <div class="resource-columns">
        <article
          v-for="command in commands"
          :key="command.title"
          class="solution-card"
        >
          <div class="resource-command__head">
            <h3>{{ command.title }}</h3>
            <button type="button" @click="copyCommand(command)">
              {{ t('material_page.copy') }}
            </button>
          </div>
          <pre class="solution-code">{{ command.code }}</pre>
        </article>
      </div>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.resources.licenseTitle }}</h2>
        </div>
        <p>{{ copy.resources.licenseLead }}</p>
      </header>
      <div class="solution-table-wrap">
        <table class="solution-table">
          <thead>
            <tr>
              <th>{{ t('nav_sidebar.material') }}</th>
              <th>Usage</th>
              <th>License</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>System UI fonts</td>
              <td>Interface</td>
              <td>OS license</td>
            </tr>
            <tr>
              <td>QRVidea brand and SVG icons</td>
              <td>Navigation and actions</td>
              <td>Project-owned</td>
            </tr>
            <tr>
              <td>qr-code-styling</td>
              <td>Live QR rendering</td>
              <td>MIT</td>
            </tr>
            <tr>
              <td>Demo metrics and editorial copy</td>
              <td>Product presentation</td>
              <td>Project-owned</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from '@/intl/i18n';
import { useSolutionsCopy } from './solutions-copy';

const { t } = useI18n();
const copy = useSolutionsCopy();
const statusMessage = ref('');

const entries = computed(() => [
  {
    title: t('common_nav.solutions_plans'),
    description: t('account_upgrade.intro_1b'),
    route: '/solutions/plans'
  },
  {
    title: t('common_nav.solutions_guide'),
    description: t('home_page.readiness_qr_desc'),
    route: '/solutions/qr-guide'
  },
  {
    title: t('common_nav.solutions_acceptance'),
    description: t('home_page.readiness_device_note'),
    route: '/solutions/acceptance'
  },
  {
    title: t('common_nav.solutions_cases'),
    description: t('home_page.readiness_case_desc'),
    route: '/solutions/cases'
  },
  {
    title: t('common_nav.setting_video'),
    description: t('home_page.flow_step_content_desc'),
    route: '/secure/global-setting/video'
  },
  {
    title: t('nav_sidebar.custom_page'),
    description: t('home_page.quick_page_desc'),
    route: '/secure/custom-page'
  },
  {
    title: t('common_nav.user_center'),
    description: t('home_page.module_user_desc'),
    route: '/secure/sub-accounts'
  },
  {
    title: t('common_nav.solutions_acceptance'),
    description: t('plan_compare.section_subtitle'),
    route: '/solutions/acceptance'
  }
]);

const commands = computed(() => [
  {
    title: 'Local preview',
    code: 'pnpm install\npnpm run build:private\npnpm run preview:dist'
  },
  {
    title: 'Quality checks',
    code: 'npm run test:merchant-readiness\nnode scripts/qa-merchant-readiness.mjs'
  }
]);

async function copyText(value: string) {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    const input = document.createElement('textarea');
    input.value = value;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand('copy');
    input.remove();
    return copied;
  } catch {
    return false;
  }
}

async function copyCommand(command: { code: string }) {
  const copied = await copyText(command.code);
  statusMessage.value = copied
    ? copy.value.common.copied
    : copy.value.common.copyFailed;
}

function downloadManifest() {
  const manifest = {
    product: 'QRVidea Content Workspace',
    version: '0.0.60',
    generatedAt: new Date().toISOString(),
    entries: entries.value.map((entry) => ({
      title: entry.title,
      route: entry.route
    })),
    deliveryPages: [
      '/solutions/plans',
      '/solutions/cases',
      '/solutions/qr-guide',
      '/solutions/acceptance',
      '/solutions/resources',
      '/solutions/trial'
    ],
    commands: commands.value
  };
  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'qrvidea-delivery-manifest.json';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  statusMessage.value = copy.value.resources.manifestSuccess;
}
</script>

<style scoped lang="scss">
.resource-status {
  position: relative;
  z-index: 1;
  display: inline-flex;
  margin-top: 14px;
  padding: 7px 10px;
  border-radius: 8px;
  background: #F8FAFC;
  color: #115E59;
  font-size: 11px;
  font-weight: 650;
}

.resource-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.resource-command__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.resource-command__head h3 {
  margin-top: 0;
}

.resource-command__head button {
  padding: 5px 9px;
  border: 1px solid #E7F5F3;
  border-radius: 8px;
  background: #FFFFFF;
  color: #475569;
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}

.resource-command__head button:hover {
  border-color: #14B8A6;
  color: #0F766E;
}

@media (width <= 760px) {
  .resource-columns {
    grid-template-columns: 1fr;
  }
}
</style>
