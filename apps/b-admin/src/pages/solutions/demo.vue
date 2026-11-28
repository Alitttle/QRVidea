<template>
  <main class="solution-page demo-page">
    <section class="solution-hero demo-hero">
      <span class="solution-kicker">{{ t('common_nav.solutions') }}</span>
      <h1>{{ pageHeading }}</h1>
      <p class="solution-hero__lead">{{ pageLead }}</p>
      <div class="solution-actions">
        <router-link
          class="solution-button solution-button--primary"
          to="/secure/overview"
        >
          {{ t('common_nav.open_workspace') }}
        </router-link>
        <button type="button" class="solution-button" @click="resetDemo">
          {{ copy.demo.reset }}
        </button>
      </div>
      <div class="demo-safety">
        <span aria-hidden="true">✓</span>
        {{ copy.demo.safety }}
      </div>
    </section>

    <guest-access-panel
      v-if="activeTab !== 'settings'"
      :context="guestAccessContext"
    />

    <p v-if="statusMessage" class="demo-status" role="status">
      {{ statusMessage }}
    </p>

    <section v-show="activeTab === 'overview'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ t('nav_sidebar.overview') }}</h2>
        </div>
        <p>{{ copy.demo.overviewLead }}</p>
      </header>

      <div class="solution-grid solution-grid--4 demo-kpis">
        <article
          v-for="metric in metrics"
          :key="metric.label"
          class="solution-card demo-kpi"
        >
          <span>{{ metric.label }}</span>
          <strong>{{ metric.value }}</strong>
          <small>{{ metric.delta }}</small>
        </article>
      </div>

      <div class="demo-overview-grid">
        <article class="solution-card demo-chart">
          <div class="demo-panel-head">
            <div>
              <h3>{{ t('home_page.pulse_title') }}</h3>
              <p>{{ t('home_page.pulse_description') }}</p>
            </div>
            <div class="demo-segmented">
              <button
                v-for="range in ranges"
                :key="range"
                type="button"
                :class="{ 'is-active': chartRange === range }"
                @click="setRange(range)"
              >
                {{ range }}D
              </button>
              <button type="button" :disabled="refreshing" @click="refreshDemo">
                {{ refreshing ? '…' : '↻' }}
              </button>
            </div>
          </div>
          <div class="demo-bars" aria-hidden="true">
            <i
              v-for="(value, index) in chartValues"
              :key="index"
              :style="{ height: `${value}%` }"
            ></i>
          </div>
        </article>

        <article class="solution-card">
          <h3>{{ t('home_page.quick_title') }}</h3>
          <div class="demo-quick-actions">
            <button type="button" @click="openUpload">
              <span>01</span>
              {{ t('home_page.quick_video_title') }}
            </button>
            <button type="button" @click="switchTab('qr')">
              <span>02</span>
              {{ copy.demo.qrTitle }}
            </button>
            <button type="button" @click="switchTab('pages')">
              <span>03</span>
              {{ t('home_page.module_page_title') }}
            </button>
            <button type="button" @click="switchTab('audience')">
              <span>04</span>
              {{ copy.demo.addLead }}
            </button>
          </div>
        </article>
      </div>

      <article class="solution-card demo-activity">
        <h3>{{ t('home_page.quick_description') }}</h3>
        <div
          v-for="item in activity"
          :key="item.time"
          class="demo-activity__row"
        >
          <span>{{ item.time }}</span>
          <strong>{{ item.title }}</strong>
          <small>{{ item.detail }}</small>
        </div>
      </article>
    </section>

    <section v-show="activeTab === 'videos'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.demo.videoLead }}</h2>
        </div>
        <button
          v-if="initialView === 'library'"
          type="button"
          class="solution-button solution-button--primary"
          @click="openUpload"
        >
          {{ copy.demo.upload }}
        </button>
      </header>

      <template v-if="initialView === 'library'">
        <div class="demo-filter-row">
          <input
            v-model.trim="videoSearch"
            type="search"
            :placeholder="copy.demo.search"
          />
          <select v-model="videoStatus">
            <option value="all">{{ copy.demo.allStatus }}</option>
            <option value="published">{{ copy.demo.published }}</option>
            <option value="processing">{{ copy.demo.processing }}</option>
          </select>
        </div>

        <div class="demo-video-list">
          <article
            v-for="video in filteredVideos"
            :key="video.id"
            class="demo-video-row"
            @click="openVideo(video)"
          >
            <div class="demo-video-cover" aria-hidden="true">
              <span>▶</span>
            </div>
            <div class="demo-video-copy">
              <strong>{{ video.title }}</strong>
              <small>{{ video.fileName }} · {{ video.createdAt }}</small>
            </div>
            <span class="demo-video-status" :class="`is-${video.status}`">
              {{
                video.status === 'published'
                  ? copy.demo.published
                  : copy.demo.processing
              }}
            </span>
            <div class="demo-video-metric">
              <strong>{{ formatNumber(video.views) }}</strong>
              <small>{{ t('home_page.playback_unit') }}</small>
            </div>
            <button type="button" @click.stop="openQr(video.id)">
              {{ copy.demo.viewQr }} →
            </button>
          </article>
          <div v-if="!filteredVideos.length" class="demo-empty">
            {{ t('home_page.search_empty') }}
          </div>
        </div>
      </template>

      <div
        v-else-if="initialView === 'recycle-bin'"
        class="solution-card demo-recycle-list"
      >
        <div
          v-for="video in demoState.recycleBin"
          :key="video.id"
          class="demo-recycle-row"
        >
          <span>{{ video.title }}</span>
          <small>{{ video.fileName }} · {{ video.createdAt }}</small>
          <button type="button" @click="restoreRecycleItem(video)">
            {{ t('common.btn_confirm') }}
          </button>
        </div>
        <div v-if="!demoState.recycleBin.length" class="demo-empty">
          {{ t('home_page.search_empty') }}
        </div>
      </div>

      <template v-else>
        <div class="solution-grid solution-grid--3 demo-collection-grid">
          <article
            v-for="item in videoSubviewItems"
            :key="item.id"
            class="solution-card demo-collection-card"
          >
            <span class="solution-card__index">01</span>
            <h3>{{ item.name }}</h3>
            <p>{{ item.meta }}</p>
          </article>
        </div>
        <form class="demo-inline-add" @submit.prevent="addVideoSubviewItem">
          <input
            v-model.trim="newItemName"
            :placeholder="copy.demo.contentTitle"
          />
          <button
            type="submit"
            class="solution-button solution-button--primary"
          >
            {{ copy.demo.add }}
          </button>
        </form>
      </template>
    </section>

    <section v-show="activeTab === 'qr'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ copy.demo.qrTitle }}</h2>
        </div>
        <p>{{ copy.demo.qrLead }}</p>
      </header>

      <div class="demo-qr-layout">
        <article class="solution-card demo-qr-card">
          <div ref="qrHost" class="demo-qr-code"></div>
          <div class="solution-actions">
            <button
              type="button"
              class="solution-button solution-button--primary"
              @click="downloadQr"
            >
              {{ copy.common.download }} PNG
            </button>
            <button type="button" class="solution-button" @click="copyQrLink">
              {{ qrCopyStatus || copy.common.copied }}
            </button>
          </div>
          <code>{{ qrUrl }}</code>
        </article>

        <article class="solution-card">
          <label class="demo-select-label">
            {{ copy.demo.viewQr }}
            <select v-model="selectedContentId" @change="renderQr">
              <option
                v-for="content in qrContents"
                :key="content.id"
                :value="content.id"
              >
                {{ content.title }}
              </option>
            </select>
          </label>
          <div v-if="selectedContent" class="demo-qr-content">
            <span>{{ selectedContent.typeLabel }}</span>
            <h3>{{ selectedContent.title }}</h3>
            <p>{{ selectedContent.description }}</p>
            <dl>
              <div>
                <dt>{{ t('home_page.metric_views') }}</dt>
                <dd>{{ formatNumber(selectedContent.views) }}</dd>
              </div>
              <div>
                <dt>{{ t('home_page.metric_scans') }}</dt>
                <dd>{{ formatNumber(selectedContent.scans) }}</dd>
              </div>
            </dl>
          </div>
        </article>
      </div>
    </section>

    <section v-show="activeTab === 'pages'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ t('home_page.module_page_title') }}</h2>
        </div>
        <p>{{ copy.demo.pageLead }}</p>
      </header>

      <div v-if="initialView === 'manage'" class="demo-page-manage">
        <div class="demo-page-manage__head">
          <span>{{ pageList.length }} pages</span>
          <button
            type="button"
            class="solution-button solution-button--primary"
            @click="createDemoPage"
          >
            {{ t('nav_sidebar.custom_page_create') }}
          </button>
        </div>
        <div class="solution-grid solution-grid--3">
          <article
            v-for="page in pageList"
            :key="page.id"
            class="solution-card demo-page-manage__card"
          >
            <span>{{ page.status }}</span>
            <h3>{{ page.title }}</h3>
            <p>{{ page.updatedAt }}</p>
            <button type="button" @click="editDemoPage(page)">
              {{ t('common.toLook') }} →
            </button>
          </article>
        </div>
      </div>

      <div v-else class="demo-page-editor">
        <form class="solution-card" @submit.prevent="saveDemoPage">
          <label class="demo-field">
            {{ copy.demo.pageTitle }}
            <input v-model.trim="demoState.page.title" />
          </label>
          <label class="demo-field">
            {{ copy.demo.pageSubtitle }}
            <textarea v-model.trim="demoState.page.subtitle"></textarea>
          </label>
          <label class="demo-field">
            {{ copy.demo.pageCta }}
            <input v-model.trim="demoState.page.cta" />
          </label>
          <label class="demo-field">
            Accent
            <input v-model="demoState.page.accent" type="color" />
          </label>
          <button
            type="submit"
            class="solution-button solution-button--primary"
          >
            {{ copy.demo.save }}
          </button>
        </form>

        <article
          class="solution-card demo-landing-preview"
          :style="{ '--demo-accent': demoState.page.accent }"
        >
          <span>
            {{
              demoState.page.published
                ? copy.demo.pagePublished
                : copy.demo.pageDraft
            }}
          </span>
          <div class="demo-landing-preview__device">
            <small>QRVidea · CONTENT PAGE</small>
            <h3>{{ demoState.page.title }}</h3>
            <p>{{ demoState.page.subtitle }}</p>
            <button type="button">{{ demoState.page.cta }}</button>
          </div>
        </article>
      </div>
    </section>

    <section v-show="activeTab === 'audience'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ t('home_page.module_user_title') }}</h2>
        </div>
        <p>{{ copy.demo.audienceLead }}</p>
      </header>

      <div v-if="initialView === 'list'" class="demo-audience-layout">
        <article class="solution-card">
          <div class="demo-filter-row">
            <input
              v-model.trim="leadSearch"
              type="search"
              :placeholder="copy.demo.search"
            />
          </div>
          <div class="demo-user-list">
            <div
              v-for="lead in filteredLeads"
              :key="lead.id"
              class="demo-user-row"
            >
              <span>{{ lead.name.slice(0, 1).toUpperCase() }}</span>
              <div>
                <strong>{{ lead.name }}</strong>
                <small>{{ lead.email }}</small>
              </div>
              <i>{{ lead.source }}</i>
            </div>
            <div v-if="!filteredLeads.length" class="demo-empty">
              {{ copy.demo.noLeads }}
            </div>
          </div>
        </article>

        <form class="solution-card" @submit.prevent="addLead">
          <h3>{{ copy.demo.addLead }}</h3>
          <label class="demo-field">
            {{ copy.demo.leadName }}
            <input v-model.trim="leadForm.name" />
          </label>
          <label class="demo-field">
            {{ copy.demo.leadEmail }}
            <input v-model.trim="leadForm.email" type="email" />
          </label>
          <p v-if="leadError" class="solution-error">{{ leadError }}</p>
          <button
            type="submit"
            class="solution-button solution-button--primary"
          >
            {{ copy.demo.add }}
          </button>
        </form>
      </div>

      <div
        v-else-if="initialView === 'messages'"
        class="solution-card demo-message-list"
      >
        <div
          v-for="lead in filteredLeads"
          :key="lead.id"
          class="demo-message-row"
        >
          <span>{{ lead.name.slice(0, 1).toUpperCase() }}</span>
          <div>
            <strong>{{ lead.name }}</strong>
            <small>{{ lead.email }}</small>
          </div>
          <i>{{ lead.source }}</i>
          <button type="button">{{ t('common.toLook') }}</button>
        </div>
      </div>

      <div v-else class="demo-tag-layout">
        <div class="solution-grid solution-grid--3">
          <article
            v-for="tag in demoState.tags"
            :key="tag.id"
            class="solution-card demo-tag-card"
          >
            <span>#</span>
            <h3>{{ tag.name }}</h3>
            <p>{{ tag.meta }}</p>
          </article>
        </div>
        <form class="demo-inline-add" @submit.prevent="addTag">
          <input v-model.trim="newItemName" :placeholder="copy.demo.leadName" />
          <button
            type="submit"
            class="solution-button solution-button--primary"
          >
            {{ copy.demo.add }}
          </button>
        </form>
      </div>
    </section>

    <section v-show="activeTab === 'materials'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ t('home_page.module_media_title') }}</h2>
        </div>
        <p>{{ copy.demo.materialLead }}</p>
      </header>

      <template v-if="initialView === 'assets'">
        <div class="demo-material-head">
          <label class="solution-button solution-button--primary">
            {{ copy.demo.uploadMaterial }}
            <input
              ref="materialInput"
              type="file"
              hidden
              @change="addMaterial"
            />
          </label>
          <span>{{ demoState.materials.length }} items</span>
        </div>
        <div class="solution-grid solution-grid--4 demo-materials">
          <article
            v-for="material in demoState.materials"
            :key="material.id"
            class="solution-card demo-material"
          >
            <span>{{ material.kind }}</span>
            <h3>{{ material.name }}</h3>
            <p>{{ material.size }} · {{ material.createdAt }}</p>
          </article>
        </div>
      </template>

      <template v-else>
        <div class="solution-grid solution-grid--3">
          <article
            v-for="category in demoState.materialCategories"
            :key="category.id"
            class="solution-card demo-collection-card"
          >
            <span class="solution-card__index">01</span>
            <h3>{{ category.name }}</h3>
            <p>{{ category.meta }}</p>
          </article>
        </div>
        <form class="demo-inline-add" @submit.prevent="addMaterialCategory">
          <input
            v-model.trim="newItemName"
            :placeholder="copy.demo.contentTitle"
          />
          <button
            type="submit"
            class="solution-button solution-button--primary"
          >
            {{ copy.demo.add }}
          </button>
        </form>
      </template>
    </section>

    <section v-show="activeTab === 'settings'" class="demo-panel">
      <header class="solution-section__head">
        <div>
          <h2>{{ t('common_nav.settings') }}</h2>
        </div>
        <p>{{ copy.demo.settingsLead }}</p>
      </header>
      <guest-access-panel context="account" compact />
    </section>

    <transition name="demo-modal">
      <div v-if="uploadOpen" class="demo-modal-root">
        <button
          type="button"
          class="demo-modal-backdrop"
          :aria-label="t('common.btn_cancel')"
          @click="closeUpload"
        ></button>
        <form class="demo-modal" @submit.prevent="submitUpload">
          <header>
            <h2>{{ copy.demo.uploadTitle }}</h2>
            <button
              type="button"
              :aria-label="t('common.btn_cancel')"
              @click="closeUpload"
            >
              ×
            </button>
          </header>
          <label class="demo-field">
            {{ copy.demo.contentTitle }}
            <input v-model.trim="uploadTitle" />
          </label>
          <label class="demo-file-field">
            <strong>{{ copy.demo.fileName }}</strong>
            <span>{{ uploadFile?.name || 'MP4 / MOV / PDF / PNG' }}</span>
            <input type="file" @change="pickUploadFile" />
          </label>
          <p v-if="uploadError" class="solution-error">{{ uploadError }}</p>
          <footer>
            <button type="button" class="solution-button" @click="closeUpload">
              {{ t('common.btn_cancel') }}
            </button>
            <button
              type="submit"
              class="solution-button solution-button--primary"
              :disabled="uploading"
            >
              {{ uploading ? copy.demo.processing : copy.demo.submit }}
            </button>
          </footer>
        </form>
      </div>
    </transition>

    <transition name="demo-modal">
      <div v-if="selectedVideo" class="demo-modal-root">
        <button
          type="button"
          class="demo-modal-backdrop"
          :aria-label="t('common.btn_cancel')"
          @click="selectedVideo = null"
        ></button>
        <article class="demo-modal demo-video-detail">
          <header>
            <h2>{{ selectedVideo.title }}</h2>
            <button
              type="button"
              :aria-label="t('common.btn_cancel')"
              @click="selectedVideo = null"
            >
              ×
            </button>
          </header>
          <div class="demo-video-player">
            <span>▶</span>
            <small>CONTENT PREVIEW · {{ selectedVideo.fileName }}</small>
          </div>
          <dl>
            <div>
              <dt>{{ copy.demo.published }}</dt>
              <dd>{{ formatNumber(selectedVideo.views) }}</dd>
            </div>
            <div>
              <dt>{{ t('home_page.metric_scans') }}</dt>
              <dd>{{ formatNumber(selectedVideo.scans) }}</dd>
            </div>
          </dl>
          <button
            type="button"
            class="solution-button solution-button--primary"
            @click="openQr(selectedVideo.id)"
          >
            {{ copy.demo.viewQr }}
          </button>
        </article>
      </div>
    </transition>

    <transition name="demo-modal">
      <div v-if="previewContent" class="demo-modal-root">
        <button
          type="button"
          class="demo-modal-backdrop"
          :aria-label="t('common.btn_cancel')"
          @click="closePreview"
        ></button>
        <article class="demo-modal demo-video-detail">
          <header>
            <h2>{{ previewContent.title }}</h2>
            <button
              type="button"
              :aria-label="t('common.btn_cancel')"
              @click="closePreview"
            >
              ×
            </button>
          </header>
          <div class="demo-video-player">
            <span>▶</span>
            <small>{{ previewContent.description }}</small>
          </div>
          <router-link
            class="solution-button solution-button--primary"
            to="/secure/overview"
          >
            {{ t('common_nav.open_workspace') }}
          </router-link>
        </article>
      </div>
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
import QRCodeStyling from 'qr-code-styling';
import { useI18n } from '@/intl/i18n';
import { useRoute, useRouter } from '@/hooks/use-router';
import GuestAccessPanel from '@/components/guest-access-panel.vue';
import type { GuestAccessContext } from '@/utils/guest-access-copy';
import { useSolutionsCopy } from './solutions-copy';

type DemoTab =
  | 'overview'
  | 'videos'
  | 'qr'
  | 'pages'
  | 'audience'
  | 'materials'
  | 'settings';
type DemoRange = 7 | 30;
type DemoView =
  | 'overview'
  | 'library'
  | 'columns'
  | 'albums'
  | 'categories'
  | 'recycle-bin'
  | 'qr'
  | 'manage'
  | 'create'
  | 'list'
  | 'messages'
  | 'tags'
  | 'assets'
  | 'material-categories'
  | 'profile'
  | 'members'
  | 'password';

interface DemoVideo {
  id: string;
  title: string;
  fileName: string;
  status: 'published' | 'processing';
  views: number;
  scans: number;
  createdAt: string;
}

interface DemoLead {
  id: string;
  name: string;
  email: string;
  source: string;
}

interface DemoMaterial {
  id: string;
  name: string;
  kind: string;
  size: string;
  createdAt: string;
}

interface DemoNamedItem {
  id: string;
  name: string;
  meta: string;
}

interface DemoState {
  updatedAt: number;
  videos: DemoVideo[];
  leads: DemoLead[];
  materials: DemoMaterial[];
  columns: DemoNamedItem[];
  albums: DemoNamedItem[];
  videoCategories: DemoNamedItem[];
  recycleBin: DemoVideo[];
  tags: DemoNamedItem[];
  materialCategories: DemoNamedItem[];
  members: DemoNamedItem[];
  page: {
    title: string;
    subtitle: string;
    cta: string;
    accent: string;
    published: boolean;
    views: number;
    scans: number;
  };
  settings: {
    workspaceName: string;
    playbackDomain: string;
    footerText: string;
    analytics: boolean;
    qrAlerts: boolean;
  };
}

const props = withDefaults(
  defineProps<{
    initialTab?: DemoTab;
    initialView?: DemoView;
  }>(),
  {
    initialTab: 'overview',
    initialView: 'overview'
  }
);
const STORAGE_KEY = 'qrveo-public-demo-v1';
const { t } = useI18n();
const copy = useSolutionsCopy();
const route = useRoute();
const router = useRouter();
const activeTab = computed<DemoTab>(() => props.initialTab);
const guestAccessContext = computed<GuestAccessContext>(() => {
  if (activeTab.value === 'videos') return 'videos';
  if (activeTab.value === 'pages') return 'pages';
  if (activeTab.value === 'audience') return 'users';
  if (activeTab.value === 'materials') return 'materials';
  if (activeTab.value === 'settings') return 'account';
  return 'overview';
});
const chartRange = ref<DemoRange>(7);
const refreshing = ref(false);
const statusMessage = ref('');
const videoSearch = ref('');
const videoStatus = ref('all');
const leadSearch = ref('');
const uploadOpen = ref(false);
const uploadTitle = ref('');
const uploadFile = ref<File | null>(null);
const uploadError = ref('');
const uploading = ref(false);
const selectedVideo = ref<DemoVideo | null>(null);
const selectedContentId = ref('video-1');
const qrHost = ref<HTMLElement | null>(null);
const qrCopyStatus = ref('');
const materialInput = ref<HTMLInputElement | null>(null);
const previewContent = ref<ReturnType<typeof findQrContent> | null>(null);
const leadForm = reactive({ name: '', email: '' });
const leadError = ref('');
const newItemName = ref('');
const passwordForm = reactive({
  current: '',
  next: '',
  confirm: ''
});
const passwordError = ref('');
let qrCode: QRCodeStyling | null = null;
let statusTimer: number | null = null;

function createInitialState(): DemoState {
  return {
    updatedAt: Date.now(),
    videos: [
      {
        id: 'video-1',
        title: '新品安装与使用指南',
        fileName: 'product-guide.mp4',
        status: 'published',
        views: 12840,
        scans: 4280,
        createdAt: '2026-10-26'
      },
      {
        id: 'video-2',
        title: '门店培训 · 标准服务流程',
        fileName: 'store-training.mp4',
        status: 'published',
        views: 6240,
        scans: 1960,
        createdAt: '2026-10-25'
      },
      {
        id: 'video-3',
        title: '售后排查 60 秒',
        fileName: 'support-check.mp4',
        status: 'published',
        views: 3380,
        scans: 1120,
        createdAt: '2026-10-24'
      }
    ],
    leads: [
      {
        id: 'lead-1',
        name: 'Andrea López',
        email: 'andrea@example.com',
        source: 'QR Landing'
      },
      {
        id: 'lead-2',
        name: 'Carlos Ruiz',
        email: 'carlos@example.com',
        source: 'Product Guide'
      },
      {
        id: 'lead-3',
        name: 'María Chen',
        email: 'maria@example.com',
        source: 'Training'
      }
    ],
    materials: [
      {
        id: 'material-1',
        name: 'product-cover.png',
        kind: 'PNG',
        size: '2.4 MB',
        createdAt: '10-25'
      },
      {
        id: 'material-2',
        name: 'installation-guide.pdf',
        kind: 'PDF',
        size: '8.1 MB',
        createdAt: '10-25'
      },
      {
        id: 'material-3',
        name: 'brand-music.mp3',
        kind: 'MP3',
        size: '4.7 MB',
        createdAt: '10-24'
      }
    ],
    columns: [
      { id: 'column-1', name: '产品使用课堂', meta: '12 videos' },
      { id: 'column-2', name: '售后支持专区', meta: '8 videos' }
    ],
    albums: [
      { id: 'album-1', name: '2026 新品发布', meta: '6 videos' },
      { id: 'album-2', name: '门店培训合集', meta: '9 videos' }
    ],
    videoCategories: [
      { id: 'video-category-1', name: '安装教程', meta: '5 videos' },
      { id: 'video-category-2', name: '产品介绍', meta: '7 videos' },
      { id: 'video-category-3', name: '售后支持', meta: '3 videos' }
    ],
    recycleBin: [
      {
        id: 'deleted-1',
        title: '旧版产品介绍',
        fileName: 'legacy-intro.mp4',
        status: 'published',
        views: 860,
        scans: 140,
        createdAt: '2026-10-20'
      }
    ],
    tags: [
      { id: 'tag-1', name: '高意向', meta: '68 users' },
      { id: 'tag-2', name: '已完成培训', meta: '42 users' },
      { id: 'tag-3', name: '零售门店', meta: '31 users' }
    ],
    materialCategories: [
      { id: 'material-category-1', name: '产品图片', meta: '1 asset' },
      { id: 'material-category-2', name: '安装文档', meta: '1 asset' }
    ],
    members: [
      { id: 'member-1', name: 'Content Admin', meta: 'admin@example.com' },
      { id: 'member-2', name: 'Store Operator', meta: 'operator@example.com' }
    ],
    page: {
      title: '让每一次扫码，都成为一次有效沟通',
      subtitle:
        '把产品视频、安装指南和咨询入口放在同一个页面，让用户扫码后立即获得所需信息。',
      cta: '查看安装教程',
      accent: '#0F766E',
      published: true,
      views: 2840,
      scans: 960
    },
    settings: {
      workspaceName: 'QRVidea Demo Workspace',
      playbackDomain: 'https://demo-video.example.com',
      footerText: 'Powered by QRVidea · Public demo',
      analytics: true,
      qrAlerts: true
    }
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const initial = createInitialState();
    return {
      ...initial,
      ...parsed,
      page: { ...initial.page, ...(parsed.page || {}) },
      settings: { ...initial.settings, ...(parsed.settings || {}) },
      videos: Array.isArray(parsed.videos) ? parsed.videos : initial.videos,
      leads: Array.isArray(parsed.leads) ? parsed.leads : initial.leads,
      materials: Array.isArray(parsed.materials)
        ? parsed.materials
        : initial.materials,
      columns: Array.isArray(parsed.columns) ? parsed.columns : initial.columns,
      albums: Array.isArray(parsed.albums) ? parsed.albums : initial.albums,
      videoCategories: Array.isArray(parsed.videoCategories)
        ? parsed.videoCategories
        : initial.videoCategories,
      recycleBin: Array.isArray(parsed.recycleBin)
        ? parsed.recycleBin
        : initial.recycleBin,
      tags: Array.isArray(parsed.tags) ? parsed.tags : initial.tags,
      materialCategories: Array.isArray(parsed.materialCategories)
        ? parsed.materialCategories
        : initial.materialCategories,
      members: Array.isArray(parsed.members) ? parsed.members : initial.members
    } as DemoState;
  } catch {
    return createInitialState();
  }
}

const demoState = ref<DemoState>(loadState());

const tabs = computed<Array<{ id: DemoTab; label: string; path: string }>>(
  () => [
    {
      id: 'overview',
      label: t('nav_sidebar.overview'),
      path: '/solutions/demo/overview'
    },
    {
      id: 'videos',
      label: t('home_page.module_video_title'),
      path: '/solutions/demo/videos'
    },
    {
      id: 'qr',
      label: 'QR',
      path: '/solutions/demo/qr'
    },
    {
      id: 'pages',
      label: t('home_page.module_page_title'),
      path: '/solutions/demo/pages'
    },
    {
      id: 'audience',
      label: t('home_page.module_user_title'),
      path: '/solutions/demo/users'
    },
    {
      id: 'materials',
      label: t('home_page.module_media_title'),
      path: '/solutions/demo/materials'
    },
    {
      id: 'settings',
      label: t('common_nav.settings'),
      path: '/solutions/demo/settings'
    }
  ]
);

const viewTitleKey = computed(() => {
  switch (props.initialView) {
    case 'library':
      return 'nav_sidebar.video';
    case 'columns':
      return 'nav_sidebar.column';
    case 'albums':
      return 'nav_sidebar.album';
    case 'categories':
      return 'nav_sidebar.content_category';
    case 'recycle-bin':
      return 'nav_sidebar.recycle_bin';
    case 'qr':
      return 'home_page.module_video_title';
    case 'manage':
      return 'nav_sidebar.custom_page_manage';
    case 'create':
      return 'nav_sidebar.custom_page_create';
    case 'list':
      return 'nav_sidebar.user_list';
    case 'messages':
      return 'nav_sidebar.info_collection';
    case 'tags':
      return 'nav_sidebar.user_tags';
    case 'assets':
      return 'nav_sidebar.material_manage';
    case 'material-categories':
      return 'nav_sidebar.material_categories';
    case 'profile':
      return 'nav_sidebar.account_info';
    case 'members':
      return 'nav_sidebar.sub_accounts';
    case 'password':
      return 'nav_sidebar.change_password';
    default:
      return 'nav_sidebar.overview';
  }
});

const pageHeading = computed(() => t(viewTitleKey.value));

const pageLead = computed(() => {
  switch (activeTab.value) {
    case 'videos':
      return copy.value.demo.videoLead;
    case 'qr':
      return copy.value.demo.qrLead;
    case 'pages':
      return copy.value.demo.pageLead;
    case 'audience':
      return copy.value.demo.audienceLead;
    case 'materials':
      return copy.value.demo.materialLead;
    case 'settings':
      return copy.value.demo.settingsLead;
    default:
      return copy.value.demo.overviewLead;
  }
});

const ranges: DemoRange[] = [7, 30];

const overviewTotals = computed(() => {
  const videos = demoState.value.videos;
  const page = demoState.value.page;
  const views =
    videos.reduce((total, video) => total + Number(video.views || 0), 0) +
    (page.published ? Number(page.views || 0) : 0);
  const scans =
    videos.reduce((total, video) => total + Number(video.scans || 0), 0) +
    (page.published ? Number(page.scans || 0) : 0);
  const subscribers = demoState.value.leads.length;
  return {
    views,
    scans,
    subscribers,
    conversion: scans > 0 ? (subscribers / scans) * 100 : 0
  };
});

const metrics = computed(() => {
  const totals = overviewTotals.value;
  const syncLabel = t('home_page.demo_sync');
  return [
    {
      label: t('home_page.metric_views'),
      value: formatNumber(totals.views),
      delta: syncLabel
    },
    {
      label: t('home_page.metric_scans'),
      value: formatNumber(totals.scans),
      delta: syncLabel
    },
    {
      label: t('home_page.metric_conversion'),
      value: `${totals.conversion.toFixed(1)}%`,
      delta: syncLabel
    },
    {
      label: t('home_page.metric_subscribers'),
      value: formatNumber(totals.subscribers),
      delta: syncLabel
    }
  ];
});

const chartValues = computed(() => {
  const page = demoState.value.page;
  const source = [
    ...demoState.value.videos.map((video) => Number(video.scans || 0)),
    ...(page.published ? [Number(page.scans || 0)] : [])
  ].slice(-chartRange.value);
  const values = [
    ...Array(Math.max(0, chartRange.value - source.length)).fill(0),
    ...source
  ];
  const max = Math.max(...values, 1);
  return values.map((value) =>
    value > 0 ? Math.max(8, Math.round((value / max) * 100)) : 0
  );
});

const filteredVideos = computed(() => {
  const keyword = videoSearch.value.toLowerCase();
  return demoState.value.videos.filter((video) => {
    const matchesKeyword =
      !keyword ||
      video.title.toLowerCase().includes(keyword) ||
      video.fileName.toLowerCase().includes(keyword);
    const matchesStatus =
      videoStatus.value === 'all' || video.status === videoStatus.value;
    return matchesKeyword && matchesStatus;
  });
});

const videoSubviewItems = computed<DemoNamedItem[]>(() => {
  if (props.initialView === 'columns') return demoState.value.columns;
  if (props.initialView === 'albums') return demoState.value.albums;
  if (props.initialView === 'categories')
    return demoState.value.videoCategories;
  return [];
});

const pageList = computed(() => [
  {
    id: 'page-current',
    title: demoState.value.page.title,
    status: demoState.value.page.published
      ? copy.value.demo.pagePublished
      : copy.value.demo.pageDraft,
    updatedAt: '10-26'
  },
  {
    id: 'page-2',
    title: '产品安装与售后指南',
    status: copy.value.demo.pagePublished,
    updatedAt: '10-24'
  },
  {
    id: 'page-3',
    title: '门店培训报名页',
    status: copy.value.demo.pageDraft,
    updatedAt: '10-22'
  }
]);

const filteredLeads = computed(() => {
  const keyword = leadSearch.value.toLowerCase();
  if (!keyword) return demoState.value.leads;
  return demoState.value.leads.filter(
    (lead) =>
      lead.name.toLowerCase().includes(keyword) ||
      lead.email.toLowerCase().includes(keyword)
  );
});

const qrContents = computed(() => [
  ...demoState.value.videos.map((video) => ({
    id: video.id,
    title: video.title,
    typeLabel: t('home_page.module_video_title'),
    description: video.fileName,
    views: video.views,
    scans: video.scans
  })),
  {
    id: 'page-1',
    title: demoState.value.page.title,
    typeLabel: t('home_page.module_page_title'),
    description: demoState.value.page.subtitle,
    views: demoState.value.page.views,
    scans: demoState.value.page.scans
  }
]);

const selectedContent = computed(
  () =>
    qrContents.value.find((item) => item.id === selectedContentId.value) ||
    qrContents.value[0]
);

const qrUrl = computed(() => {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}#/solutions/demo/overview?preview=${encodeURIComponent(
    selectedContentId.value
  )}`;
});

const activity = computed(() => [
  {
    time: '10:42',
    title: demoState.value.videos[0]?.title || '',
    detail: `${formatNumber(demoState.value.videos[0]?.scans || 0)} ${t(
      'home_page.metric_scans'
    )}`
  },
  {
    time: '09:18',
    title: demoState.value.leads[0]?.name || '',
    detail: demoState.value.leads[0]?.email || ''
  },
  {
    time: '08:56',
    title: demoState.value.page.title,
    detail: demoState.value.page.published
      ? copy.value.demo.pagePublished
      : copy.value.demo.pageDraft
  }
]);

function findQrContent(id: string) {
  return qrContents.value.find((item) => item.id === id) || null;
}

function formatNumber(value: number) {
  return Number(value || 0).toLocaleString();
}

function showStatus(message: string) {
  statusMessage.value = `${copy.value.demo.badge} · ${message}`;
  if (statusTimer) window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    statusMessage.value = '';
  }, 2200);
}

async function switchTab(tab: DemoTab) {
  const target = tabs.value.find((item) => item.id === tab);
  if (target) {
    await router.push(target.path);
  }
  if (tab === 'qr') {
    await nextTick();
    renderQr();
  }
}

function setRange(range: DemoRange) {
  chartRange.value = range;
}

async function refreshDemo() {
  refreshing.value = true;
  await new Promise((resolve) => window.setTimeout(resolve, 550));
  demoState.value = loadState();
  demoState.value.updatedAt = Date.now();
  refreshing.value = false;
  showStatus(copy.value.demo.refreshed);
}

function syncDemoFromStorage() {
  demoState.value = loadState();
}

function handleDemoStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY) {
    syncDemoFromStorage();
  }
}

function handleOverviewRefresh() {
  void refreshDemo();
}

function openUpload() {
  uploadTitle.value = '';
  uploadFile.value = null;
  uploadError.value = '';
  uploadOpen.value = true;
}

function closeUpload() {
  if (uploading.value) return;
  uploadOpen.value = false;
}

function pickUploadFile(event: Event) {
  const target = event.target as HTMLInputElement;
  uploadFile.value = target.files?.[0] || null;
}

async function submitUpload() {
  if (!uploadTitle.value || !uploadFile.value) {
    uploadError.value = copy.value.demo.required;
    return;
  }
  uploading.value = true;
  uploadError.value = '';
  const id = `video-${Date.now()}`;
  const video: DemoVideo = {
    id,
    title: uploadTitle.value,
    fileName: uploadFile.value.name,
    status: 'processing',
    views: 0,
    scans: 0,
    createdAt: new Date().toISOString().slice(0, 10)
  };
  demoState.value.videos.unshift(video);
  demoState.value.updatedAt = Date.now();
  await new Promise((resolve) => window.setTimeout(resolve, 900));
  const created = demoState.value.videos.find((item) => item.id === id);
  if (created) {
    created.status = 'published';
    created.views = 1;
    created.scans = 1;
  }
  uploading.value = false;
  uploadOpen.value = false;
  showStatus(copy.value.demo.published);
  if (activeTab.value !== 'videos') {
    await switchTab('videos');
  }
}

function openVideo(video: DemoVideo) {
  selectedVideo.value = video;
}

async function openQr(contentId: string) {
  selectedVideo.value = null;
  selectedContentId.value = contentId;
  await router.push('/solutions/demo/qr');
  await nextTick();
  renderQr();
}

function renderQr() {
  if (!qrHost.value || !qrUrl.value) return;
  const options = {
    width: 210,
    height: 210,
    margin: 8,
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
  } else {
    qrCode.update(options);
  }
}

async function copyQrLink() {
  try {
    await navigator.clipboard.writeText(qrUrl.value);
    qrCopyStatus.value = copy.value.common.copied;
  } catch {
    qrCopyStatus.value = copy.value.common.copyFailed;
  }
  window.setTimeout(() => {
    qrCopyStatus.value = '';
  }, 1600);
}

async function downloadQr() {
  await qrCode?.download({
    name: `qrveo-demo-${selectedContentId.value}`,
    extension: 'png'
  });
}

function saveDemoPage() {
  demoState.value.page.published = true;
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.saved);
  nextTick(renderQr);
}

function addVideoSubviewItem() {
  const name = newItemName.value.trim();
  if (!name) return;
  const item = { id: `item-${Date.now()}`, name, meta: '0 videos' };
  if (props.initialView === 'columns') {
    demoState.value.columns.unshift(item);
  } else if (props.initialView === 'albums') {
    demoState.value.albums.unshift(item);
  } else if (props.initialView === 'categories') {
    demoState.value.videoCategories.unshift(item);
  }
  newItemName.value = '';
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.added);
}

function restoreRecycleItem(video: DemoVideo) {
  demoState.value.recycleBin = demoState.value.recycleBin.filter(
    (item) => item.id !== video.id
  );
  demoState.value.videos.unshift({
    ...video,
    id: `video-${Date.now()}`,
    status: 'published'
  });
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.pagePublished);
}

async function createDemoPage() {
  demoState.value.page.title = '新的内容聚合页';
  demoState.value.page.subtitle = '在这里组合视频、资料与行动按钮。';
  demoState.value.page.cta = '了解更多';
  await router.push('/solutions/demo/pages/create');
}

async function editDemoPage(page: { title: string }) {
  demoState.value.page.title = page.title;
  await router.push('/solutions/demo/pages/create');
}

function saveSettings() {
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.settingsSaved);
}

function addTag() {
  const name = newItemName.value.trim();
  if (!name) return;
  demoState.value.tags.unshift({
    id: `tag-${Date.now()}`,
    name,
    meta: '0 users'
  });
  newItemName.value = '';
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.added);
}

function addMaterialCategory() {
  const name = newItemName.value.trim();
  if (!name) return;
  demoState.value.materialCategories.unshift({
    id: `material-category-${Date.now()}`,
    name,
    meta: '0 assets'
  });
  newItemName.value = '';
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.added);
}

function addMember() {
  const name = newItemName.value.trim();
  if (!name) return;
  demoState.value.members.unshift({
    id: `member-${Date.now()}`,
    name,
    meta: 'pending@example.com'
  });
  newItemName.value = '';
  demoState.value.updatedAt = Date.now();
  showStatus(copy.value.demo.added);
}

function savePassword() {
  passwordError.value = '';
  if (
    !passwordForm.current ||
    passwordForm.next.length < 5 ||
    passwordForm.next !== passwordForm.confirm
  ) {
    passwordError.value = copy.value.demo.required;
    return;
  }
  passwordForm.current = '';
  passwordForm.next = '';
  passwordForm.confirm = '';
  showStatus(copy.value.demo.settingsSaved);
}

function addLead() {
  leadError.value = '';
  if (
    leadForm.name.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(leadForm.email)
  ) {
    leadError.value = copy.value.demo.required;
    return;
  }
  demoState.value.leads.unshift({
    id: `lead-${Date.now()}`,
    name: leadForm.name,
    email: leadForm.email,
    source: 'Website'
  });
  demoState.value.updatedAt = Date.now();
  leadForm.name = '';
  leadForm.email = '';
  showStatus(copy.value.demo.added);
}

function addMaterial(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const extension = file.name.split('.').pop()?.toUpperCase() || 'FILE';
  demoState.value.materials.unshift({
    id: `material-${Date.now()}`,
    name: file.name,
    kind: extension,
    size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
    createdAt: new Date().toISOString().slice(5, 10)
  });
  demoState.value.updatedAt = Date.now();
  input.value = '';
  showStatus(copy.value.demo.materialAdded);
}

function closePreview() {
  previewContent.value = null;
  history.replaceState(null, '', `${location.pathname}#/solutions/demo`);
}

async function resetDemo() {
  if (!window.confirm(copy.value.demo.resetConfirm)) return;
  demoState.value = createInitialState();
  selectedVideo.value = null;
  await router.push('/solutions/demo/overview');
  showStatus(copy.value.demo.resetDone);
  nextTick(renderQr);
}

watch(
  demoState,
  (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // The demo remains usable when browser storage is unavailable.
    }
  },
  { deep: true }
);

watch(
  () => props.initialTab,
  (tab) => {
    if (tab === 'qr') {
      nextTick(renderQr);
    }
  }
);

onMounted(() => {
  window.addEventListener('storage', handleDemoStorage);
  window.addEventListener('overview:refresh', handleOverviewRefresh);
  const preview = String(route.query.preview || '');
  if (preview) {
    previewContent.value = findQrContent(preview);
  }
  nextTick(renderQr);
});

onBeforeUnmount(() => {
  window.removeEventListener('storage', handleDemoStorage);
  window.removeEventListener('overview:refresh', handleOverviewRefresh);
});
</script>

<style scoped lang="scss">
.demo-hero {
  padding-right: min(260px, 28%);
}

.demo-safety {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 18px;
  color: #64748B;
  font-size: 11px;
}

.demo-safety span {
  display: inline-flex;
  width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #F8FAFC;
  color: #115E59;
  font-size: 10px;
  font-weight: 800;
}

.demo-status {
  position: fixed;
  z-index: 200;
  right: 24px;
  bottom: 24px;
  padding: 11px 15px;
  border-radius: 12px;
  background: #172554;
  color: #FFFFFF;
  font-size: 11px;
  box-shadow: 0 14px 34px rgb(23 37 84 / 20%);
}

.demo-panel {
  min-height: 460px;
  margin-top: 30px;
}

.demo-panel h2 {
  margin: 0;
  color: #172554;
  font-size: 26px;
  letter-spacing: -0.035em;
}

.demo-kpi span {
  color: #64748B;
  font-size: 10px;
}

.demo-kpi strong {
  display: block;
  margin-top: 14px;
  color: #172554;
  font-size: clamp(26px, 3vw, 38px);
}

.demo-kpi small {
  display: block;
  margin-top: 8px;
  color: #115E59;
  font-size: 10px;
}

.demo-overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.75fr);
  gap: 14px;
  margin-top: 14px;
}

.demo-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.demo-panel-head h3 {
  margin-top: 0;
}

.demo-segmented {
  display: flex;
  gap: 4px;
}

.demo-segmented button {
  min-width: 34px;
  height: 30px;
  border: 1px solid #E7F5F3;
  border-radius: 8px;
  background: #FFFFFF;
  color: #64748B;
  font: 650 10px/1 inherit;
  cursor: pointer;
}

.demo-segmented button.is-active {
  border-color: #172554;
  background: #172554;
  color: #FFFFFF;
}

.demo-bars {
  display: flex;
  height: 220px;
  align-items: flex-end;
  gap: 8px;
  margin-top: 24px;
  padding: 18px 4px 0;
  border-top: 1px solid #E7F5F3;
}

.demo-bars i {
  flex: 1;
  min-width: 8px;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(180deg, #0F766E, #14B8A6);
  transition: height 220ms ease;
}

.demo-quick-actions {
  display: grid;
  gap: 7px;
  margin-top: 16px;
}

.demo-quick-actions button {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid #E7F5F3;
  border-radius: 10px;
  background: #F8FAFC;
  color: #172554;
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}

.demo-quick-actions button:hover {
  border-color: #14B8A6;
  background: #F1F5F9;
  color: #0F766E;
}

.demo-quick-actions span {
  color: #0F766E;
  font-size: 9px;
  font-weight: 750;
}

.demo-activity {
  margin-top: 14px;
}

.demo-activity__row {
  display: grid;
  grid-template-columns: 50px minmax(0, 1fr) minmax(140px, 0.6fr);
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid #E7F5F3;
  color: #64748B;
  font-size: 10.5px;
}

.demo-activity__row strong {
  color: #172554;
}

.demo-activity__row small {
  text-align: right;
}

.demo-filter-row {
  display: flex;
  gap: 9px;
  margin-bottom: 14px;
}

.demo-filter-row input,
.demo-filter-row select,
.demo-field input,
.demo-field textarea,
.demo-select-label select {
  width: 100%;
  min-height: 42px;
  padding: 9px 12px;
  border: 1px solid #E7F5F3;
  border-radius: 10px;
  background: #FFFFFF;
  color: #172554;
  font: inherit;
  font-size: 12px;
  outline: none;
}

.demo-filter-row input:focus,
.demo-filter-row select:focus,
.demo-field input:focus,
.demo-field textarea:focus,
.demo-select-label select:focus {
  border-color: #14B8A6;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 9%);
}

.demo-video-list {
  display: grid;
  gap: 8px;
}

.demo-video-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) 96px 100px 100px;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border: 1px solid #E7F5F3;
  border-radius: 14px;
  background: #FFFFFF;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    transform 150ms ease;
}

.demo-video-row:hover {
  transform: translateY(-1px);
  border-color: #14B8A6;
}

.demo-video-cover {
  display: flex;
  width: 64px;
  height: 42px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background:
    radial-gradient(circle at 80% 0, rgb(15 118 110 / 22%), transparent 40%),
    #172554;
  color: #FFFFFF;
}

.demo-video-copy {
  min-width: 0;
}

.demo-video-copy strong {
  display: block;
  overflow: hidden;
  color: #172554;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.demo-video-copy small,
.demo-video-metric small {
  display: block;
  margin-top: 5px;
  color: #64748B;
  font-size: 9px;
}

.demo-video-status {
  justify-self: start;
  padding: 4px 7px;
  border-radius: 6px;
  background: #FFF7ED;
  color: #C2410C;
  font-size: 9px;
  font-weight: 650;
}

.demo-video-status.is-published {
  background: #FFF7ED;
  color: #115E59;
}

.demo-video-metric strong {
  font-size: 13px;
}

.demo-video-row > button {
  border: 0;
  background: transparent;
  color: #0F766E;
  font: 650 10px/1 inherit;
  cursor: pointer;
}

.demo-empty {
  padding: 40px;
  border: 1px dashed #E7F5F3;
  border-radius: 14px;
  color: #64748B;
  font-size: 12px;
  text-align: center;
}

.demo-qr-layout,
.demo-page-editor,
.demo-audience-layout,
.demo-settings-layout {
  display: grid;
  grid-template-columns: minmax(280px, 0.8fr) minmax(0, 1.2fr);
  gap: 14px;
}

.demo-qr-card {
  text-align: center;
}

.demo-qr-code {
  display: inline-flex;
  min-width: 226px;
  min-height: 226px;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background: #FFFFFF;
}

.demo-qr-card .solution-actions {
  justify-content: center;
}

.demo-qr-card code {
  display: block;
  overflow: hidden;
  margin-top: 12px;
  color: #64748B;
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.demo-select-label,
.demo-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: #475569;
  font-size: 11px;
  font-weight: 620;
}

.demo-field textarea {
  min-height: 96px;
  resize: vertical;
}

.demo-qr-content {
  margin-top: 20px;
}

.demo-qr-content > span {
  color: #0F766E;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.08em;
}

.demo-qr-content h3 {
  margin-top: 8px;
  color: #172554;
  font-size: 21px;
}

.demo-qr-content p {
  color: #64748B;
  font-size: 12px;
  line-height: 1.7;
}

.demo-qr-content dl,
.demo-video-detail dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 16px 0 0;
}

.demo-qr-content dl div,
.demo-video-detail dl div {
  padding: 12px;
  border-radius: 10px;
  background: #F8FAFC;
}

.demo-qr-content dt,
.demo-video-detail dt {
  color: #64748B;
  font-size: 9px;
}

.demo-qr-content dd,
.demo-video-detail dd {
  margin: 4px 0 0;
  color: #172554;
  font-size: 15px;
  font-weight: 680;
}

.demo-page-editor form {
  display: grid;
  gap: 14px;
  align-content: start;
}

.demo-landing-preview {
  display: flex;
  min-height: 420px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  background:
    radial-gradient(
      circle at 80% 0,
      color-mix(in srgb, var(--demo-accent) 15%, transparent),
      transparent 38%
    ),
    #E7F5F3;
}

.demo-landing-preview > span {
  align-self: flex-end;
  margin-bottom: 10px;
  padding: 4px 8px;
  border-radius: 999px;
  background: #F8FAFC;
  color: #115E59;
  font-size: 9px;
  font-weight: 700;
}

.demo-landing-preview__device {
  width: min(310px, 92%);
  padding: 30px 24px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background: #FFFFFF;
  text-align: center;
  box-shadow: 0 20px 50px rgb(17 94 89 / 9%);
}

.demo-landing-preview__device small {
  color: var(--demo-accent);
  font-size: 8px;
  font-weight: 750;
  letter-spacing: 0.09em;
}

.demo-landing-preview__device h3 {
  margin: 13px 0 0;
  color: #172554;
  font-size: 20px;
  line-height: 1.3;
}

.demo-landing-preview__device p {
  margin: 10px 0 0;
  color: #64748B;
  font-size: 11px;
  line-height: 1.7;
}

.demo-landing-preview__device button {
  width: 100%;
  min-height: 40px;
  margin-top: 18px;
  border: 0;
  border-radius: 9px;
  background: var(--demo-accent);
  color: #FFFFFF;
  font: 650 11px/1 inherit;
}

.demo-audience-layout {
  grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr);
}

.demo-user-list {
  display: grid;
  gap: 4px;
  margin-top: 10px;
}

.demo-user-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #E7F5F3;
}

.demo-user-row > span {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #F8FAFC;
  color: #0F766E;
  font-size: 11px;
  font-weight: 750;
}

.demo-user-row strong {
  display: block;
  color: #172554;
  font-size: 11px;
}

.demo-user-row small {
  display: block;
  margin-top: 4px;
  color: #64748B;
  font-size: 9px;
}

.demo-user-row i {
  color: #64748B;
  font-size: 9px;
  font-style: normal;
}

.demo-audience-layout form {
  display: grid;
  gap: 13px;
  align-content: start;
}

.demo-settings-layout {
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
}

.demo-settings-layout form {
  display: grid;
  gap: 14px;
  align-content: start;
}

.demo-toggle {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #475569;
  font-size: 11px;
}

.demo-toggle input {
  width: 16px;
  height: 16px;
  accent-color: #0F766E;
}

.demo-settings-preview > span {
  color: #0F766E;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.08em;
}

.demo-settings-preview h3 {
  margin-top: 10px;
  font-size: 22px;
}

.demo-settings-preview dl {
  display: grid;
  gap: 10px;
  margin: 18px 0 0;
}

.demo-settings-preview dl div {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #E7F5F3;
}

.demo-settings-preview dt {
  color: #64748B;
  font-size: 10px;
}

.demo-settings-preview dd {
  overflow-wrap: anywhere;
  margin: 0;
  color: #172554;
  font-size: 10.5px;
  font-weight: 600;
}

.demo-material-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.demo-material-head > span {
  color: #64748B;
  font-size: 10px;
}

.demo-material {
  min-height: 150px;
}

.demo-material > span {
  color: #0F766E;
  font-size: 10px;
  font-weight: 750;
}

.demo-materials h3 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.demo-modal-root {
  position: fixed;
  z-index: 400;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
}

.demo-modal-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: rgb(17 94 89 / 35%);
  backdrop-filter: blur(6px);
}

.demo-modal {
  position: relative;
  z-index: 1;
  width: min(520px, 100%);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  padding: 24px;
  border: 1px solid #E7F5F3;
  border-radius: 20px;
  background: #FFFFFF;
  box-shadow: 0 30px 90px rgb(17 94 89 / 24%);
}

.demo-modal > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 20px;
}

.demo-modal h2 {
  margin: 0;
  color: #172554;
  font-size: 23px;
  letter-spacing: -0.03em;
}

.demo-modal > header button {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid #F1F5F9;
  border-radius: 9px;
  background: #F8FAFC;
  color: #172554;
  font-size: 23px;
  cursor: pointer;
}

.demo-modal form,
.demo-modal > .demo-field {
  display: grid;
  gap: 14px;
}

.demo-modal footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}

.demo-file-field {
  display: flex;
  min-height: 90px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 6px;
  border: 1px dashed #14B8A6;
  border-radius: 13px;
  background: #F8FAFC;
  color: #64748B;
  cursor: pointer;
}

.demo-file-field strong {
  color: #172554;
  font-size: 12px;
}

.demo-file-field span {
  font-size: 10px;
}

.demo-file-field input {
  display: none;
}

.demo-video-player {
  display: flex;
  min-height: 220px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
  border-radius: 15px;
  background:
    radial-gradient(circle at 80% 0, rgb(15 118 110 / 20%), transparent 36%),
    #172554;
  color: #FFFFFF;
}

.demo-video-player span {
  display: inline-flex;
  width: 52px;
  height: 52px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgb(255 255 255 / 12%);
}

.demo-video-player small {
  color: rgb(255 255 255 / 60%);
}

.demo-video-detail > .solution-button {
  width: 100%;
  margin-top: 16px;
}

.demo-modal-enter-active,
.demo-modal-leave-active {
  transition: opacity 170ms ease;
}

.demo-modal-enter,
.demo-modal-leave-to {
  opacity: 0;
}

.demo-inline-add {
  display: flex;
  gap: 9px;
  margin-top: 18px;
}

.demo-inline-add input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 9px 12px;
  border: 1px solid #E7F5F3;
  border-radius: 10px;
  font: inherit;
  font-size: 12px;
  outline: none;
}

.demo-inline-add input:focus {
  border-color: #14B8A6;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 9%);
}

.demo-recycle-list {
  padding: 8px 20px;
}

.demo-recycle-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(190px, 0.6fr) 80px;
  align-items: center;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid #E7F5F3;
  color: #172554;
  font-size: 12px;
}

.demo-recycle-row:last-child {
  border-bottom: 0;
}

.demo-recycle-row small {
  color: #64748B;
  font-size: 10px;
}

.demo-recycle-row button,
.demo-page-manage__card button {
  border: 0;
  background: transparent;
  color: #0F766E;
  font: 650 10px/1 inherit;
  cursor: pointer;
}

.demo-collection-card {
  min-height: 150px;
}

.demo-collection-card h3 {
  margin-top: 18px;
}

.demo-page-manage__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  color: #64748B;
  font-size: 10px;
}

.demo-page-manage__card > span {
  color: #115E59;
  font-size: 9px;
  font-weight: 700;
}

.demo-page-manage__card h3 {
  margin-top: 14px;
}

.demo-page-manage__card button {
  margin-top: 16px;
  padding: 0;
}

.demo-message-list {
  padding: 8px 20px;
}

.demo-message-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 110px 58px;
  align-items: center;
  gap: 11px;
  padding: 12px 0;
  border-bottom: 1px solid #E7F5F3;
}

.demo-message-row > span,
.demo-member-card > span {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #F8FAFC;
  color: #0F766E;
  font-size: 11px;
  font-weight: 750;
}

.demo-message-row strong {
  display: block;
  color: #172554;
  font-size: 11px;
}

.demo-message-row small {
  display: block;
  margin-top: 4px;
  color: #64748B;
  font-size: 9px;
}

.demo-message-row i {
  color: #64748B;
  font-size: 9px;
  font-style: normal;
}

.demo-message-row button {
  border: 0;
  background: transparent;
  color: #0F766E;
  font: 650 10px/1 inherit;
  cursor: pointer;
}

.demo-tag-layout {
  display: flex;
  flex-direction: column;
}

.demo-tag-card {
  min-height: 130px;
}

.demo-tag-card > span {
  color: #0F766E;
  font-size: 22px;
  font-weight: 700;
}

.demo-tag-card h3 {
  margin-top: 8px;
}

.demo-member-layout {
  display: flex;
  flex-direction: column;
}

.demo-member-card {
  display: flex;
  align-items: center;
  gap: 13px;
}

.demo-member-card h3 {
  margin: 0;
  font-size: 14px;
}

.demo-member-card p {
  margin: 5px 0 0;
}

.demo-password-form {
  display: grid;
  max-width: 540px;
  gap: 14px;
}

@media (width <= 900px) {
  .demo-overview-grid,
  .demo-qr-layout,
  .demo-page-editor,
  .demo-audience-layout,
  .demo-settings-layout {
    grid-template-columns: 1fr;
  }

  .demo-video-row {
    grid-template-columns: 54px minmax(0, 1fr) 86px;
  }

  .demo-video-metric,
  .demo-video-row > button {
    display: none;
  }

  .demo-recycle-row,
  .demo-message-row {
    grid-template-columns: 34px minmax(0, 1fr);
  }

  .demo-recycle-row > span,
  .demo-message-row > div {
    grid-column: 2;
  }

  .demo-recycle-row small,
  .demo-recycle-row button,
  .demo-message-row i,
  .demo-message-row button {
    grid-column: 2;
  }
}

@media (width <= 640px) {
  .demo-hero {
    padding-right: 20px;
  }

  .demo-filter-row {
    flex-direction: column;
  }

  .demo-inline-add {
    flex-direction: column;
  }

  .demo-video-row {
    grid-template-columns: 48px minmax(0, 1fr);
  }

  .demo-video-status {
    grid-column: 2;
  }

  .demo-activity__row {
    grid-template-columns: 44px minmax(0, 1fr);
  }

  .demo-activity__row small {
    grid-column: 2;
    text-align: left;
  }
}

@media (prefers-reduced-motion: reduce) {
  .demo-bars i,
  .demo-video-row,
  .demo-modal-enter-active,
  .demo-modal-leave-active {
    transition: none;
  }
}
</style>
