<template>
  <main class="solution-page">
    <section class="solution-hero">
      <span class="solution-kicker">
        {{ t('common_nav.solutions_acceptance') }}
      </span>
      <h1>{{ t('common_nav.solutions_acceptance') }}</h1>
      <p class="solution-hero__lead">{{ copy.acceptance.lead }}</p>
      <div class="solution-actions">
        <button
          type="button"
          class="solution-button solution-button--primary"
          @click="exportEvidence"
        >
          {{ copy.acceptance.export }}
        </button>
        <button type="button" class="solution-button" @click="printPage">
          {{ copy.acceptance.print }}
        </button>
        <button type="button" class="solution-button" @click="resetChecks">
          {{ copy.acceptance.reset }}
        </button>
      </div>
    </section>

    <section class="solution-section acceptance-summary">
      <div class="solution-card">
        <div class="acceptance-summary__head">
          <div>
            <span class="solution-kicker">
              {{ copy.acceptance.progressTitle }}
            </span>
            <h2>{{ completedCount }} / {{ totalCount }}</h2>
          </div>
          <span
            class="acceptance-status"
            :class="{ 'is-complete': completedCount === totalCount }"
          >
            {{
              completedCount === totalCount
                ? copy.acceptance.complete
                : copy.acceptance.pending
            }}
          </span>
        </div>
        <div class="solution-progress">
          <i :style="{ width: `${progressPercent}%` }"></i>
        </div>
        <p v-if="statusMessage" class="acceptance-message" role="status">
          {{ statusMessage }}
        </p>
      </div>

      <div class="solution-card">
        <span class="solution-kicker">{{ copy.acceptance.autoTitle }}</span>
        <h2>{{ environment.browser }}</h2>
        <p>{{ copy.acceptance.autoLead }}</p>
        <dl class="environment-grid">
          <div>
            <dt>Viewport</dt>
            <dd>{{ environment.viewport }}</dd>
          </div>
          <div>
            <dt>Origin</dt>
            <dd>{{ environment.origin }}</dd>
          </div>
          <div>
            <dt>MP4</dt>
            <dd>{{ environment.mp4 ? '✓' : '—' }}</dd>
          </div>
          <div>
            <dt>Online</dt>
            <dd>{{ environment.online ? '✓' : '—' }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="solution-section">
      <div class="solution-grid solution-grid--2">
        <article
          v-for="(stage, stageIndex) in copy.acceptance.stages"
          :key="stage.title"
          class="solution-card acceptance-stage"
        >
          <header>
            <span class="solution-card__index">
              {{ String(stageIndex + 1).padStart(2, '0') }}
            </span>
            <h2>{{ stage.title }}</h2>
          </header>
          <label
            v-for="(check, checkIndex) in stage.checks"
            :key="check"
            class="solution-check"
          >
            <input
              v-model="checked[`${stageIndex}-${checkIndex}`]"
              type="checkbox"
            />
            <span>{{ check }}</span>
          </label>
          <div class="acceptance-stage__state">
            {{ stageCompleted(stageIndex) }} / {{ stage.checks.length }}
          </div>
        </article>
      </div>
    </section>

    <section class="solution-section">
      <div class="solution-note">
        {{ t('home_page.readiness_device_note') }}
      </div>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from '@/intl/i18n';
import { useSolutionsCopy } from './solutions-copy';

const STORAGE_KEY = 'qrveo-delivery-acceptance-v1';
const { t } = useI18n();
const copy = useSolutionsCopy();
const checked = reactive<Record<string, boolean>>(
  Object.fromEntries(
    copy.value.acceptance.stages.flatMap((stage, stageIndex) =>
      stage.checks.map((_check, checkIndex) => [
        `${stageIndex}-${checkIndex}`,
        false
      ])
    )
  )
);
const statusMessage = ref('');
const environment = reactive({
  browser: '—',
  viewport: '—',
  origin: '—',
  mp4: false,
  online: true
});

const totalCount = computed(() =>
  copy.value.acceptance.stages.reduce(
    (total, stage) => total + stage.checks.length,
    0
  )
);

const completedCount = computed(
  () => Object.values(checked).filter(Boolean).length
);

const progressPercent = computed(() =>
  totalCount.value
    ? Math.round((completedCount.value / totalCount.value) * 100)
    : 0
);

function stageCompleted(stageIndex: number) {
  const stage = copy.value.acceptance.stages[stageIndex];
  if (!stage) return 0;
  return stage.checks.filter(
    (_check, checkIndex) => checked[`${stageIndex}-${checkIndex}`]
  ).length;
}

function loadChecks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw);
    Object.keys(stored).forEach((key) => {
      if (key in checked) {
        checked[key] = Boolean(stored[key]);
      }
    });
  } catch {
    // Invalid local evidence must not block the acceptance page.
  }
}

function persistChecks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...checked }));
  } catch {
    // Private browsing can reject storage while the page remains usable.
  }
}

function exportEvidence() {
  const payload = {
    schema: 1,
    kind: 'qrveo-delivery-acceptance',
    generatedAt: new Date().toISOString(),
    progress: {
      completed: completedCount.value,
      total: totalCount.value
    },
    environment: { ...environment },
    stages: copy.value.acceptance.stages.map((stage, stageIndex) => ({
      title: stage.title,
      checks: stage.checks.map((label, checkIndex) => ({
        label,
        checked: Boolean(checked[`${stageIndex}-${checkIndex}`])
      }))
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `qrvidea-acceptance-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  statusMessage.value = copy.value.acceptance.exported;
}

function printPage() {
  window.print();
}

function resetChecks() {
  if (!window.confirm(copy.value.acceptance.resetConfirm)) return;
  Object.keys(checked).forEach((key) => {
    checked[key] = false;
  });
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is optional on this page.
  }
  statusMessage.value = '';
}

function detectEnvironment() {
  const video = document.createElement('video');
  environment.browser =
    navigator.userAgent.match(/(Chrome|Safari|Firefox|Edg)\/[\d.]+/)?.[0] ||
    navigator.userAgent.slice(0, 36);
  environment.viewport = `${window.innerWidth} × ${window.innerHeight}`;
  environment.origin = window.location.origin;
  environment.mp4 = Boolean(
    video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"')
  );
  environment.online = navigator.onLine;
}

watch(checked, persistChecks, { deep: true });

onMounted(() => {
  loadChecks();
  detectEnvironment();
});
</script>

<style scoped lang="scss">
.acceptance-summary {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr);
  gap: 14px;
}

.acceptance-summary__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}

.acceptance-summary h2 {
  margin: 10px 0 14px;
  color: #172554;
  font-size: 38px;
}

.acceptance-status {
  display: inline-flex;
  padding: 6px 10px;
  border-radius: 999px;
  background: #FFF7ED;
  color: #C2410C;
  font-size: 10px;
  font-weight: 700;
}

.acceptance-status.is-complete {
  background: #F8FAFC;
  color: #115E59;
}

.acceptance-message {
  color: #115E59 !important;
  font-weight: 620;
}

.environment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  margin: 18px 0 0;
}

.environment-grid div {
  min-width: 0;
  padding: 12px;
  border-radius: 11px;
  background: #F8FAFC;
}

.environment-grid dt {
  color: #64748B;
  font-size: 9px;
}

.environment-grid dd {
  overflow: hidden;
  margin: 5px 0 0;
  color: #172554;
  font-size: 10.5px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.acceptance-stage header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.acceptance-stage h2 {
  margin: 0;
  font-size: 18px;
}

.acceptance-stage__state {
  margin-top: 14px;
  color: #64748B;
  font-size: 10px;
  text-align: right;
}

@media (width <= 820px) {
  .acceptance-summary {
    grid-template-columns: 1fr;
  }
}
</style>
