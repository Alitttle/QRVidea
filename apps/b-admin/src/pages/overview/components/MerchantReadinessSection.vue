<template>
  <section
    id="merchant-readiness"
    class="merchant-readiness"
    aria-labelledby="merchant-readiness-title"
  >
    <header class="merchant-readiness__head">
      <div>
        <span class="merchant-readiness__kicker">
          {{ t('home_page.readiness_kicker') }}
        </span>
        <h2 id="merchant-readiness-title">
          {{ t('home_page.readiness_title') }}
        </h2>
        <p>{{ t('home_page.readiness_description') }}</p>
      </div>
      <span class="merchant-readiness__badge">
        {{ t('home_page.readiness_audience_title') }}
      </span>
    </header>

    <div class="merchant-audience-grid">
      <article
        v-for="(audience, index) in audiences"
        :key="audience.title"
        class="merchant-audience-card"
      >
        <span class="merchant-audience-card__index">
          {{ String(index + 1).padStart(2, '0') }}
        </span>
        <div>
          <h3>{{ audience.title }}</h3>
          <p>{{ audience.description }}</p>
        </div>
        <router-link :to="audience.route">
          {{ audience.action }}
          <span aria-hidden="true">↗</span>
        </router-link>
      </article>
    </div>
  </section>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const audiences = computed(() => [
  {
    title: t('home_page.readiness_aud1_title'),
    description: t('home_page.readiness_aud1_desc'),
    route: '/secure/video',
    action: t('home_page.module_video_title')
  },
  {
    title: t('home_page.readiness_aud2_title'),
    description: t('home_page.readiness_aud2_desc'),
    route: '/secure/custom-page',
    action: t('home_page.module_page_title')
  },
  {
    title: t('home_page.readiness_aud3_title'),
    description: t('home_page.readiness_aud3_desc'),
    route: '/secure/user-messages',
    action: t('home_page.quick_capture_title')
  }
]);
</script>

<style scoped lang="scss">
.merchant-readiness {
  scroll-margin-top: 80px;
}

.merchant-readiness__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 28px;
}

.merchant-readiness__head > div {
  max-width: 780px;
}

.merchant-readiness__kicker {
  color: #64748B;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.merchant-readiness__head h2 {
  margin: 10px 0 0;
  color: #172554;
  font-size: clamp(27px, 3vw, 40px);
  font-weight: 680;
  letter-spacing: -0.045em;
  line-height: 1.14;
}

.merchant-readiness__head p {
  max-width: 720px;
  margin: 12px 0 0;
  color: #64748B;
  font-size: 13px;
  line-height: 1.75;
}

.merchant-readiness__badge {
  flex: none;
  padding: 7px 12px;
  border: 1px solid #E2E8F0;
  border-radius: 999px;
  color: #475569;
  background: #FFFFFF;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.merchant-audience-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.merchant-audience-card {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
  min-height: 170px;
  padding: 22px;
  border: 1px solid #F1F5F9;
  border-radius: 14px;
  background: #FFFFFF;
  box-shadow: 0 7px 24px rgb(17 94 89 / 3.5%);
  transition:
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
    border-color 180ms ease,
    box-shadow 180ms ease;
}

.merchant-audience-card:hover {
  transform: translateY(-2px);
  border-color: #14B8A6;
  box-shadow: 0 13px 32px rgb(17 94 89 / 7%);
}

.merchant-audience-card__index {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 50%;
  color: #0F766E;
  background: #F8FAFC;
  font-size: 10px;
  font-weight: 750;
}

.merchant-audience-card h3 {
  margin: 0;
  color: #172554;
  font-size: 15px;
  font-weight: 620;
}

.merchant-audience-card p {
  margin: 8px 0 0;
  color: #64748B;
  font-size: 11.5px;
  line-height: 1.68;
}

.merchant-audience-card > a {
  grid-column: 2;
  align-self: end;
  margin-top: auto;
  color: #0F766E;
  font-size: 11px;
  font-weight: 650;
  text-decoration: none;
}

.merchant-audience-card > a:focus-visible {
  outline: 2px solid #172554;
  outline-offset: 2px;
}

@media (width <= 900px) {
  .merchant-audience-grid {
    grid-template-columns: 1fr;
  }
}

@media (width <= 640px) {
  .merchant-readiness__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .merchant-audience-card {
    transition: none;
  }
}
</style>
