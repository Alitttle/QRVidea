<template>
  <main class="solution-page">
    <section class="solution-hero">
      <span class="solution-kicker">{{ t('common_nav.solutions_guide') }}</span>
      <h1>{{ t('home_page.readiness_qr_title') }}</h1>
      <p class="solution-hero__lead">{{ copy.guide.lead }}</p>
      <div class="solution-actions">
        <router-link
          v-if="trialAccess.allowed"
          class="solution-button solution-button--primary"
          to="/solutions/trial"
        >
          {{ copy.common.startTrial }}
        </router-link>
        <router-link class="solution-button" to="/solutions/cases">
          {{ t('common_nav.solutions_cases') }}
        </router-link>
      </div>
    </section>

    <section class="solution-section guide-main">
      <article class="solution-card guide-qr-card">
        <div
          ref="qrHost"
          class="guide-qr"
          role="img"
          :aria-label="copy.guide.qrTitle"
        ></div>
        <span class="solution-card__index">QR</span>
        <h2>{{ copy.guide.qrTitle }}</h2>
        <p>{{ copy.guide.qrLead }}</p>
        <p v-if="isLocalAddress" class="solution-note guide-local-note">
          {{ copy.guide.localNote }}
        </p>
        <div class="solution-actions">
          <button
            type="button"
            class="solution-button solution-button--primary"
            @click="downloadQr"
          >
            {{ copy.common.download }} PNG
          </button>
          <button type="button" class="solution-button" @click="copyLink">
            {{ copyStatus || copy.common.copied }}
          </button>
        </div>
        <code class="guide-url">{{ qrUrl }}</code>
      </article>

      <article class="solution-card">
        <span class="solution-card__index">01</span>
        <h2>{{ copy.guide.deviceTitle }}</h2>
        <p>{{ copy.guide.deviceLead }}</p>
        <ul class="device-list">
          <li v-for="item in deviceChecks" :key="item.label">
            <span>{{ item.label }}</span>
            <strong :class="{ 'is-off': !item.pass }">
              {{ item.pass ? copy.guide.devicePass : copy.guide.devicePending }}
            </strong>
          </li>
        </ul>
        <button type="button" class="solution-button" @click="runDeviceCheck">
          {{ copy.guide.checkAgain }}
        </button>
      </article>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.guide.stepsTitle }}</h2>
        </div>
        <p>{{ t('home_page.tutorial_desc') }}</p>
      </header>
      <ol class="guide-steps">
        <li v-for="(step, index) in steps" :key="step.title">
          <span>{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <strong>{{ step.title }}</strong>
            <p>{{ step.description }}</p>
          </div>
        </li>
      </ol>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.guide.faqTitle }}</h2>
        </div>
      </header>
      <div class="guide-faq">
        <details
          v-for="faq in copy.guide.faqs"
          :key="faq.question"
          class="solution-card"
        >
          <summary>{{ faq.question }}</summary>
          <p>{{ faq.answer }}</p>
        </details>
      </div>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import QRCodeStyling from 'qr-code-styling';
import { useI18n } from '@/intl/i18n';
import { useSolutionsCopy } from './solutions-copy';
import { useUserInfoStore } from '@/store/user-info';
import { resolveTrialAccess } from '@/utils/trial-access';

const { t } = useI18n();
const userInfoStore = useUserInfoStore();
const trialAccess = computed(() =>
  resolveTrialAccess(userInfoStore.userInfo?.packageType)
);
const copy = useSolutionsCopy();
const qrHost = ref<HTMLElement | null>(null);
const qrUrl = ref('');
const copyStatus = ref('');
const isLocalAddress = computed(() => {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'].includes(
    window.location.hostname
  );
});
const deviceChecks = ref<Array<{ label: string; pass: boolean }>>([]);
let qrCode: QRCodeStyling | null = null;

const steps = computed(() => [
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

function resolveQrUrl() {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}#/solutions/qr-guide`;
}

function renderQrCode() {
  if (!qrHost.value || !qrUrl.value) return;
  const options = {
    width: 220,
    height: 220,
    margin: 10,
    data: qrUrl.value,
    qrOptions: { errorCorrectionLevel: 'M' as const },
    dotsOptions: { color: '#172554', type: 'rounded' as const },
    cornersSquareOptions: {
      color: '#172554',
      type: 'extra-rounded' as const
    },
    cornersDotOptions: { color: '#0F766E', type: 'dot' as const },
    backgroundOptions: { color: '#ffffff' }
  };
  if (!qrCode) {
    qrCode = new QRCodeStyling(options);
    qrCode.append(qrHost.value);
    return;
  }
  qrCode.update(options);
}

function runDeviceCheck() {
  const video = document.createElement('video');
  const supportsMp4 = Boolean(
    video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"')
  );
  deviceChecks.value = [
    { label: 'HTML5 MP4', pass: supportsMp4 },
    { label: 'Fullscreen API', pass: Boolean(document.fullscreenEnabled) },
    { label: 'Touch input', pass: navigator.maxTouchPoints > 0 },
    { label: 'Network Information', pass: 'connection' in navigator },
    { label: 'Clipboard', pass: Boolean(navigator.clipboard) }
  ];
}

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

async function copyLink() {
  const copied = await copyText(qrUrl.value);
  copyStatus.value = copied
    ? copy.value.common.copied
    : copy.value.common.copyFailed;
  window.setTimeout(() => {
    copyStatus.value = '';
  }, 1800);
}

async function downloadQr() {
  await qrCode?.download({
    name: 'qrveo-qr-tutorial',
    extension: 'png'
  });
}

onMounted(async () => {
  qrUrl.value = resolveQrUrl();
  await nextTick();
  renderQrCode();
  runDeviceCheck();
});
</script>

<style scoped lang="scss">
.guide-main {
  display: grid;
  grid-template-columns: minmax(300px, 0.9fr) minmax(0, 1.1fr);
  gap: 14px;
}

.guide-main h2 {
  margin-top: 14px;
  color: #172554;
  font-size: 26px;
  letter-spacing: -0.035em;
}

.guide-main p {
  font-size: 13px;
}

.guide-qr-card {
  text-align: center;
}

.guide-qr {
  display: inline-flex;
  min-width: 238px;
  min-height: 238px;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
  padding: 9px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background: #FFFFFF;
}

.guide-qr-card .solution-card__index {
  margin-left: auto;
  margin-right: auto;
}

.guide-qr-card .solution-actions {
  justify-content: center;
}

.guide-local-note {
  text-align: left;
}

.guide-url {
  display: block;
  overflow: hidden;
  margin-top: 16px;
  color: #64748B;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-list {
  display: grid;
  gap: 0;
  margin: 18px 0;
  padding: 0;
  list-style: none;
}

.device-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid #E7F5F3;
  color: #475569;
  font-size: 12px;
}

.device-list strong {
  color: #115E59;
  font-size: 11px;
}

.device-list strong.is-off {
  color: #C2410C;
}

.guide-steps {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.guide-steps li {
  display: flex;
  gap: 15px;
  padding: 20px;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background: #FFFFFF;
}

.guide-steps li > span {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border-radius: 9px;
  background: #E7F5F3;
  color: #0F766E;
  font-size: 10px;
  font-weight: 750;
}

.guide-steps strong {
  color: #172554;
  font-size: 15px;
}

.guide-steps p {
  margin: 7px 0 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.7;
}

.guide-faq {
  display: grid;
  gap: 10px;
}

.guide-faq details {
  cursor: pointer;
}

.guide-faq summary {
  color: #172554;
  font-size: 14px;
  font-weight: 650;
}

.guide-faq p {
  margin-top: 12px;
}

@media (width <= 800px) {
  .guide-main,
  .guide-steps {
    grid-template-columns: 1fr;
  }
}
</style>
