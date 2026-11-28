<template>
  <main class="solution-page">
    <section class="solution-hero cases-hero">
      <span class="solution-kicker">{{ t('common_nav.solutions_cases') }}</span>
      <h1>{{ copy.cases.sectorsTitle }}</h1>
      <p class="solution-hero__lead">{{ copy.cases.sectorsLead }}</p>
      <div class="solution-actions">
        <router-link
          class="solution-button solution-button--primary"
          to="/secure/overview"
        >
          {{ t('common_nav.open_workspace') }}
        </router-link>
        <router-link class="solution-button" to="/solutions/demo/overview">
          {{ ui.experience }}
        </router-link>
      </div>
    </section>

    <section class="solution-section">
      <div
        class="industry-tabs"
        role="tablist"
        :aria-label="ui.picker"
        @keydown.left.prevent="move(-1)"
        @keydown.right.prevent="move(1)"
      >
        <button
          v-for="(item, index) in industries"
          :key="item.id"
          type="button"
          role="tab"
          class="industry-tab"
          :class="{ 'is-active': index === activeIndex }"
          :aria-selected="index === activeIndex ? 'true' : 'false'"
          :tabindex="index === activeIndex ? 0 : -1"
          @click="select(index)"
        >
          <span class="industry-tab__badge">{{ item.badge }}</span>
          <span class="industry-tab__name">{{ item.name }}</span>
        </button>
      </div>

      <p v-if="!active" class="industry-empty">{{ ui.empty }}</p>
      <article v-else class="industry-panel">
        <header class="industry-panel__head">
          <div>
            <h2>{{ active.name }}</h2>
            <p>{{ active.tagline }}</p>
          </div>
          <div class="industry-metrics">
            <div
              v-for="metric in active.metrics"
              :key="metric.label"
              class="industry-metric"
            >
              <strong>{{ metric.value }}</strong>
              <span>{{ metric.label }}</span>
            </div>
          </div>
        </header>

        <div class="industry-block">
          <h3 class="industry-block__title">{{ ui.usesTitle }}</h3>
          <div class="solution-grid solution-grid--3">
            <div
              v-for="use in active.uses"
              :key="use.title"
              class="solution-card industry-use"
            >
              <h4>{{ use.title }}</h4>
              <p>{{ use.desc }}</p>
            </div>
          </div>
        </div>

        <div class="industry-block">
          <h3 class="industry-block__title">{{ ui.storyTitle }}</h3>
          <div class="industry-story">
            <h4 class="industry-story__title">{{ active.story.title }}</h4>
            <div class="industry-story__row">
              <span>{{ ui.challenge }}</span>
              <p>{{ active.story.challenge }}</p>
            </div>
            <div class="industry-story__row">
              <span>{{ ui.action }}</span>
              <p>{{ active.story.action }}</p>
            </div>
            <div class="industry-story__row">
              <span>{{ ui.result }}</span>
              <p>{{ active.story.result }}</p>
            </div>
          </div>
        </div>

        <div class="industry-block">
          <button
            type="button"
            class="industry-faq"
            :aria-expanded="faqOpen ? 'true' : 'false'"
            @click="faqOpen = !faqOpen"
          >
            <span class="industry-faq__label">{{ ui.faqTitle }}</span>
            <span class="industry-faq__q">{{ active.faq.question }}</span>
            <span
              class="industry-faq__chevron"
              :class="{ 'is-open': faqOpen }"
              aria-hidden="true"
            >
              +
            </span>
          </button>
          <p v-show="faqOpen" class="industry-faq__a">
            {{ active.faq.answer }}
          </p>
        </div>
      </article>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.cases.timeline }}</h2>
        </div>
        <p>{{ t('home_page.tutorial_review_desc') }}</p>
      </header>
      <ol class="case-timeline">
        <li v-for="(step, index) in timeline" :key="step.title">
          <span>{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <strong>{{ step.title }}</strong>
            <p>{{ step.description }}</p>
          </div>
        </li>
      </ol>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { useSolutionsCopy } from './solutions-copy';
import { getIndustries, getIndustryUi } from './industry-cases';

const { t, currentLang } = useI18n();
const route = useRoute();
const router = useRouter();
const copy = useSolutionsCopy();

const industries = computed(() => getIndustries(currentLang.value));
const ui = computed(() => getIndustryUi(currentLang.value));
const activeIndex = ref(0);
const faqOpen = ref(false);

const active = computed(() => industries.value[activeIndex.value] || null);

function indexOfId(id: string): number {
  if (!id) return -1;
  return industries.value.findIndex((item) => item.id === id);
}

function select(index: number, sync = true): void {
  const item = industries.value[index];
  if (!item) return;
  activeIndex.value = index;
  faqOpen.value = false;
  if (sync && String(route.query.industry || '') !== item.id) {
    const nav = router.replace({
      query: { ...route.query, industry: item.id }
    });
    if (nav && typeof nav.catch === 'function') {
      nav.catch(() => undefined);
    }
  }
}

function focusTab(index: number): void {
  nextTick(() => {
    const tabs = document.querySelectorAll('.industry-tabs [role="tab"]');
    const el = tabs[index] as HTMLElement | undefined;
    if (el && typeof el.focus === 'function') el.focus();
  });
}

function move(delta: number): void {
  const total = industries.value.length;
  if (!total) return;
  const next = (activeIndex.value + delta + total) % total;
  select(next);
  focusTab(next);
}

onMounted(() => {
  const wanted =
    typeof route.query.industry === 'string' ? route.query.industry : '';
  const found = indexOfId(wanted);
  if (found >= 0) activeIndex.value = found;
});

watch(currentLang, () => {
  const keep = active.value ? active.value.id : '';
  const found = indexOfId(keep);
  if (found >= 0 && found !== activeIndex.value) activeIndex.value = found;
  else if (found < 0) activeIndex.value = 0;
});

const timeline = computed(() => [
  {
    title: t('home_page.flow_step_content'),
    description: t('home_page.flow_step_content_desc')
  },
  {
    title: t('home_page.flow_step_reach'),
    description: t('home_page.flow_step_reach_desc')
  },
  {
    title: t('home_page.flow_step_capture'),
    description: t('home_page.flow_step_capture_desc')
  },
  {
    title: t('home_page.flow_step_growth'),
    description: t('home_page.flow_step_growth_desc')
  }
]);
</script>

<style scoped lang="scss">
.cases-hero {
  min-height: 340px;
  background:
    linear-gradient(
      90deg,
      rgb(255 255 255 / 97%) 0%,
      rgb(255 255 255 / 93%) 42%,
      rgb(255 255 255 / 62%) 68%,
      rgb(255 255 255 / 18%) 100%
    ),
    url('../../../public/images/cases-industries-bg.jpg') 72% center / cover no-repeat;
}

.cases-hero::after {
  display: none;
}

.industry-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  background: #ffffff;
}

.industry-tab {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 9px 14px 9px 10px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  color: #475569;
  font-family: inherit;
  font-size: 13px;
  font-weight: 620;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.industry-tab:hover {
  background: #f8fafc;
  color: #172554;
}

.industry-tab:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.industry-tab.is-active {
  background: #172554;
  color: #ffffff;
}

.industry-tab__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 20px;
  padding: 0 5px;
  border-radius: 6px;
  background: #e7f5f3;
  color: #0f766e;
  font-size: 9.5px;
  font-weight: 750;
  letter-spacing: 0.04em;
}

.industry-tab.is-active .industry-tab__badge {
  background: rgb(255 255 255 / 16%);
  color: #ffffff;
}

.industry-empty {
  margin-top: 18px;
  color: #64748b;
  font-size: 13px;
}

.industry-panel {
  margin-top: 16px;
  padding: 22px;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  background: #ffffff;
}

.industry-panel__head {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: 20px;
  align-items: center;
  padding-bottom: 18px;
  border-bottom: 1px solid #e7f5f3;
}

.industry-panel__head h2 {
  margin: 0;
  color: #172554;
  font-size: clamp(22px, 2.4vw, 30px);
  letter-spacing: -0.035em;
}

.industry-panel__head p {
  margin: 8px 0 0;
  max-width: 62ch;
  color: #475569;
  font-size: 13.5px;
  line-height: 1.75;
}

.industry-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.industry-metric {
  padding: 14px;
  border-radius: 13px;
  background: #f8fafc;
}

.industry-metric strong {
  display: block;
  color: #c2410c;
  font-size: 21px;
  font-weight: 720;
  letter-spacing: -0.03em;
}

.industry-metric span {
  display: block;
  margin-top: 5px;
  color: #64748b;
  font-size: 10.5px;
  line-height: 1.5;
}

.industry-block {
  margin-top: 20px;
}

.industry-block__title {
  margin: 0 0 10px;
  color: #0f766e;
  font-size: 11px;
  font-weight: 720;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.industry-use h4 {
  margin: 0 0 6px;
  color: #172554;
  font-size: 14px;
  font-weight: 660;
}

.industry-use p {
  margin: 0;
  color: #475569;
  font-size: 12.5px;
  line-height: 1.8;
}

.industry-story {
  padding: 18px 20px;
  border-radius: 15px;
  background: #fff7ed;
}

.industry-story__title {
  margin: 0 0 14px;
  color: #172554;
  font-size: 15px;
  font-weight: 680;
}

.industry-story__row {
  display: grid;
  grid-template-columns: 116px minmax(0, 1fr);
  gap: 16px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgb(194 65 12 / 14%);
}

.industry-story__row:first-of-type {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}

.industry-story__row span {
  color: #c2410c;
  font-size: 11px;
  font-weight: 720;
  letter-spacing: 0.02em;
}

.industry-story__row p {
  margin: 0;
  color: #475569;
  font-size: 13px;
  line-height: 1.8;
}

.industry-faq {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 13px 16px;
  border: 1px solid #e2e8f0;
  border-radius: 13px;
  background: #ffffff;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background-color 160ms ease;
}

.industry-faq:hover {
  border-color: #0f766e;
  background: #f8fafc;
}

.industry-faq:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.industry-faq__label {
  flex: 0 0 auto;
  padding: 3px 8px;
  border-radius: 6px;
  background: #e7f5f3;
  color: #0f766e;
  font-size: 10px;
  font-weight: 720;
}

.industry-faq__q {
  flex: 1 1 auto;
  color: #172554;
  font-size: 13.5px;
  font-weight: 620;
}

.industry-faq__chevron {
  flex: 0 0 auto;
  color: #0f766e;
  font-size: 18px;
  font-weight: 600;
  line-height: 1;
  transition: transform 180ms ease;
}

.industry-faq__chevron.is-open {
  transform: rotate(45deg);
}

.industry-faq__a {
  margin: 12px 2px 0;
  color: #475569;
  font-size: 13px;
  line-height: 1.85;
}

.case-timeline {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.case-timeline li {
  display: flex;
  gap: 16px;
  padding: 18px 20px;
  border: 1px solid #e7f5f3;
  border-radius: 15px;
  background: #ffffff;
}

.case-timeline li > span {
  display: inline-flex;
  width: 30px;
  height: 30px;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border-radius: 9px;
  background: #f8fafc;
  color: #0f766e;
  font-size: 10px;
  font-weight: 750;
}

.case-timeline strong {
  color: #172554;
  font-size: 14px;
}

.case-timeline p {
  margin: 5px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.65;
}

@media (width <= 960px) {
  .industry-panel__head {
    grid-template-columns: 1fr;
  }
}

@media (width <= 640px) {
  .cases-hero {
    min-height: 0;
    background:
      linear-gradient(
        90deg,
        rgb(255 255 255 / 96%),
        rgb(255 255 255 / 84%)
      ),
      url('../../../public/images/cases-industries-bg.jpg') center / cover no-repeat;
  }

  .industry-panel {
    padding: 16px;
  }

  .industry-metrics {
    grid-template-columns: 1fr;
  }

  .industry-story__row {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .industry-faq {
    flex-wrap: wrap;
  }
}
</style>
