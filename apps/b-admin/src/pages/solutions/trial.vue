<template>
  <main class="solution-page">
    <section class="solution-hero trial-hero trial-visual-hero">
      <span class="solution-kicker">QRVidea</span>
      <h1>{{ t('plan_mx.trial_days_label', { d: 14 }) }}</h1>
      <p class="solution-hero__lead">{{ copy.trial.lead }}</p>
      <p class="solution-hero__note">{{ t('plan_mx.trial_pro_only_note') }}</p>
      <div class="trial-hero__badge"><strong>14</strong><span>{{ t('plan_mx.trial_days_unit') }}</span></div>
    </section>
    <section class="solution-section trial-layout">
      <article class="solution-card trial-includes">
        <h2>{{ copy.trial.includedTitle }}</h2>
        <ul>
          <li v-for="(item, index) in copy.trial.includedItems" :key="item">
            <span>{{ String(index + 1).padStart(2, '0') }}</span>{{ item }}
          </li>
        </ul>
        <div class="trial-includes__links">
          <router-link class="solution-button" to="/solutions/qr-guide">{{ copy.trial.demo }}</router-link>
          <router-link class="solution-button" to="/solutions/plans">{{ copy.common.viewPlans }}</router-link>
        </div>
      </article>
      <guest-access-panel v-if="isGuest" context="overview" compact />
      <article v-else class="solution-card">
        <h2>{{ t('common_nav.workspace') }}</h2>
        <p>{{ t('plan_mx.trial_next_step') }}</p>
        <router-link class="solution-button solution-button--primary" to="/secure/dashboard">{{ t('common_nav.workspace') }}</router-link>
      </article>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from '@/intl/i18n';
import { getStoredAuthToken } from '@/utils/auth-session';
import GuestAccessPanel from '@/components/guest-access-panel.vue';
import { useSolutionsCopy } from './solutions-copy';
const { t } = useI18n();
const copy = useSolutionsCopy();
const isGuest = computed(() => !getStoredAuthToken());
</script>

<style scoped lang="scss">
.trial-visual-hero {
  min-height: 340px;
  background:
    linear-gradient(
      90deg,
      rgb(255 255 255 / 97%) 0%,
      rgb(255 255 255 / 93%) 42%,
      rgb(255 255 255 / 62%) 68%,
      rgb(255 255 255 / 18%) 100%
    ),
    url('../../../public/images/trial-14-days-bg.jpg') 74% center / cover no-repeat;
}

.trial-visual-hero::after {
  display: none;
}

.trial-hero {
  padding-right: min(240px, 25%);
}

.trial-hero__badge {
  position: absolute;
  right: clamp(26px, 5vw, 60px);
  bottom: clamp(30px, 5vw, 60px);
  display: flex;
  width: 132px;
  height: 132px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  border: 1px solid rgb(15 118 110 / 17%);
  border-radius: 50%;
  background: rgb(255 255 255 / 74%);
  box-shadow: 0 20px 50px rgb(194 65 12 / 10%);
}

.trial-hero__badge strong {
  color: #0F766E;
  font-size: 48px;
  line-height: 1;
}

.trial-hero__badge span {
  margin-top: 6px;
  color: #64748B;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.15em;
}

.trial-layout {
  display: grid;
  grid-template-columns: minmax(280px, 0.75fr) minmax(0, 1.25fr);
  gap: 16px;
  align-items: start;
}

.trial-includes {
  position: sticky;
  top: 20px;
}

.trial-includes h2,
.trial-form-card h2 {
  margin: 12px 0 0;
  color: #172554;
  font-size: 27px;
  letter-spacing: -0.035em;
}

.trial-includes ul {
  display: grid;
  gap: 0;
  margin: 18px 0;
  padding: 0;
  list-style: none;
}

.trial-includes li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid #E7F5F3;
  color: #475569;
  font-size: 12px;
  line-height: 1.6;
}

.trial-includes li > span {
  color: #0F766E;
  font-size: 9px;
  font-weight: 750;
}

.trial-includes__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

@media (width <= 900px) {
  .trial-layout {
    grid-template-columns: 1fr;
  }

  .trial-includes {
    position: static;
  }
}

@media (width <= 640px) {
  .trial-visual-hero {
    min-height: 0;
    background:
      linear-gradient(
        90deg,
        rgb(255 255 255 / 96%),
        rgb(255 255 255 / 84%)
      ),
      url('../../../public/images/trial-14-days-bg.jpg') 72% center / cover no-repeat;
  }

  .trial-hero {
    padding-right: 20px;
  }

  .trial-hero__badge {
    position: relative;
    right: auto;
    bottom: auto;
    width: 104px;
    height: 104px;
    margin-top: 24px;
  }

  .trial-hero__badge strong {
    font-size: 38px;
  }

}
</style>
