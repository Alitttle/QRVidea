<template>
  <div class="page-template-center">
    <guest-access-panel v-if="guestMode" context="pages" compact />

    <section class="template-hero">
      <div class="template-hero__copy">
        <span class="template-eyebrow">
          <i aria-hidden="true"></i>
          {{ t('custom_page_create.eyebrow') }}
        </span>
        <h1>{{ t('custom_page_create.title') }}</h1>
        <p>{{ t('custom_page_create.subtitle') }}</p>

        <div class="template-hero__actions">
          <button
            type="button"
            class="template-button template-button--primary"
            @click="useBlank"
          >
            <span>{{ t('custom_page_create.blank_create') }}</span>
            <span aria-hidden="true">＋</span>
          </button>
          <router-link
            class="template-button template-button--ghost"
            :to="managePath"
          >
            {{ t('custom_page_create.manage') }}
          </router-link>
        </div>

        <div class="template-metrics" aria-label="Template statistics">
          <div>
            <strong>{{ PAGE_TEMPLATES.length }}</strong>
            <span>{{ t('custom_page_create.template_count') }}</span>
          </div>
          <div>
            <strong>{{ TEMPLATE_CATEGORIES.length }}</strong>
            <span>{{ t('custom_page_create.category_count') }}</span>
          </div>
          <div>
            <strong>{{ totalPageStructures }}</strong>
            <span>{{ t('custom_page_create.page_count') }}</span>
          </div>
        </div>
      </div>

      <div class="template-hero__visual" aria-hidden="true">
        <div class="template-visual-window">
          <div class="template-visual-window__bar">
            <i></i>
            <i></i>
            <i></i>
            <span>QRVeo Page Studio</span>
          </div>
          <div class="template-visual-window__body">
            <div class="template-visual-sidebar">
              <i></i>
              <i></i>
              <i></i>
              <i></i>
            </div>
            <div class="template-visual-canvas">
              <div class="template-visual-canvas__hero">
                <span></span>
                <strong></strong>
                <small></small>
                <em></em>
              </div>
              <div class="template-visual-canvas__cards">
                <i></i>
                <i></i>
                <i></i>
              </div>
            </div>
          </div>
        </div>
        <span class="template-float template-float--one">VISUAL</span>
        <span class="template-float template-float--two">QR READY</span>
      </div>
    </section>

    <section class="template-toolbar">
      <label class="template-search">
        <span aria-hidden="true">⌕</span>
        <input
          v-model="keyword"
          type="search"
          :placeholder="t('custom_page_create.search_placeholder')"
          autocomplete="off"
        />
        <button
          v-if="keyword"
          type="button"
          aria-label="Clear search"
          @click="keyword = ''"
        >
          ×
        </button>
      </label>

      <div class="template-categories">
        <button
          type="button"
          :class="{ 'is-active': activeCategory === 'ALL' }"
          @click="activeCategory = 'ALL'"
        >
          {{ t('custom_page_create.all_templates') }}
        </button>
        <button
          v-for="category in TEMPLATE_CATEGORIES"
          :key="category"
          type="button"
          :class="{ 'is-active': activeCategory === category }"
          @click="activeCategory = category"
        >
          {{ categoryLabel(category) }}
        </button>
      </div>
    </section>

    <div class="template-result-head">
      <div>
        <span>{{ t('custom_page_create.template_count') }}</span>
        <h2>
          {{ t('custom_page_create.title') }}
          <small>{{ filtered.length }}</small>
        </h2>
      </div>
      <p>
        {{
          t('custom_page_template_modal.footer_templates', {
            shown: filtered.length,
            total: PAGE_TEMPLATES.length
          })
        }}
      </p>
    </div>

    <div v-if="filtered.length" class="template-grid">
      <article
        v-for="(template, index) in filtered"
        :key="template.id"
        class="template-card"
        :class="{ 'is-selected': selectedTemplateId === template.id }"
        :style="{ '--template-index': index }"
        tabindex="0"
        @click="selectedTemplateId = template.id"
        @keydown.enter="useTemplate(template)"
      >
        <div
          class="template-card__preview"
          :style="themeStyle(template.themeId)"
        >
          <div class="template-card__chrome">
            <i></i>
            <i></i>
            <i></i>
          </div>
          <div class="template-card__canvas">
            <div
              class="template-card__canvas-inner"
              v-html="templateHtml(template)"
            ></div>
          </div>
          <span class="template-card__page-badge">
            {{
              t('custom_page_template_modal.page_pages_short', {
                count: template.pageCount
              })
            }}
          </span>
        </div>

        <div class="template-card__body">
          <div class="template-card__meta">
            <span>{{ categoryLabel(template.category) }}</span>
            <span>{{ t('custom_page_create.ready') }}</span>
          </div>
          <h3>{{ templateName(template) }}</h3>
          <p>{{ templateDescription(template) }}</p>
          <div class="template-card__tags">
            <span
              v-for="tag in templateTags(template).slice(0, 3)"
              :key="`${template.id}-${tag}`"
            >
              {{ tag }}
            </span>
          </div>
        </div>

        <button
          type="button"
          class="template-card__action"
          @click.stop="useTemplate(template)"
        >
          <span>{{ t('custom_page_create.use_template') }}</span>
          <span aria-hidden="true">→</span>
        </button>
      </article>
    </div>

    <div v-else class="template-empty">
      <span aria-hidden="true">⌕</span>
      <h3>{{ t('custom_page_create.empty_title') }}</h3>
      <p>{{ t('custom_page_create.empty_hint') }}</p>
      <button
        type="button"
        class="template-button template-button--ghost"
        @click="resetFilters"
      >
        {{ t('custom_page_create.all_templates') }}
      </button>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from '@/intl/i18n';
import { useRouter } from '@/hooks/use-router';
import GuestAccessPanel from '@/components/guest-access-panel.vue';
import {
  PAGE_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type PageTemplate,
  type TemplateCategory
} from './page-templates';
import { createThemeVarStyle, getThemeById } from './editor-presets';

type CategoryFilter = 'ALL' | TemplateCategory;

const props = defineProps({
  guestMode: {
    type: Boolean,
    default: false
  }
});

const CATEGORY_I18N_KEY: Record<TemplateCategory, string> = {
  多页门户: 'custom_page_template_modal.category_multi_page_portal',
  单页转化: 'custom_page_template_modal.category_single_conversion',
  专题聚合: 'custom_page_template_modal.category_topic_hub',
  工具服务: 'custom_page_template_modal.category_tool_service',
  信息采集: 'custom_page_template_modal.category_lead_capture',
  沉浸背景: 'custom_page_template_modal.category_immersive_bg'
};

const { t } = useI18n();
const router = useRouter();
const keyword = ref('');
const activeCategory = ref<CategoryFilter>('ALL');
const selectedTemplateId = ref(PAGE_TEMPLATES[0]?.id || '');
const managePath = computed(() =>
  props.guestMode ? '/solutions/demo/pages/manage' : '/secure/custom-page'
);

const totalPageStructures = computed(() =>
  PAGE_TEMPLATES.reduce((total, template) => total + template.pageCount, 0)
);

function categoryLabel(category: string): string {
  const key = CATEGORY_I18N_KEY[category as TemplateCategory];
  return key ? t(key) : category;
}

function templateName(template: PageTemplate): string {
  const key = `custom_page_templates.items.${template.id}.name`;
  const value = t(key);
  return value === key ? template.name : value;
}

function templateDescription(template: PageTemplate): string {
  const key = `custom_page_templates.items.${template.id}.description`;
  const value = t(key);
  return value === key ? template.description : value;
}

function templateTags(template: PageTemplate): string[] {
  const key = `custom_page_templates.items.${template.id}.tags`;
  const value = t(key);
  if (value === key) return template.tags;
  return value
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function templateHtml(template: PageTemplate): string {
  const key = `custom_page_templates.items.${template.id}.html`;
  const value = t(key);
  return value === key ? template.html : value;
}

function themeStyle(themeId: string): Record<string, string> {
  return createThemeVarStyle(getThemeById(themeId));
}

const filtered = computed(() => {
  const search = keyword.value.trim().toLocaleLowerCase();
  return PAGE_TEMPLATES.filter((template) => {
    if (
      activeCategory.value !== 'ALL' &&
      template.category !== activeCategory.value
    ) {
      return false;
    }
    if (!search) return true;
    const haystack = [
      templateName(template),
      templateDescription(template),
      categoryLabel(template.category),
      ...templateTags(template),
      ...template.tags
    ]
      .join(' ')
      .toLocaleLowerCase();
    return haystack.includes(search);
  });
});

function resetFilters() {
  keyword.value = '';
  activeCategory.value = 'ALL';
}

function useTemplate(template: PageTemplate) {
  if (!template) return;
  if (props.guestMode) {
    router.push({
      path: '/custom-page-public/create',
      query: { templateid: template.id }
    });
    return;
  }
  router.push({
    path: '/secure/custom-page/create/editor',
    query: { templateid: template.id }
  });
}

function useBlank() {
  if (props.guestMode) {
    router.push('/custom-page-public/create?blank=1');
    return;
  }
  router.push('/secure/custom-page/create/editor?blank=1');
}
</script>

<style lang="scss" scoped>
.page-template-center {
  position: relative;
  width: 100%;
  min-width: 0;
  min-height: 100%;
  padding: 8px;
  color: #172554;
}

.template-hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(360px, 0.92fr);
  gap: clamp(28px, 5vw, 76px);
  align-items: center;
  overflow: hidden;
  min-height: 356px;
  padding: clamp(32px, 5vw, 64px);
  border: 1px solid #E7F5F3;
  border-radius: 26px;
  background:
    radial-gradient(circle at 82% 20%, rgb(15 118 110 / 12%), transparent 28%),
    radial-gradient(circle at 26% 14%, rgb(15 118 110 / 13%), transparent 34%),
    linear-gradient(135deg, #E7F5F3 0%, #ffffff 54%, #ffffff 100%);
  box-shadow: 0 20px 52px rgb(17 94 89 / 8%);

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.55;
    background-image:
      linear-gradient(rgb(15 118 110 / 7%) 1px, transparent 1px),
      linear-gradient(90deg, rgb(15 118 110 / 7%) 1px, transparent 1px);
    background-size: 44px 44px;
    mask-image: linear-gradient(90deg, #172554, transparent 68%);
  }
}

.template-hero__copy {
  position: relative;
  z-index: 2;
  max-width: 720px;

  h1 {
    max-width: 690px;
    margin: 16px 0 0;
    font-size: clamp(33px, 3vw, 46px);
    font-weight: 620;
    line-height: 1.08;
    letter-spacing: -0.045em;
    color: #172554;
  }

  > p {
    max-width: 680px;
    margin: 18px 0 0;
    font-size: 15px;
    line-height: 1.8;
    color: #475569;
  }
}

.template-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: #0F766E;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;

  i {
    width: 26px;
    height: 2px;
    border-radius: 99px;
    background: linear-gradient(90deg, #0F766E, #0d9488);
  }
}

.template-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 26px;
}

.template-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 42px;
  padding: 0 18px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    border-color 160ms ease,
    background 160ms ease;

  &:hover {
    transform: translateY(-1px);
  }

  &--primary {
    color: #FFFFFF;
    background: linear-gradient(94deg, #C2410C, #B4400F);
    box-shadow: 0 9px 24px rgb(194 65 12 / 24%);

    &:hover {
      box-shadow: 0 13px 30px rgb(15 118 110 / 32%);
    }
  }

  &--ghost {
    color: #172554;
    border-color: #E7F5F3;
    background: rgb(255 255 255 / 86%);
    box-shadow: 0 4px 14px rgb(17 94 89 / 5%);

    &:hover {
      border-color: #14B8A6;
      color: #0F766E;
      background: #FFFFFF;
    }
  }
}

.template-metrics {
  display: flex;
  gap: 28px;
  margin-top: 30px;

  div {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  strong {
    color: #172554;
    font-size: 22px;
    font-weight: 650;
    letter-spacing: -0.03em;
  }

  span {
    color: #64748B;
    font-size: 11px;
  }
}

.template-hero__visual {
  position: relative;
  z-index: 2;
  min-width: 0;
  padding: 18px 8px;
}

.template-visual-window {
  overflow: hidden;
  transform: rotate(-1.2deg);
  border: 1px solid rgb(255 255 255 / 92%);
  border-radius: 18px;
  background: rgb(255 255 255 / 78%);
  box-shadow:
    0 32px 70px rgb(15 118 110 / 18%),
    inset 0 0 0 1px rgb(15 118 110 / 5%);
  backdrop-filter: blur(16px);
}

.template-visual-window__bar {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 12px;
  border-bottom: 1px solid #E7F5F3;
  background: rgb(231 245 243 / 86%);

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #F8FAFC;
  }

  span {
    margin-left: 7px;
    color: #64748B;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.1em;
  }
}

.template-visual-window__body {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  min-height: 266px;
}

.template-visual-sidebar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 10px;
  border-right: 1px solid #E7F5F3;
  background: #F8FAFC;

  i {
    height: 28px;
    border-radius: 7px;
    background: #F8FAFC;

    &:first-child {
      background: #F8FAFC;
    }
  }
}

.template-visual-canvas {
  padding: 18px;
  background:
    radial-gradient(circle at 75% 4%, rgb(15 118 110 / 10%), transparent 30%),
    #FFFFFF;
}

.template-visual-canvas__hero {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-height: 144px;
  padding: 18px;
  border-radius: 12px;
  background: linear-gradient(135deg, #F8FAFC, #ffffff);

  span {
    width: 46px;
    height: 12px;
    border-radius: 999px;
    background: rgb(15 118 110 / 18%);
  }

  strong {
    width: 72%;
    height: 18px;
    margin-top: 8px;
    border-radius: 5px;
    background: #172554;
  }

  small {
    width: 88%;
    height: 7px;
    border-radius: 4px;
    background: #14B8A6;
  }

  em {
    width: 72px;
    height: 26px;
    margin-top: 7px;
    border-radius: 7px;
    background: linear-gradient(90deg, #0F766E, #0d9488);
  }
}

.template-visual-canvas__cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 7px;
  margin-top: 9px;

  i {
    height: 62px;
    border: 1px solid #E7F5F3;
    border-radius: 9px;
    background: #FFFFFF;
    box-shadow: 0 5px 14px rgb(17 94 89 / 5%);
  }
}

.template-float {
  position: absolute;
  padding: 7px 11px;
  border: 1px solid rgb(255 255 255 / 90%);
  border-radius: 999px;
  color: #115E59;
  background: rgb(255 255 255 / 86%);
  box-shadow: 0 12px 30px rgb(17 94 89 / 14%);
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.12em;
  backdrop-filter: blur(12px);

  &--one {
    top: 2px;
    left: -12px;
  }

  &--two {
    right: -6px;
    bottom: 4px;
    color: #0F766E;
  }
}

.template-toolbar {
  position: sticky;
  z-index: 8;
  top: -1px;
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 24px;
  padding: 14px 16px;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background: rgb(255 255 255 / 92%);
  box-shadow: 0 10px 28px rgb(17 94 89 / 6%);
  backdrop-filter: blur(18px);
}

.template-search {
  display: flex;
  flex: 0 0 310px;
  align-items: center;
  gap: 9px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #E7F5F3;
  border-radius: 10px;
  background: #F8FAFC;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    background 160ms ease;

  &:focus-within {
    border-color: #14B8A6;
    background: #FFFFFF;
    box-shadow: 0 0 0 4px rgb(15 118 110 / 8%);
  }

  > span {
    color: #64748B;
    font-size: 18px;
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    color: #172554;
    background: transparent;
    font: inherit;
    font-size: 13px;

    &::placeholder {
      color: #64748B;
    }
  }

  button {
    border: 0;
    color: #64748B;
    background: transparent;
    font-size: 18px;
    cursor: pointer;
  }
}

.template-categories {
  display: flex;
  flex: 1;
  gap: 7px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    flex: none;
    height: 34px;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: 999px;
    color: #64748B;
    background: transparent;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    transition:
      color 150ms ease,
      background 150ms ease,
      border-color 150ms ease;

    &:hover {
      color: #0F766E;
      background: #F1F5F9;
    }

    &.is-active {
      border-color: #E7F5F3;
      color: #0F766E;
      background: #F1F5F9;
      font-weight: 650;
    }
  }
}

.template-result-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin: 34px 4px 16px;

  > div > span {
    color: #64748B;
    font-size: 10px;
    font-weight: 750;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 5px 0 0;
    color: #172554;
    font-size: 24px;
    font-weight: 650;
    letter-spacing: -0.025em;

    small {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 28px;
      height: 23px;
      padding: 0 8px;
      border-radius: 999px;
      color: #0F766E;
      background: #F8FAFC;
      font-size: 11px;
      font-weight: 700;
    }
  }

  > p {
    margin: 0 0 3px;
    color: #64748B;
    font-size: 11px;
  }
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.template-card {
  position: relative;
  display: flex;
  min-width: 0;
  overflow: hidden;
  flex-direction: column;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background: #FFFFFF;
  box-shadow: 0 7px 22px rgb(17 94 89 / 5%);
  cursor: pointer;
  outline: none;
  transition:
    transform 180ms ease,
    box-shadow 180ms ease,
    border-color 180ms ease;
  content-visibility: auto;
  contain-intrinsic-size: 430px;
  animation: template-card-in 420ms both;
  animation-delay: calc(min(var(--template-index), 8) * 34ms);

  &:hover,
  &:focus-visible,
  &.is-selected {
    transform: translateY(-4px);
    border-color: #14B8A6;
    box-shadow: 0 18px 42px rgb(15 118 110 / 12%);
  }

  &:focus-visible {
    box-shadow:
      0 0 0 3px rgb(15 118 110 / 14%),
      0 18px 42px rgb(15 118 110 / 12%);
  }
}

.template-card__preview {
  position: relative;
  height: 226px;
  overflow: hidden;
  border-bottom: 1px solid #E7F5F3;
  background: #F8FAFC;
}

.template-card__chrome {
  position: absolute;
  z-index: 2;
  top: 11px;
  left: 12px;
  display: flex;
  gap: 4px;

  i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: rgb(255 255 255 / 82%);
    box-shadow: 0 0 0 1px rgb(17 94 89 / 7%);
  }
}

.template-card__canvas {
  position: absolute;
  top: 24px;
  left: 50%;
  width: 430px;
  height: 500px;
  overflow: hidden;
  transform: translateX(-50%);
  border: 5px solid rgb(255 255 255 / 86%);
  border-radius: 13px;
  background: var(--cp-theme-canvas-bg, #F8FAFC);
  box-shadow: 0 18px 45px rgb(17 94 89 / 16%);
  pointer-events: none;
}

.template-card__canvas-inner {
  width: 390px;
  padding: 10px;
  transform: scale(0.72);
  transform-origin: top left;
  user-select: none;

  :deep(*) {
    pointer-events: none !important;
  }

  :deep(img) {
    max-width: 100%;
  }

  :deep(.cp-bottom-nav) {
    display: none !important;
  }
}

.template-card__page-badge {
  position: absolute;
  z-index: 3;
  right: 12px;
  top: 12px;
  padding: 5px 9px;
  border-radius: 999px;
  color: #172554;
  background: rgb(255 255 255 / 88%);
  box-shadow: 0 5px 14px rgb(17 94 89 / 9%);
  font-size: 9px;
  font-weight: 700;
  backdrop-filter: blur(10px);
}

.template-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 17px 17px 10px;

  h3 {
    margin: 10px 0 0;
    color: #172554;
    font-size: 17px;
    font-weight: 650;
    line-height: 1.4;
    letter-spacing: -0.015em;
  }

  > p {
    display: -webkit-box;
    min-height: 42px;
    margin: 8px 0 0;
    overflow: hidden;
    color: #64748B;
    font-size: 12px;
    line-height: 1.7;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
}

.template-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #64748B;
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;

  span:first-child {
    color: #0F766E;
  }
}

.template-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 13px;

  span {
    padding: 4px 7px;
    border-radius: 6px;
    color: #64748B;
    background: #F8FAFC;
    font-size: 9px;
  }
}

.template-card__action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: calc(100% - 34px);
  min-height: 40px;
  margin: auto 17px 16px;
  padding: 0 13px;
  border: 1px solid #E7F5F3;
  border-radius: 10px;
  color: #172554;
  background: #F8FAFC;
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  transition:
    color 150ms ease,
    border-color 150ms ease,
    background 150ms ease;

  &:hover {
    border-color: #14B8A6;
    color: #0F766E;
    background: #F1F5F9;
  }
}

.template-empty {
  display: flex;
  min-height: 320px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
  border: 1px dashed #E7F5F3;
  border-radius: 20px;
  background: #F8FAFC;
  text-align: center;

  > span {
    color: #14B8A6;
    font-size: 42px;
  }

  h3 {
    margin: 12px 0 0;
    color: #172554;
    font-size: 18px;
  }

  p {
    margin: 8px 0 18px;
    color: #64748B;
    font-size: 12px;
  }
}

@keyframes template-card-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (width <= 1200px) {
  .template-hero {
    grid-template-columns: minmax(0, 1fr) minmax(310px, 0.78fr);
    gap: 30px;
  }

  .template-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .template-toolbar {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
  }

  .template-search {
    flex-basis: auto;
  }
}

@media (width <= 820px) {
  .page-template-center {
    padding: 0;
  }

  .template-hero {
    grid-template-columns: 1fr;
    min-height: 0;
    padding: 30px 24px;
    border-radius: 20px;

    &__visual {
      max-width: 520px;
      margin: 0 auto;
    }
  }

  .template-hero__copy h1 {
    font-size: 34px;
  }

  .template-toolbar {
    position: relative;
    top: auto;
    padding: 12px;
    border-radius: 14px;
  }

  .template-result-head {
    align-items: flex-start;
    flex-direction: column;
    margin-top: 26px;
  }
}

@media (width <= 620px) {
  .template-hero {
    padding: 26px 18px;
  }

  .template-hero__copy h1 {
    font-size: 30px;
  }

  .template-metrics {
    gap: 18px;
  }

  .template-hero__visual {
    display: none;
  }

  .template-grid {
    grid-template-columns: 1fr;
  }

  .template-card__preview {
    height: 210px;
  }

  .template-card__canvas {
    width: 400px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .template-button,
  .template-card,
  .template-card__action {
    transition: none;
  }

  .template-card {
    animation: none;
  }
}
</style>
