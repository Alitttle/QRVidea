<template>
  <main class="home-page" :class="{ 'home-page--dashboard': dashboardOnly }">
    <section
      v-if="!dashboardOnly"
      class="home-hero"
      aria-labelledby="home-slogan"
    >
      <div class="home-hero__grid" aria-hidden="true"></div>
      <div class="home-hero__halo" aria-hidden="true"></div>
      <div class="home-hero__orbit home-hero__orbit--left" aria-hidden="true">
        <span></span>
      </div>
      <div class="home-hero__orbit home-hero__orbit--right" aria-hidden="true">
        <span></span>
      </div>

      <div class="home-hero__content">
        <div class="home-eyebrow home-hero__eyebrow">
          <span class="home-eyebrow__pulse" aria-hidden="true"></span>
          QRVidea · {{ t('common_nav.workspace') }}
        </div>
        <h1 id="home-slogan" class="home-hero__title home-hero__title--studio">
          <span>{{ t('home_page.hero_title') }}</span>
        </h1>
        <p class="home-hero__description home-hero__description--studio">
          {{ t('home_page.hero_description') }}
        </p>
        <template v-if="!dashboardOnly">
          <home-generator-studio />
          <home-global-search />
        </template>
        <div v-if="!dashboardOnly" class="home-hero__actions">
          <router-link
            v-if="trialAccess.allowed"
            class="home-button"
            :class="hasUser ? 'home-button--ghost' : 'home-button--primary'"
            to="/solutions/trial"
          >
            <span>{{ t('common_nav.trial_cta') }}</span>
            <span aria-hidden="true">↗</span>
          </router-link>
          <router-link
            class="home-button"
            :class="hasUser ? 'home-button--primary' : 'home-button--ghost'"
            to="/secure/custom-page/create"
          >
            <span>{{ t('home_page.cta_create') }}</span>
            <span aria-hidden="true">↗</span>
          </router-link>
          <a class="home-button home-button--ghost" href="#home-pulse">
            {{ t('home_page.cta_data') }}
          </a>
        </div>
        <div
          v-if="!dashboardOnly"
          class="home-hero__signals"
          :aria-label="t('home_page.modules_title')"
        >
          <span>
            <i class="is-green" aria-hidden="true"></i>
            {{ t('home_page.signal_content') }}
          </span>
          <span>
            <i class="is-blue" aria-hidden="true"></i>
            {{ t('home_page.signal_audience') }}
          </span>
          <span>
            <i class="is-coral" aria-hidden="true"></i>
            {{ t('home_page.signal_insight') }}
          </span>
        </div>
      </div>

      <div class="home-hero__scroll">
        <span>{{ t('home_page.scroll_hint') }}</span>
        <i aria-hidden="true"></i>
      </div>
    </section>

    <div class="home-content">
      <guest-access-panel
        v-if="dashboardOnly && isGuest"
        context="overview"
        compact
      />
      <template v-if="dashboardOnly">
      <section
        id="home-quick-start"
        class="home-section home-quick-section"
        data-home-reveal
      >
        <header class="home-section__head">
          <div>
            <span class="home-kicker">{{ t('home_page.quick_kicker') }}</span>
            <h2>{{ t('home_page.quick_title') }}</h2>
          </div>
          <p>{{ t('home_page.quick_description') }}</p>
        </header>

        <div class="quick-action-grid">
          <router-link
            v-for="(action, index) in quickActions"
            :key="action.route"
            class="quick-action"
            :class="`quick-action--${action.tone}`"
            :to="action.route"
          >
            <span class="quick-action__index">
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <span class="quick-action__body">
              <strong>{{ action.title }}</strong>
              <small>{{ action.description }}</small>
            </span>
            <span class="quick-action__arrow" aria-hidden="true">↗</span>
          </router-link>
        </div>
      </section>

      <section
        id="home-pulse"
        class="home-section home-pulse-section"
        data-home-reveal
      >
        <header class="home-section__head home-section__head--pulse">
          <div>
            <span class="home-kicker">{{ t('home_page.pulse_kicker') }}</span>
            <h2>{{ t('home_page.pulse_title') }}</h2>
            <p class="home-section__subcopy">
              {{ t('home_page.pulse_description') }}
            </p>
          </div>
          <div class="pulse-controls">
            <div class="segmented-control" role="group">
              <button
                v-for="range in rangeOptions"
                :key="range.value"
                type="button"
                :class="{ 'is-active': range.value === activeRange }"
                :aria-pressed="range.value === activeRange"
                @click="setRange(range.value)"
              >
                {{ range.label }}
              </button>
            </div>
            <button
              type="button"
              class="pulse-refresh"
              :class="{ 'is-loading': statsLoading }"
              :disabled="statsLoading || !hasUser"
              :aria-label="t('home_page.pulse_refresh')"
              @click="refreshOverview(true)"
            >
              <span aria-hidden="true">↻</span>
              {{ t('home_page.pulse_refresh') }}
            </button>
          </div>
        </header>

        <div class="metric-grid">
          <article
            v-for="metric in metricCards"
            :key="metric.key"
            class="metric-card"
            :class="`metric-card--${metric.tone}`"
          >
            <div class="metric-card__top">
              <span>{{ metric.label }}</span>
              <i aria-hidden="true"></i>
            </div>
            <strong>{{ metric.value }}</strong>
            <small>{{ metric.meta }}</small>
            <span v-if="metric.loading" class="metric-card__loading"></span>
          </article>
        </div>

        <div class="pulse-board">
          <div class="pulse-board__chart">
            <div class="pulse-board__chart-head">
              <div>
                <span class="pulse-board__label">
                  {{ t('home_page.trend_title') }}
                </span>
                <strong>{{ trendTotalText }}</strong>
              </div>
              <div class="trend-tabs" role="tablist">
                <button
                  v-for="tab in trendTabs"
                  :key="tab.value"
                  type="button"
                  role="tab"
                  :aria-selected="trendMode === tab.value"
                  :class="{ 'is-active': trendMode === tab.value }"
                  @click="trendMode = tab.value"
                >
                  {{ tab.label }}
                </button>
              </div>
            </div>

            <div class="trend-chart" :class="{ 'is-loading': statsLoading }">
              <svg
                viewBox="0 0 760 230"
                role="img"
                :aria-label="trendAriaLabel"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#0F766E" stop-opacity=".17" />
                    <stop offset="100%" stop-color="#0F766E" stop-opacity="0" />
                  </linearGradient>
                  <linearGradient id="trendLine" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#0F766E" />
                    <stop offset="60%" stop-color="#0F766E" />
                    <stop offset="100%" stop-color="#0F766E" />
                  </linearGradient>
                </defs>
                <g class="trend-chart__grid">
                  <line
                    v-for="y in [24, 78, 132, 186]"
                    :key="y"
                    x1="18"
                    x2="742"
                    :y1="y"
                    :y2="y"
                  />
                </g>
                <path
                  v-if="trendHasData"
                  class="trend-chart__area"
                  :d="trendChart.area"
                />
                <path
                  v-if="trendHasData"
                  class="trend-chart__line"
                  :d="trendChart.path"
                />
                <circle
                  v-if="trendHasData"
                  class="trend-chart__point"
                  :cx="trendChart.points[trendChart.points.length - 1].x"
                  :cy="trendChart.points[trendChart.points.length - 1].y"
                  r="5"
                />
              </svg>

              <div v-if="statsLoading" class="chart-state chart-state--loading">
                <span></span>
                <p>{{ t('home_page.loading') }}</p>
              </div>
              <div v-else-if="!hasUser" class="chart-state">
                <span class="chart-state__mark" aria-hidden="true"></span>
                <strong>{{ t('home_page.login_required_title') }}</strong>
                <p>{{ t('home_page.login_required_desc') }}</p>
                <button
                  type="button"
                  class="home-inline-link"
                  @click="openAuthEntry('login')"
                >
                  {{ t('common_nav.login') }} →
                </button>
              </div>
              <div
                v-else-if="statsError"
                class="chart-state chart-state--error"
              >
                <span class="chart-state__mark" aria-hidden="true">!</span>
                <strong>{{ t('home_page.data_error_title') }}</strong>
                <p>{{ t('home_page.data_error_desc') }}</p>
                <button type="button" @click="loadDashboard(activeRange)">
                  {{ t('home_page.retry') }}
                </button>
              </div>
              <div v-else-if="!trendHasData" class="chart-state">
                <span class="chart-state__mark" aria-hidden="true"></span>
                <strong>{{ t('home_page.empty_trend_title') }}</strong>
                <p>{{ t('home_page.empty_trend_desc') }}</p>
                <router-link
                  class="home-inline-link"
                  to="/secure/custom-page/create"
                >
                  {{ t('home_page.cta_create') }} →
                </router-link>
              </div>
            </div>

            <div class="trend-axis" aria-hidden="true">
              <span v-for="label in trendAxis" :key="label">{{ label }}</span>
            </div>
          </div>

          <aside class="pulse-board__brief">
            <div class="pulse-board__brief-head">
              <span class="home-kicker">{{ t('home_page.brief_kicker') }}</span>
              <strong>{{ t('home_page.brief_title') }}</strong>
            </div>
            <div class="insight-list">
              <article>
                <span>01</span>
                <div>
                  <strong>{{ t('home_page.brief_content_title') }}</strong>
                  <p>{{ briefContentText }}</p>
                </div>
              </article>
              <article>
                <span>02</span>
                <div>
                  <strong>{{ t('home_page.brief_conversion_title') }}</strong>
                  <p>{{ briefConversionText }}</p>
                </div>
              </article>
              <article>
                <span>03</span>
                <div>
                  <strong>{{ t('home_page.brief_next_title') }}</strong>
                  <p>{{ t('home_page.brief_next_desc') }}</p>
                </div>
              </article>
            </div>
            <router-link class="pulse-board__brief-link" to="/secure/video">
              {{ t('home_page.view_content') }}
              <span aria-hidden="true">→</span>
            </router-link>
          </aside>
        </div>
      </section>

      <section
        id="home-workspace"
        class="home-section home-workspace"
        data-home-reveal
      >
        <header class="home-section__head">
          <div>
            <span class="home-kicker">{{ t('home_page.modules_kicker') }}</span>
            <h2>{{ t('home_page.modules_title') }}</h2>
          </div>
          <p>{{ t('home_page.modules_description') }}</p>
        </header>

        <div class="workspace-grid">
          <article class="workspace-card workspace-card--video">
            <div class="workspace-card__head">
              <span class="workspace-card__code">VIDEO</span>
              <span class="workspace-card__status">
                {{ moduleState('video') }}
              </span>
            </div>
            <h3>{{ t('home_page.module_video_title') }}</h3>
            <p>{{ t('home_page.module_video_desc') }}</p>
            <div class="workspace-card__metric">
              <strong>{{ moduleValue('video') }}</strong>
              <span>{{ t('home_page.module_video_unit') }}</span>
            </div>
            <div class="workspace-card__foot">
              <router-link to="/secure/video">
                {{ t('home_page.manage') }} →
              </router-link>
              <router-link to="/secure/upload">
                {{ t('home_page.upload') }} ↗
              </router-link>
            </div>
            <div class="workspace-card__art" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
            </div>
          </article>

          <article class="workspace-card workspace-card--page">
            <div class="workspace-card__head">
              <span class="workspace-card__code">PAGE</span>
              <span class="workspace-card__status">
                {{ moduleState('page') }}
              </span>
            </div>
            <h3>{{ t('home_page.module_page_title') }}</h3>
            <p>{{ t('home_page.module_page_desc') }}</p>
            <div class="workspace-card__metric">
              <strong>{{ moduleValue('page') }}</strong>
              <span>{{ t('home_page.module_page_unit') }}</span>
            </div>
            <div class="workspace-card__foot">
              <router-link to="/secure/custom-page">
                {{ t('home_page.manage') }} →
              </router-link>
              <router-link to="/secure/custom-page/create">
                {{ t('home_page.create') }} ↗
              </router-link>
            </div>
            <div
              class="workspace-card__art workspace-card__art--page"
              aria-hidden="true"
            >
              <span></span>
              <span></span>
              <span></span>
            </div>
          </article>

          <article class="workspace-card workspace-card--user">
            <div class="workspace-card__head">
              <span class="workspace-card__code">USER</span>
              <span class="workspace-card__status">
                {{ moduleState('user') }}
              </span>
            </div>
            <h3>{{ t('home_page.module_user_title') }}</h3>
            <p>{{ t('home_page.module_user_desc') }}</p>
            <div class="workspace-card__metric">
              <strong>{{ moduleValue('user') }}</strong>
              <span>{{ t('home_page.module_user_unit') }}</span>
            </div>
            <div class="workspace-card__foot">
              <router-link to="/secure/user-list">
                {{ t('home_page.view_users') }} →
              </router-link>
            </div>
          </article>

          <article class="workspace-card workspace-card--media">
            <div class="workspace-card__head">
              <span class="workspace-card__code">MEDIA</span>
              <span class="workspace-card__status">
                {{ moduleState('media') }}
              </span>
            </div>
            <h3>{{ t('home_page.module_media_title') }}</h3>
            <p>{{ t('home_page.module_media_desc') }}</p>
            <div class="workspace-card__metric">
              <strong>{{ moduleValue('media') }}</strong>
              <span>{{ t('home_page.module_media_unit') }}</span>
            </div>
            <div class="workspace-card__foot">
              <router-link to="/secure/material">
                {{ t('home_page.open_library') }} →
              </router-link>
            </div>
          </article>

          <article class="workspace-card workspace-card--flow">
            <span class="workspace-card__code">CONNECTED</span>
            <h3>{{ t('home_page.module_connection_title') }}</h3>
            <p>{{ t('home_page.module_connection_desc') }}</p>
            <router-link class="workspace-card__cta" to="/secure/user-messages">
              {{ t('home_page.capture_now') }}
              <span aria-hidden="true">↗</span>
            </router-link>
          </article>
        </div>
      </section>

      <section class="home-section home-growth" data-home-reveal>
        <header class="home-section__head">
          <div>
            <span class="home-kicker">{{ t('home_page.flow_kicker') }}</span>
            <h2>{{ t('home_page.flow_title') }}</h2>
          </div>
          <p>{{ t('home_page.flow_description') }}</p>
        </header>

        <div class="growth-shell">
          <div class="growth-steps" role="tablist">
            <button
              v-for="(step, index) in flowSteps"
              :key="step.title"
              type="button"
              role="tab"
              :aria-selected="activeFlow === index"
              :class="{ 'is-active': activeFlow === index }"
              @click="activeFlow = index"
            >
              <span>{{ String(index + 1).padStart(2, '0') }}</span>
              <strong>{{ step.title }}</strong>
              <small>{{ step.short }}</small>
            </button>
          </div>

          <transition name="flow-detail" mode="out-in">
            <article :key="activeFlow" class="growth-detail">
              <div>
                <span class="home-kicker">
                  {{ t('home_page.flow_active_kicker') }}
                </span>
                <h3>{{ flowSteps[activeFlow].title }}</h3>
                <p>{{ flowSteps[activeFlow].description }}</p>
              </div>
              <router-link :to="flowSteps[activeFlow].route">
                {{ flowSteps[activeFlow].action }}
                <span aria-hidden="true">→</span>
              </router-link>
            </article>
          </transition>
        </div>
      </section>

      <section class="home-section home-lower" data-home-reveal>
        <div class="recent-panel">
          <header class="home-section__head home-section__head--compact">
            <div>
              <span class="home-kicker">
                {{ t('home_page.recent_kicker') }}
              </span>
              <h2>{{ t('home_page.recent_title') }}</h2>
            </div>
            <router-link to="/secure/video">
              {{ t('home_page.view_all') }} →
            </router-link>
          </header>

          <div v-if="topVideos.length" class="recent-list">
            <router-link
              v-for="(video, index) in topVideos"
              :key="video.videoId"
              :to="`/secure/video/edit/${video.videoId}`"
              class="recent-item"
            >
              <span class="recent-item__index">
                {{ String(index + 1).padStart(2, '0') }}
              </span>
              <span class="recent-item__cover">
                <img
                  v-if="video.coverUrl"
                  :src="video.coverUrl"
                  :alt="video.title"
                  loading="lazy"
                  @error="hideBrokenImage"
                />
                <i>{{ video.title.slice(0, 1) }}</i>
              </span>
              <span class="recent-item__copy">
                <strong>{{ video.title }}</strong>
                <small>
                  {{ formatCount(video.viewsInWeek) }}
                  {{ t('home_page.playback_unit') }}
                  · {{ formatPercent(video.completionRate) }}
                  {{ t('home_page.completion_unit') }}
                </small>
              </span>
              <span class="recent-item__arrow" aria-hidden="true">↗</span>
            </router-link>
          </div>

          <div v-else class="home-empty">
            <span class="home-empty__orb" aria-hidden="true"></span>
            <strong>
              {{
                hasUser
                  ? t('home_page.recent_empty_title')
                  : t('home_page.login_required_title')
              }}
            </strong>
            <p>
              {{
                hasUser
                  ? t('home_page.recent_empty_desc')
                  : t('home_page.login_required_desc')
              }}
            </p>
            <router-link
              v-if="hasUser"
              class="home-inline-link"
              to="/secure/upload"
            >
              {{ t('home_page.upload') }} →
            </router-link>
            <button
              v-else
              type="button"
              class="home-inline-link"
              @click="openAuthEntry('login')"
            >
              {{ t('common_nav.login') }} →
            </button>
          </div>
        </div>

        <aside class="resource-panel">
          <header>
            <span class="home-kicker">
              {{ t('home_page.resource_kicker') }}
            </span>
            <h2>{{ t('home_page.resource_title') }}</h2>
            <p>{{ t('home_page.resource_description') }}</p>
          </header>

          <div class="resource-panel__package">
            <span>{{ t('home_page.resource_package') }}</span>
            <strong>{{ resourcePackage }}</strong>
            <small v-if="mainInfoData">
              {{
                t('home_page.resource_days', {
                  days: Math.max(0, mainInfoData.remainingDays || 0)
                })
              }}
            </small>
          </div>

          <div class="resource-bars">
            <div v-for="resource in resourceBars" :key="resource.label">
              <div class="resource-bars__head">
                <span>{{ resource.label }}</span>
                <strong>{{ resource.value }}</strong>
              </div>
              <div class="resource-bars__track">
                <i :style="{ width: `${resource.percent}%` }"></i>
              </div>
              <small>{{ resource.detail }}</small>
            </div>
          </div>

          <div class="resource-panel__actions">
            <router-link to="/secure/account-info">
              {{ t('home_page.resource_account') }}
            </router-link>
            <router-link
              v-if="billingEnabled"
              to="/solutions/plans"
              class="is-accent"
            >
              {{ t('home_page.resource_upgrade') }}
            </router-link>
          </div>
        </aside>
      </section>
      </template>

      <template v-else>
      <section class="home-section home-help" data-home-reveal>
        <header class="home-section__head">
          <div>
            <span class="home-kicker">{{ t('home_page.help_kicker') }}</span>
            <h2>{{ t('home_page.help_title') }}</h2>
          </div>
          <p>{{ t('home_page.help_description') }}</p>
        </header>

        <div class="help-layout">
          <div class="help-list">
            <article
              v-for="(item, index) in helpItems"
              :key="item.question"
              class="help-item"
              :class="{ 'is-open': openHelpIndex === index }"
            >
              <button
                type="button"
                :aria-expanded="openHelpIndex === index"
                @click="toggleHelp(index)"
              >
                <span>{{ item.question }}</span>
                <i aria-hidden="true"></i>
              </button>
              <transition name="help-answer">
                <p v-if="openHelpIndex === index">{{ item.answer }}</p>
              </transition>
            </article>
          </div>
          <aside class="help-card">
            <span class="home-kicker">
              {{ t('home_page.help_action_kicker') }}
            </span>
            <strong>{{ BRAND_SLOGAN }}</strong>
            <p>{{ t('home_page.help_action_desc') }}</p>
            <router-link to="/secure/custom-page/create">
              {{ t('home_page.help_action_cta') }}
              <span aria-hidden="true">↗</span>
            </router-link>
          </aside>
        </div>
      </section>

      <footer class="home-footer">
        <div>
          <strong>{{ BRAND_NAME }}</strong>
          <span>{{ BRAND_SLOGAN }}</span>
        </div>
        <nav :aria-label="t('common_nav.main_navigation')">
          <router-link to="/secure/video">
            {{ t('nav_sidebar.video') }}
          </router-link>
          <router-link to="/secure/custom-page">
            {{ t('nav_sidebar.custom_page') }}
          </router-link>
          <router-link to="/secure/user-list">
            {{ t('nav_sidebar.user_list') }}
          </router-link>
          <router-link to="/secure/account-info">
            {{ t('nav_sidebar.account_info') }}
          </router-link>
        </nav>
        <span>© {{ currentYear }} QRVidea</span>
      </footer>
      </template>
    </div>

    <merchant-tutorial-dialog
      :value="tutorialVisible"
      :has-user="hasUser"
      @input="setTutorialVisible"
    />

    <transition name="back-top">
      <button
        v-if="showBackToTop"
        type="button"
        class="home-back-top"
        :aria-label="t('home_page.back_to_top')"
        @click="scrollToTop"
      >
        ↑
      </button>
    </transition>
  </main>
</template>

<script lang="ts" setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from '@/intl/i18n';
import { useUserInfoStore } from '@/store/user-info';
import { useDeployInfoStore } from '@/store/deploy-info';
import { getCookieApi, getUserMainInfoApi } from '@/apis/user';
import { resolveTrialAccess } from '@/utils/trial-access';
import { getCustomPageListApi } from '@/apis/custom-page';
import { getViewerListApi } from '@/apis/viewer';
import { getMaterialListApi } from '@/apis/material';
import { getStoredAuthToken } from '@/utils/auth-session';
import type { MainInfoData } from '@/types/user';
import {
  emptyWatchStats,
  formatOverviewCount as formatCount,
  formatPercent
} from '@/pages/overview/utils/watch-stats';
import { formatPlaybackDeltaPercent } from '@/pages/overview/utils/playback-stats';
import {
  isPrivateUnlimitedCapacity,
  normalizePlanDisplayName
} from '@/pages/overview/utils/legacy-plan-display';
import { translatePackageDisplayName } from '@/utils/package-name-i18n';
import { useOverviewWatchStats } from '@/pages/overview/composables/useOverviewWatchStats';
import { useOverviewPlaybackStats } from '@/pages/overview/composables/useOverviewPlaybackStats';
import HomeGeneratorStudio from '@/pages/overview/components/HomeGeneratorStudio.vue';
import HomeGlobalSearch from '@/pages/overview/components/HomeGlobalSearch.vue';
import MerchantReadinessSection from '@/pages/overview/components/MerchantReadinessSection.vue';
import MerchantTutorialDialog from '@/pages/overview/components/MerchantTutorialDialog.vue';
import { BRAND_NAME, BRAND_SLOGAN } from '@/constants/brand';
import { useRouter } from '@/hooks/use-router';
import { openAuthEntry } from '@/utils/auth-entry';
import GuestAccessPanel from '@/components/guest-access-panel.vue';

const props = defineProps<{
  dashboardOnly?: boolean;
}>();
const dashboardOnly = computed(() => Boolean(props.dashboardOnly));

type MetricTone = 'blue' | 'green' | 'coral' | 'violet';
type TrendMode = 'views' | 'scans';
type RangeValue = '7d' | '30d';
type ModuleKey = 'video' | 'page' | 'user' | 'media';

const { t } = useI18n();
const router = useRouter();
const userInfoStore = useUserInfoStore();
const deployInfoStore = useDeployInfoStore();
const { userInfo } = storeToRefs(userInfoStore);
const { billingEnabled } = storeToRefs(deployInfoStore);

const trialAccess = computed(() =>
  resolveTrialAccess(
    mainInfoData.value?.packageType ?? userInfo.value?.packageType
  )
);

const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email)
);
const isGuest = computed(() => !getStoredAuthToken());

const mainInfoData = ref<MainInfoData | null>(null);
const mainInfoLoading = ref(false);
const mainInfoError = ref<Error | null>(null);
const pageTotal = ref<number | null>(null);
const pagePublishedTotal = ref<number | null>(null);
const viewerTotal = ref<number | null>(null);
const materialTotal = ref<number | null>(null);
const moduleLoading = ref(false);
const moduleErrors = reactive<Record<ModuleKey, boolean>>({
  video: false,
  page: false,
  user: false,
  media: false
});

const {
  data: watchStatsData,
  params: watchParams,
  error: watchStatsError,
  load: loadWatchStats,
  reset: resetWatchStats
} = useOverviewWatchStats({ preset: '7d' });
const {
  today: playbackToday,
  trend: playbackTrend,
  topVideos,
  error: playbackError,
  loadToday,
  loadTrend,
  loadTopVideos,
  reset: resetPlaybackStats
} = useOverviewPlaybackStats();

const statsLoading = ref(false);
const statsError = computed(() => watchStatsError.value || playbackError.value);
const activeRange = ref<RangeValue>('7d');
const trendMode = ref<TrendMode>('views');
const activeFlow = ref(0);
const openHelpIndex = ref(0);
const showBackToTop = ref(false);
const tutorialVisible = ref(router.currentRoute.query.tutorial === '1');
const currentYear = new Date().getFullYear();
const accountIdentity = computed(
  () =>
    userInfo.value?.userId ||
    userInfo.value?.email ||
    userInfo.value?.name ||
    ''
);
let syncedAccountIdentity = '';
let overviewMounted = false;
let overviewRequestId = 0;

watch(
  () => router.currentRoute.query.tutorial,
  (value) => {
    tutorialVisible.value = value === '1';
  }
);

const rangeOptions = computed(() => [
  { value: '7d' as const, label: t('home_page.range_7d') },
  { value: '30d' as const, label: t('home_page.range_30d') }
]);

const trendTabs = computed(() => [
  { value: 'views' as const, label: t('home_page.trend_views') },
  { value: 'scans' as const, label: t('home_page.trend_scans') }
]);

const quickActions = computed(() => [
  {
    title: t('home_page.quick_page_title'),
    description: t('home_page.quick_page_desc'),
    route: '/secure/custom-page/create',
    tone: 'green'
  },
  {
    title: t('home_page.quick_video_title'),
    description: t('home_page.quick_video_desc'),
    route: '/secure/upload',
    tone: 'blue'
  },
  {
    title: t('home_page.quick_capture_title'),
    description: t('home_page.quick_capture_desc'),
    route: '/secure/user-messages',
    tone: 'coral'
  },
  {
    title: t('home_page.quick_data_title'),
    description: t('home_page.quick_data_desc'),
    route: '/secure/overview',
    tone: 'violet'
  }
]);

function queryValue() {
  return hasUser.value ? null : t('home_page.login_required_title');
}

const metricCards = computed(() => {
  const watch = watchStatsData.value ?? emptyWatchStats();
  const views = playbackToday.value?.todayViews ?? 0;
  const scans = watch.today.qrcodeVisit.uv ?? 0;
  const conversion = watch.today.customPageConversion.pvRate ?? 0;
  const subscribers = watch.today.columnSubscribe.uv ?? 0;
  const unavailableMessage = queryValue();
  const cardStatus = unavailableMessage
    ? unavailableMessage
    : statsLoading.value
      ? t('home_page.loading')
      : statsError.value
        ? t('home_page.unavailable')
        : '';

  return [
    {
      key: 'views',
      tone: 'blue' as MetricTone,
      label: t('home_page.metric_views'),
      value: unavailableMessage ? unavailableMessage : formatCount(views),
      meta: cardStatus
        ? cardStatus
        : `${t('home_page.vs_previous')} ${formatPlaybackDeltaPercent(
            playbackToday.value?.deltaPercent ?? 0
          )}`,
      loading: statsLoading.value
    },
    {
      key: 'scans',
      tone: 'green' as MetricTone,
      label: t('home_page.metric_scans'),
      value: unavailableMessage ? unavailableMessage : formatCount(scans),
      meta: cardStatus
        ? cardStatus
        : `${t('home_page.vs_previous')} ${formatPercent(
            Math.abs(watch.today.qrcodeVisit.uvDeltaPercent ?? 0)
          )}`,
      loading: statsLoading.value
    },
    {
      key: 'conversion',
      tone: 'coral' as MetricTone,
      label: t('home_page.metric_conversion'),
      value: unavailableMessage
        ? unavailableMessage
        : formatPercent(conversion),
      meta: cardStatus ? cardStatus : `${t('home_page.conversion_scope')}`,
      loading: statsLoading.value
    },
    {
      key: 'subscribers',
      tone: 'violet' as MetricTone,
      label: t('home_page.metric_subscribers'),
      value: unavailableMessage ? unavailableMessage : formatCount(subscribers),
      meta: cardStatus ? cardStatus : `${t('home_page.subscriber_scope')}`,
      loading: statsLoading.value
    }
  ];
});

function buildLinePath(values: number[]) {
  const width = 760;
  const height = 230;
  const left = 18;
  const right = 18;
  const top = 24;
  const bottom = 24;
  const safeValues = values.length ? values : [0, 0];
  const maxValue = Math.max(...safeValues, 1);
  const step = (width - left - right) / Math.max(1, safeValues.length - 1);
  const points = safeValues.map((value, index) => ({
    x: left + step * index,
    y: top + (1 - value / maxValue) * (height - top - bottom)
  }));
  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`)
    .join(' ');
  const area = `${path} L${points[points.length - 1].x},${height - bottom} L${
    points[0].x
  },${height - bottom} Z`;
  return { path, area, points };
}

const trendValues = computed(() => {
  if (trendMode.value === 'scans') {
    return watchStatsData.value.qrcodeTrend.map((item) => item.pv);
  }
  return playbackTrend.value?.views ?? [];
});

const trendDates = computed(() => {
  if (trendMode.value === 'scans') {
    return watchStatsData.value.qrcodeTrend.map((item) => item.date);
  }
  return playbackTrend.value?.dates ?? [];
});

const trendHasData = computed(() =>
  trendValues.value.some((value) => Number(value) > 0)
);
const trendChart = computed(() => buildLinePath(trendValues.value));
const trendAriaLabel = computed(
  () => `${t('home_page.trend_title')} ${trendMode.value}`
);
const trendTotalText = computed(() => {
  if (!hasUser.value) return t('home_page.login_required_title');
  if (statsLoading.value) return t('home_page.loading');
  if (statsError.value) return t('home_page.unavailable');
  const total = trendValues.value.reduce((sum, value) => sum + value, 0);
  return formatCount(total);
});
const trendAxis = computed(() => {
  const dates = trendDates.value;
  if (!dates.length) return [];
  const indexes = [
    0,
    Math.floor((dates.length - 1) / 3),
    Math.floor(((dates.length - 1) * 2) / 3),
    dates.length - 1
  ];
  return Array.from(new Set(indexes)).map((index) => {
    const date = dates[index];
    return date?.slice(5) || date;
  });
});

const briefContentText = computed(() => {
  if (!hasUser.value) return t('home_page.login_required_desc');
  if (statsError.value) return t('home_page.data_error_desc');
  const views = playbackToday.value?.todayViews ?? 0;
  return views > 0
    ? t('home_page.brief_content_value', {
        count: formatCount(views)
      })
    : t('home_page.brief_content_empty');
});

const briefConversionText = computed(() => {
  if (!hasUser.value) return t('home_page.login_required_desc');
  if (statsError.value) return t('home_page.data_error_desc');
  const rate = watchStatsData.value.today.customPageConversion.pvRate ?? 0;
  return t('home_page.brief_conversion_value', {
    rate: formatPercent(rate)
  });
});

function moduleValue(key: ModuleKey) {
  if (!hasUser.value) return t('home_page.login_required_title');
  if (moduleLoading.value) return t('home_page.loading');
  if (moduleErrors[key]) return t('home_page.unavailable');
  if (key === 'video') {
    return mainInfoData.value?.totalVideos != null
      ? formatCount(mainInfoData.value.totalVideos)
      : '0';
  }
  if (key === 'page')
    return pageTotal.value == null ? '0' : formatCount(pageTotal.value);
  if (key === 'user')
    return viewerTotal.value == null ? '0' : formatCount(viewerTotal.value);
  return materialTotal.value == null ? '0' : formatCount(materialTotal.value);
}

function moduleState(key: ModuleKey) {
  if (!hasUser.value) return t('home_page.login_required_short');
  if (moduleLoading.value) return t('home_page.loading');
  if (moduleErrors[key]) return t('home_page.unavailable');
  if (key === 'page' && pagePublishedTotal.value != null) {
    return t('home_page.published_count', {
      count: formatCount(pagePublishedTotal.value)
    });
  }
  if (key === 'video' && mainInfoData.value?.spaceUsage) {
    return t('home_page.space_used', {
      value: mainInfoData.value.spaceUsage.usedFormat
    });
  }
  return t('home_page.connected');
}

const flowSteps = computed(() => [
  {
    title: t('home_page.flow_step_content'),
    short: t('home_page.flow_step_content_short'),
    description: t('home_page.flow_step_content_desc'),
    route: '/secure/upload',
    action: t('home_page.flow_step_content_action')
  },
  {
    title: t('home_page.flow_step_reach'),
    short: t('home_page.flow_step_reach_short'),
    description: t('home_page.flow_step_reach_desc'),
    route: '/secure/custom-page/create',
    action: t('home_page.flow_step_reach_action')
  },
  {
    title: t('home_page.flow_step_capture'),
    short: t('home_page.flow_step_capture_short'),
    description: t('home_page.flow_step_capture_desc'),
    route: '/secure/user-messages',
    action: t('home_page.flow_step_capture_action')
  },
  {
    title: t('home_page.flow_step_growth'),
    short: t('home_page.flow_step_growth_short'),
    description: t('home_page.flow_step_growth_desc'),
    route: '/secure/overview',
    action: t('home_page.flow_step_growth_action')
  }
]);

const helpItems = computed(() => [
  {
    question: t('home_page.help_q1'),
    answer: t('home_page.help_a1')
  },
  {
    question: t('home_page.help_q2'),
    answer: t('home_page.help_a2')
  },
  {
    question: t('home_page.help_q3'),
    answer: t('home_page.help_a3')
  },
  {
    question: t('home_page.help_q4'),
    answer: t('home_page.help_a4')
  }
]);

const resourcePackage = computed(() => {
  if (!hasUser.value) return t('home_page.login_required_title');
  if (mainInfoLoading.value) return t('home_page.loading');
  if (mainInfoError.value) return t('home_page.unavailable');
  const packageType = mainInfoData.value?.packageType;
  const safePackageName = normalizePlanDisplayName(packageType?.name, '');
  const displayName = translatePackageDisplayName(
    t,
    safePackageName,
    packageType?.id == null ? null : Number(packageType.id)
  );
  return (
    displayName ||
    (billingEnabled.value
      ? t('home_page.free_plan')
      : t('home_page.readiness_buyout_plan'))
  );
});

function usagePercent(used?: number, total?: number) {
  if (!used || !total || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}

const resourceBars = computed(() => {
  const space = mainInfoData.value?.spaceUsage;
  const flow = mainInfoData.value?.flowUsage;
  const spaceUnlimited = isPrivateUnlimitedCapacity(space);
  const flowUnlimited = isPrivateUnlimitedCapacity(flow);
  return [
    {
      label: t('home_page.resource_space'),
      value: spaceUnlimited
        ? t('home_page.readiness_unlimited')
        : space
          ? `${usagePercent(space.used, space.total)}%`
          : '0%',
      percent: usagePercent(space?.used, space?.total),
      detail: spaceUnlimited
        ? t('home_page.readiness_unlimited_detail')
        : space
          ? t('home_page.resource_usage_detail', {
              used: space.usedFormat,
              total: space.totalFormat
            })
          : t('home_page.resource_no_data')
    },
    {
      label: t('home_page.resource_flow'),
      value: flowUnlimited
        ? t('home_page.readiness_unlimited')
        : flow
          ? `${usagePercent(flow.used, flow.total)}%`
          : '0%',
      percent: usagePercent(flow?.used, flow?.total),
      detail: flowUnlimited
        ? t('home_page.readiness_unlimited_detail')
        : flow
          ? t('home_page.resource_remaining_detail', {
              value: flow.availableFormat
            })
          : t('home_page.resource_no_data')
    }
  ];
});

async function setRange(range: RangeValue) {
  if (activeRange.value === range) return;
  activeRange.value = range;
  await loadDashboard(range);
}

async function fetchMainInfo() {
  if (!hasUser.value) return;
  const requestId = overviewRequestId;
  const identity = accountIdentity.value;
  mainInfoLoading.value = true;
  mainInfoError.value = null;
  try {
    const data = await getUserMainInfoApi();
    if (
      requestId !== overviewRequestId ||
      identity !== accountIdentity.value
    ) {
      return;
    }
    mainInfoData.value = data;
  } catch (error) {
    if (
      requestId !== overviewRequestId ||
      identity !== accountIdentity.value
    ) {
      return;
    }
    mainInfoError.value =
      error instanceof Error ? error : new Error('load main info failed');
    moduleErrors.video = true;
  } finally {
    if (
      requestId === overviewRequestId &&
      identity === accountIdentity.value
    ) {
      mainInfoLoading.value = false;
    }
  }
}

function clearOverviewData() {
  overviewRequestId += 1;
  mainInfoData.value = null;
  mainInfoError.value = null;
  mainInfoLoading.value = false;
  pageTotal.value = null;
  pagePublishedTotal.value = null;
  viewerTotal.value = null;
  materialTotal.value = null;
  moduleLoading.value = false;
  for (const key of Object.keys(moduleErrors) as ModuleKey[]) {
    moduleErrors[key] = false;
  }
  resetWatchStats();
  resetPlaybackStats();
  statsLoading.value = false;
}

async function refreshOverview(force = false) {
  if (!hasUser.value) {
    syncedAccountIdentity = '';
    clearOverviewData();
    return;
  }
  const identity = accountIdentity.value;
  if (!identity || (!force && identity === syncedAccountIdentity)) {
    return;
  }
  syncedAccountIdentity = identity;
  clearOverviewData();
  await Promise.allSettled([
    fetchMainInfo(),
    loadModules(),
    loadDashboard(activeRange.value)
  ]);
}

async function loadModules() {
  if (!hasUser.value) return;
  const requestId = overviewRequestId;
  const identity = accountIdentity.value;
  moduleLoading.value = true;
  moduleErrors.page = false;
  moduleErrors.user = false;
  moduleErrors.media = false;

  const [pages, viewers, materials] = await Promise.allSettled([
    getCustomPageListApi({ page: 1, pageSize: 100 }),
    getViewerListApi({ page: 1, pageSize: 1 }),
    Promise.all(
      (['video', 'audio', 'image', 'pdf'] as const).map((type) =>
        getMaterialListApi({ type, page: 1, pageSize: 1 })
      )
    )
  ]);

  if (requestId !== overviewRequestId || identity !== accountIdentity.value) {
    return;
  }

  if (pages.status === 'fulfilled') {
    pageTotal.value = pages.value.total;
    pagePublishedTotal.value = pages.value.list.filter(
      (item) => item.status === 'published'
    ).length;
  } else {
    moduleErrors.page = true;
  }

  if (viewers.status === 'fulfilled') {
    viewerTotal.value = viewers.value.totalItems;
  } else {
    moduleErrors.user = true;
  }

  if (materials.status === 'fulfilled') {
    materialTotal.value = materials.value.reduce(
      (total, result) => total + result.total,
      0
    );
  } else {
    moduleErrors.media = true;
  }

  moduleLoading.value = false;
}

async function loadDashboard(range: RangeValue = activeRange.value) {
  if (!hasUser.value) return;
  const requestId = overviewRequestId;
  const identity = accountIdentity.value;
  statsLoading.value = true;
  await Promise.allSettled([
    loadWatchStats({ preset: range }),
    loadToday(),
    loadTrend({ preset: range }),
    loadTopVideos()
  ]);
  if (requestId !== overviewRequestId || identity !== accountIdentity.value) {
    return;
  }
  watchParams.value = { preset: range };
  statsLoading.value = false;
}

function hideBrokenImage(event: Event) {
  const image = event.target as HTMLImageElement | null;
  if (image) image.style.display = 'none';
}

function toggleHelp(index: number) {
  openHelpIndex.value = openHelpIndex.value === index ? -1 : index;
}

let revealObserver: IntersectionObserver | null = null;

function setupReveal() {
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>('[data-home-reveal]')
  );
  if (
    !elements.length ||
    typeof IntersectionObserver === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    elements.forEach((element) => element.classList.add('is-revealed'));
    return;
  }
  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        revealObserver?.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  elements.forEach((element) => revealObserver?.observe(element));
}

watch(dashboardOnly, async () => {
  await nextTick();
  revealObserver?.disconnect();
  revealObserver = null;
  setupReveal();
});

function handleAppScroll(event: Event) {
  const target = event.target as HTMLElement | null;
  if (!target?.classList.contains('app-main')) return;
  showBackToTop.value = target.scrollTop > 620;
}

function scrollToTop() {
  document.querySelector('.app-main')?.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function setTutorialVisible(value: boolean) {
  tutorialVisible.value = value;
  const query = { ...router.currentRoute.query };
  if (value) {
    query.tutorial = '1';
  } else {
    delete query.tutorial;
  }
  router
    .replace({
      path: router.currentRoute.path,
      query
    })
    .catch(() => undefined);
}

function handleExternalOverviewRefresh() {
  void refreshOverview(true);
}

watch(accountIdentity, (identity, previousIdentity) => {
  if (!overviewMounted || identity === previousIdentity) return;
  if (!identity) {
    syncedAccountIdentity = '';
    clearOverviewData();
    return;
  }
  void refreshOverview(true);
});

onMounted(async () => {
  document.addEventListener('scroll', handleAppScroll, true);
  await nextTick();
  setupReveal();
  const authTasks: Promise<unknown>[] = [getCookieApi()];
  if (getStoredAuthToken()) {
    authTasks.unshift(userInfoStore.getUserInfo());
  }
  await Promise.allSettled(authTasks);
  await refreshOverview(true);
  overviewMounted = true;
  window.addEventListener('overview:refresh', handleExternalOverviewRefresh);
});

onBeforeUnmount(() => {
  revealObserver?.disconnect();
  document.removeEventListener('scroll', handleAppScroll, true);
  window.removeEventListener('overview:refresh', handleExternalOverviewRefresh);
});
</script>

<style lang="scss" scoped>
@import './home.scss';
</style>
