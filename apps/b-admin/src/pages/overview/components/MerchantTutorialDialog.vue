<template>
  <plv-dialog
    v-model="visible"
    width="820px"
    class="merchant-tutorial-dialog"
    :title="t('home_page.tutorial_title')"
    @close="visible = false"
  >
    <div class="merchant-tutorial">
      <header class="merchant-tutorial__head">
        <span class="merchant-tutorial__eyebrow">
          {{ t('home_page.readiness_kicker') }}
        </span>
        <h3>{{ t('home_page.tutorial_title') }}</h3>
        <p>{{ t('home_page.tutorial_desc') }}</p>
      </header>

      <ol class="merchant-tutorial__steps">
        <li
          v-for="(step, index) in steps"
          :key="step.title"
          :class="{ 'is-available': step.available }"
        >
          <span class="merchant-tutorial__index">
            {{ String(index + 1).padStart(2, '0') }}
          </span>
          <div>
            <h4>{{ step.title }}</h4>
            <p>{{ step.description }}</p>
          </div>
          <button
            v-if="!hasUser && index === 0"
            type="button"
            @click="openLogin"
          >
            {{ step.action }}
            <span aria-hidden="true">→</span>
          </button>
          <router-link v-else :to="step.route" @click="visible = false">
            {{ step.action }}
            <span aria-hidden="true">→</span>
          </router-link>
        </li>
      </ol>

      <aside class="merchant-tutorial__review">
        <div>
          <span class="merchant-tutorial__eyebrow">
            {{ t('home_page.tutorial_review_title') }}
          </span>
          <p>{{ t('home_page.tutorial_review_desc') }}</p>
        </div>
        <div class="merchant-tutorial__review-grid">
          <article>
            <strong>01</strong>
            <span>{{ t('home_page.readiness_aud1_title') }}</span>
          </article>
          <article>
            <strong>02</strong>
            <span>{{ t('home_page.readiness_aud2_title') }}</span>
          </article>
          <article>
            <strong>03</strong>
            <span>{{ t('home_page.readiness_aud3_title') }}</span>
          </article>
        </div>
      </aside>
    </div>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { Dialog as PlvDialog } from '@polyv/polyv-ui/lib-admin';
import { useI18n } from '@/intl/i18n';
import { openAuthEntry } from '@/utils/auth-entry';

const props = defineProps<{
  value: boolean;
  hasUser: boolean;
}>();

const emit = defineEmits<{
  (event: 'input', value: boolean): void;
}>();

const { t } = useI18n();

const visible = computed({
  get: () => props.value,
  set: (value: boolean) => emit('input', value)
});

function openLogin() {
  visible.value = false;
  openAuthEntry('login');
}

const steps = computed(() => [
  {
    title: t('home_page.flow_step_content'),
    description: t('home_page.flow_step_content_desc'),
    action: props.hasUser
      ? t('home_page.flow_step_content_action')
      : t('common_nav.login'),
    route: props.hasUser ? '/secure/upload' : '/login',
    available: true
  },
  {
    title: t('home_page.flow_step_reach'),
    description: t('home_page.flow_step_reach_desc'),
    action: t('home_page.flow_step_reach_action'),
    route: '/secure/custom-page/create',
    available: props.hasUser
  },
  {
    title: t('home_page.flow_step_capture'),
    description: t('home_page.flow_step_capture_desc'),
    action: t('home_page.flow_step_capture_action'),
    route: '/secure/user-messages',
    available: props.hasUser
  },
  {
    title: t('home_page.flow_step_growth'),
    description: t('home_page.flow_step_growth_desc'),
    action: t('home_page.flow_step_growth_action'),
    route: '/secure/overview',
    available: props.hasUser
  }
]);
</script>

<style scoped lang="scss">
.merchant-tutorial {
  padding: 4px 2px 2px;
}

.merchant-tutorial__head h3 {
  margin: 10px 0 0;
  color: #172554;
  font-size: 25px;
  font-weight: 680;
  letter-spacing: -0.035em;
  line-height: 1.2;
}

.merchant-tutorial__head p {
  max-width: 660px;
  margin: 10px 0 0;
  color: #64748B;
  font-size: 13px;
  line-height: 1.7;
}

.merchant-tutorial__eyebrow {
  color: #0F766E;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.11em;
}

.merchant-tutorial__steps {
  display: grid;
  gap: 9px;
  margin: 22px 0 0;
  padding: 0;
  list-style: none;
}

.merchant-tutorial__steps li {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: center;
  padding: 14px;
  border: 1px solid #E7F5F3;
  border-radius: 11px;
  background: #FFFFFF;
}

.merchant-tutorial__steps li:not(.is-available) {
  background: #E7F5F3;
}

.merchant-tutorial__index {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 50%;
  color: #0F766E;
  background: #F8FAFC;
  font-size: 9px;
  font-weight: 750;
}

.merchant-tutorial__steps h4 {
  margin: 0;
  color: #172554;
  font-size: 14px;
  font-weight: 650;
}

.merchant-tutorial__steps p {
  margin: 4px 0 0;
  color: #64748B;
  font-size: 11px;
  line-height: 1.6;
}

.merchant-tutorial__steps a,
.merchant-tutorial__steps button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  background: #FFFFFF;
  color: #172554;
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 650;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.merchant-tutorial__steps a:hover,
.merchant-tutorial__steps button:hover {
  color: #0F766E;
  border-color: #14B8A6;
}

.merchant-tutorial__review {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 0.8fr);
  gap: 20px;
  margin-top: 18px;
  padding: 18px;
  border-radius: 12px;
  background: #F8FAFC;
}

.merchant-tutorial__review p {
  margin: 7px 0 0;
  color: #475569;
  font-size: 11px;
  line-height: 1.65;
}

.merchant-tutorial__review-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.merchant-tutorial__review-grid article {
  display: flex;
  min-height: 76px;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px;
  border: 1px solid #E7F5F3;
  border-radius: 9px;
  background: #FFFFFF;
}

.merchant-tutorial__review-grid strong {
  color: #0F766E;
  font-size: 9px;
}

.merchant-tutorial__review-grid span {
  color: #475569;
  font-size: 9.5px;
  line-height: 1.4;
}

@media (width <= 760px) {
  .merchant-tutorial__steps li {
    grid-template-columns: 34px minmax(0, 1fr);
  }

  .merchant-tutorial__steps a {
    grid-column: 2;
    width: max-content;
  }

  .merchant-tutorial__review {
    grid-template-columns: 1fr;
  }
}

@media (width <= 520px) {
  .merchant-tutorial__review-grid {
    grid-template-columns: 1fr;
  }

  .merchant-tutorial__review-grid article {
    min-height: 58px;
  }
}
</style>
