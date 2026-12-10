<template>
  <section class="pa-page">
    <header class="pa-head">
      <div>
        <span class="pa-head__eyebrow">RISK & AUDIT</span>
        <h1>风险与告警</h1>
        <p>跟踪容量、流量、到期和高风险账号，并维护平台审计告警处理状态。</p>
      </div>
      <button class="pa-btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '检测中…' : '刷新风险' }}
      </button>
    </header>

    <div v-if="errorText" class="pa-error">{{ errorText }}</div>

    <div class="pa-kpis">
      <article class="pa-kpi">
        <span>健康账号</span>
        <strong>{{ distribution.good || 0 }}</strong>
        <small>资源状态正常</small>
      </article>
      <article class="pa-kpi">
        <span>需关注</span>
        <strong>{{ distribution.warn || 0 }}</strong>
        <small>容量、流量或到期预警</small>
      </article>
      <article class="pa-kpi">
        <span>高风险</span>
        <strong>{{ distribution.bad || 0 }}</strong>
        <small>需要优先跟进</small>
      </article>
      <article class="pa-kpi">
        <span>未处理告警</span>
        <strong>{{ pendingAlerts }}</strong>
        <small>平台审计待办</small>
      </article>
    </div>

    <article class="pa-panel">
      <div class="pa-toolbar">
        <div class="pa-toolbar__tabs">
          <button
            type="button"
            :class="{ 'is-active': activeTab === 'signals' }"
            @click="activeTab = 'signals'"
          >
            风险账号
          </button>
          <button
            type="button"
            :class="{ 'is-active': activeTab === 'alerts' }"
            @click="activeTab = 'alerts'"
          >
            审计告警
          </button>
        </div>
      </div>

      <div v-if="loading" class="pa-empty">正在计算结果并加载告警…</div>
      <div
        v-else-if="activeTab === 'signals' && !riskSignals.length"
        class="pa-empty"
      >
        当前没有风险账号
      </div>
      <div v-else-if="activeTab === 'alerts' && !alerts.length" class="pa-empty">
        当前没有审计告警
      </div>
      <div v-else class="pa-table-wrap">
        <table v-if="activeTab === 'signals'" class="pa-table" role="table">
          <thead>
            <tr>
              <th>账号</th>
              <th>风险等级</th>
              <th>容量使用</th>
              <th>到期情况</th>
              <th>处理建议</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="signal in riskSignals" :key="signal.userid">
              <td>
                <strong>{{ signal.company || signal.userid }}</strong>
                <small>{{ signal.userid }}</small>
              </td>
              <td data-label="风险等级">
                <span class="pa-pill" :class="riskClass(signal.health)">
                  {{ riskLabel(signal.health) }}
                </span>
              </td>
              <td data-label="容量使用">{{ signal.storageUsagePercent ?? '--' }}%</td>
              <td data-label="到期情况">
                {{
                  signal.isExpired
                    ? '已过期'
                    : signal.daysUntilExpire == null
                      ? '长期'
                      : `${signal.daysUntilExpire} 天`
                }}
              </td>
              <td data-label="处理建议">{{ signal.advice || '建议联系客户核查' }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="pa-table" role="table">
          <thead>
            <tr>
              <th>告警</th>
              <th>账号</th>
              <th>级别</th>
              <th>触发原因</th>
              <th>建议动作</th>
              <th>处理状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="alert in alerts" :key="alert.id">
              <td>
                <strong>{{ alert.title }}</strong>
                <small>{{ formatDate(alert.updatedAt) }}</small>
              </td>
              <td data-label="账号">{{ alert.userid }}</td>
              <td data-label="级别">
                <span class="pa-pill" :class="alertLevelClass(alert.level)">
                  {{ alertLevelLabel(alert.level) }}
                </span>
              </td>
              <td data-label="触发原因">{{ alert.reason || '--' }}</td>
              <td data-label="建议动作">{{ alert.action || '--' }}</td>
              <td data-label="处理状态">
                <select
                  class="pa-filter"
                  :value="alert.status"
                  @change="changeAlertStatus(alert, $event)"
                >
                  <option value="pending">待处理</option>
                  <option value="following">跟进中</option>
                  <option value="resolved">已解决</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  </section>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import {
  getPlatformAuditAlertsApi,
  getPlatformHealthApi,
  getPlatformRiskSignalsApi,
  updatePlatformAuditAlertStatusApi
} from '@/apis/super-admin';
import { clearSuperAdminSession } from '@/utils/super-admin-auth';

const router = useRouter();
const loading = ref(false);
const errorText = ref('');
const activeTab = ref<'signals' | 'alerts'>('signals');
const distribution = ref<Record<string, number>>({});
const riskSignals = ref<Array<Record<string, any>>>([]);
const alerts = ref<Array<Record<string, any>>>([]);
const pendingAlerts = computed(
  () => alerts.value.filter((item) => item.status !== 'resolved').length
);

function riskLabel(value: string): string {
  if (value === 'bad') return '高风险';
  if (value === 'warn') return '需关注';
  return '健康';
}

function riskClass(value: string): string {
  if (value === 'bad') return 'pa-pill--bad';
  if (value === 'warn') return 'pa-pill--warn';
  return 'pa-pill--good';
}

function alertLevelLabel(value: string): string {
  if (value === 'high') return '高';
  if (value === 'medium') return '中';
  return '低';
}

function alertLevelClass(value: string): string {
  if (value === 'high') return 'pa-pill--bad';
  if (value === 'medium') return 'pa-pill--warn';
  return 'pa-pill--active';
}

function formatDate(value: string | number | null): string {
  if (!value) return '--';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '--'
    : date.toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const [health, risk, audit] = await Promise.all([
      getPlatformHealthApi(),
      getPlatformRiskSignalsApi(1, 100),
      getPlatformAuditAlertsApi(1, 100)
    ]);
    distribution.value = health.distribution || {};
    riskSignals.value = risk.list || [];
    alerts.value = audit.list || [];
  } catch (error) {
    const message = error instanceof Error ? error.message : '风险数据加载失败';
    if (message.includes('登录') || message.includes('认证')) {
      clearSuperAdminSession();
      await router.replace('/platform-admin/login');
      return;
    }
    errorText.value = message;
  } finally {
    loading.value = false;
  }
}

async function changeAlertStatus(
  alert: Record<string, any>,
  event: Event
) {
  const select = event.target as HTMLSelectElement;
  const previous = alert.status;
  alert.status = select.value;
  try {
    await updatePlatformAuditAlertStatusApi(
      Number(alert.id),
      String(select.value)
    );
  } catch (error) {
    alert.status = previous;
    errorText.value =
      error instanceof Error ? error.message : '告警状态更新失败';
  }
}

onMounted(load);
</script>
