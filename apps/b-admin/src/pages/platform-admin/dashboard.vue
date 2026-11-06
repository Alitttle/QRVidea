<template>
  <section class="platform-dashboard">
    <header class="platform-page-head">
      <div>
        <span>PLATFORM OVERVIEW</span>
        <h1>平台概览</h1>
        <p>查看平台账号、内容资产和风险状态，并进入视频审核工作台。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '刷新中…' : '刷新数据' }}
      </button>
    </header>

    <div v-if="errorText" class="platform-error" role="alert">
      {{ errorText }}
    </div>

    <div class="platform-kpis">
      <article
        v-for="(card, index) in topCards"
        :key="card.title"
        :class="`platform-kpi platform-kpi--${index + 1}`"
      >
        <span>{{ card.title }}</span>
        <strong>{{ card.value }}</strong>
        <small>{{ card.subtitle }}</small>
      </article>
    </div>

    <div class="platform-dashboard__grid">
      <article class="platform-panel">
        <header>
          <div>
            <span>GOVERNANCE</span>
            <h2>内容治理能力</h2>
          </div>
          <router-link to="/platform-admin/video-review">进入审核</router-link>
        </header>
        <div class="platform-capabilities">
          <div
            v-for="item in capabilityItems"
            :key="item.title"
            class="platform-capability"
          >
            <div>
              <strong>{{ item.title }}</strong>
              <small>{{ item.label }}</small>
            </div>
            <span>{{ item.value }}</span>
          </div>
        </div>
      </article>

      <article class="platform-panel platform-panel--risk">
        <header>
          <div>
            <span>RISK SIGNALS</span>
            <h2>需关注的账号</h2>
          </div>
          <span class="platform-risk-count">{{ riskSignals.length }}</span>
        </header>
        <div v-if="riskSignals.length" class="platform-risk-list">
          <div v-for="signal in riskSignals" :key="signal.title">
            <strong>{{ signal.title }}</strong>
            <p>{{ signal.desc }}</p>
          </div>
        </div>
        <div v-else class="platform-empty">
          当前没有需要关注的账号
        </div>
      </article>
    </div>
  </section>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import { getPlatformDashboardApi } from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

type DashboardCard = {
  title: string;
  value: string | number;
  subtitle?: string;
};

type CapabilityItem = {
  title: string;
  value: string | number;
  label: string;
};

type RiskSignal = {
  title: string;
  desc: string;
};

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const dashboard = ref<Record<string, any>>({});
const topCards = computed<DashboardCard[]>(
  () => dashboard.value.topCards || []
);
const capabilityItems = computed<CapabilityItem[]>(
  () => dashboard.value.capabilityItems || []
);
const riskSignals = computed<RiskSignal[]>(
  () => dashboard.value.riskSignalCards || []
);

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    dashboard.value = await getPlatformDashboardApi();
  } catch (error) {
    const message = error instanceof Error ? error.message : '平台数据加载失败';
    if (message.includes('重新登录') || message.includes('登录')) {
      clearSuperAdminSession();
      await router.replace('/platform-admin/login');
      return;
    }
    errorText.value = message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<style scoped lang="scss">
.platform-dashboard {
  max-width: 1440px;
  margin: 0 auto;
}

.platform-page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.platform-page-head span,
.platform-panel header span {
  color: #0f766e;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.13em;
}

.platform-page-head h1 {
  margin: 8px 0 0;
  color: #172554;
  font-size: clamp(30px, 3vw, 44px);
  font-weight: 720;
  letter-spacing: -0.045em;
}

.platform-page-head p {
  margin: 9px 0 0;
  color: #64748b;
  font-size: 12px;
}

.platform-page-head button {
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid #99f6e4;
  border-radius: 10px;
  background: #fff;
  color: #0f766e;
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.platform-error {
  margin-top: 16px;
  padding: 11px 13px;
  border: 1px solid #fed7aa;
  border-radius: 10px;
  background: #fff7ed;
  color: #c2410c;
  font-size: 11px;
}

.platform-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 22px;
}

.platform-kpi {
  position: relative;
  display: flex;
  min-height: 150px;
  overflow: hidden;
  flex-direction: column;
  justify-content: flex-end;
  padding: 20px;
  border: 1px solid #e7f5f3;
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 12px 36px rgb(17 94 89 / 5%);
}

.platform-kpi::after {
  position: absolute;
  top: -28px;
  right: -24px;
  width: 110px;
  height: 110px;
  border-radius: 32px;
  background: rgb(20 184 166 / 8%);
  content: '';
  transform: rotate(18deg);
}

.platform-kpi > span {
  color: #64748b;
  font-size: 10px;
}

.platform-kpi strong {
  margin-top: 9px;
  color: #172554;
  font-size: 32px;
  font-weight: 720;
  letter-spacing: -0.04em;
}

.platform-kpi small {
  margin-top: 5px;
  color: #94a3b8;
  font-size: 9px;
}

.platform-kpi--2 strong {
  color: #0f766e;
}

.platform-kpi--3 strong {
  color: #c2410c;
}

.platform-dashboard__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.65fr);
  gap: 14px;
  margin-top: 14px;
}

.platform-panel {
  padding: 20px;
  border: 1px solid #e7f5f3;
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 12px 36px rgb(17 94 89 / 4%);
}

.platform-panel header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.platform-panel h2 {
  margin: 6px 0 0;
  color: #172554;
  font-size: 17px;
  font-weight: 680;
}

.platform-panel header a {
  color: #0f766e;
  font-size: 10px;
  font-weight: 650;
  text-decoration: none;
}

.platform-capabilities {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  margin-top: 18px;
}

.platform-capability {
  display: flex;
  min-height: 74px;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 14px;
  border: 1px solid #eef5f3;
  border-radius: 12px;
  background: #f9fcfb;
}

.platform-capability div {
  display: grid;
  gap: 4px;
}

.platform-capability strong {
  color: #334155;
  font-size: 11px;
  font-weight: 650;
}

.platform-capability small {
  color: #94a3b8;
  font-size: 9px;
}

.platform-capability > span {
  color: #0f766e;
  font-size: 20px;
  font-weight: 720;
}

.platform-risk-count {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border-radius: 9px;
  background: #fff1e7;
  color: #c2410c !important;
  font-size: 11px !important;
}

.platform-risk-list {
  display: grid;
  gap: 8px;
  margin-top: 18px;
}

.platform-risk-list > div {
  padding: 11px 12px;
  border-left: 3px solid #f97316;
  border-radius: 0 10px 10px 0;
  background: #fff8f3;
}

.platform-risk-list strong {
  color: #7c2d12;
  font-size: 10px;
}

.platform-risk-list p {
  margin: 5px 0 0;
  color: #9a3412;
  font-size: 9.5px;
  line-height: 1.55;
}

.platform-empty {
  display: grid;
  min-height: 160px;
  place-items: center;
  color: #94a3b8;
  font-size: 11px;
}

@media (width <= 1100px) {
  .platform-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .platform-dashboard__grid {
    grid-template-columns: 1fr;
  }
}

@media (width <= 600px) {
  .platform-page-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .platform-kpis,
  .platform-capabilities {
    grid-template-columns: 1fr;
  }

  .platform-kpi {
    min-height: 126px;
  }
}
</style>
