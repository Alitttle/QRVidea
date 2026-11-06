<template>
  <plv-dialog
    :visible="visible"
    :title="t('custom_page_template_modal.title')"
    width="1180px"
    :close-on-click-modal="false"
    @visibleChange="onVisibleChange"
  >
    <div class="tpl-dialog">
      <!-- 左侧：搜索 + 分组导航 -->
      <aside class="tpl-sidebar">
        <div class="tpl-search">
          <span class="tpl-search__icon" aria-hidden="true">⌕</span>
          <input
            v-model="keyword"
            type="search"
            class="tpl-search__input"
            :placeholder="t('custom_page_template_modal.search_placeholder')"
            autocomplete="off"
          />
          <button
            v-if="keyword"
            type="button"
            class="tpl-search__clear"
            :title="t('custom_page_template_modal.clear_search_title')"
            @click="keyword = ''"
          >
            ×
          </button>
        </div>
        <nav
          class="tpl-nav"
          :aria-label="t('custom_page_template_modal.nav_aria')"
        >
          <button
            type="button"
            class="tpl-nav__item"
            :class="{ 'is-active': activeCategory === 'ALL' }"
            @click="selectCategory('ALL')"
          >
            <span>{{ t('custom_page_template_modal.category_all') }}</span>
            <span class="tpl-nav__count">{{ templates.length }}</span>
          </button>
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            class="tpl-nav__item"
            :class="{ 'is-active': activeCategory === cat }"
            @click="selectCategory(cat)"
          >
            <span>{{ categoryLabel(cat) }}</span>
            <span class="tpl-nav__count">{{ countByCategory(cat) }}</span>
          </button>
        </nav>
        <div class="tpl-nav__footer">
          <div class="tpl-nav__hint">
            <div class="tpl-nav__hint-title">
              {{ t('custom_page_template_modal.hint_title') }}
            </div>
            {{ t('custom_page_template_modal.hint_body') }}
          </div>
        </div>
      </aside>

      <!-- 中间：模版卡片网格 -->
      <section class="tpl-grid-wrap" :class="{ 'has-detail': !!activeTpl }">
        <div v-if="filtered.length === 0" class="tpl-empty">
          <div class="tpl-empty__title">
            {{ t('custom_page_template_modal.empty_title') }}
          </div>
          <div class="tpl-empty__hint">
            {{
              t('custom_page_template_modal.empty_hint', {
                allLabel: t('custom_page_template_modal.category_all')
              })
            }}
          </div>
        </div>
        <div v-else class="tpl-grid">
          <article
            v-for="tpl in filtered"
            :key="tpl.id"
            class="tpl-card"
            :class="{ 'is-active': activeTpl?.id === tpl.id }"
            @click="openDetail(tpl)"
          >
            <div
              class="tpl-card__preview"
              :style="[presetVars(tpl.themeId), bgStyle(tpl)]"
            >
              <div
                class="tpl-card__preview-inner"
                v-html="tplDisplayHtml(tpl)"
              ></div>
              <span
                class="tpl-card__theme-dot"
                :style="{ background: themeColor(tpl.themeId) }"
                :title="
                  t('custom_page_template_modal.theme_dot_title', {
                    theme: themeDisplayLabel(tpl.themeId)
                  })
                "
              ></span>
              <span class="tpl-card__page-badge">
                {{
                  t('custom_page_template_modal.page_pages_short', {
                    count: tpl.pageCount
                  })
                }}
              </span>
            </div>
            <div class="tpl-card__body">
              <div class="tpl-card__header">
                <h4 class="tpl-card__name">{{ tplDisplayName(tpl) }}</h4>
                <span class="tpl-card__category">
                  {{ categoryLabel(tpl.category) }}
                </span>
              </div>
              <p class="tpl-card__desc">{{ tplDisplayDescription(tpl) }}</p>
              <div class="tpl-card__tags">
                <span
                  v-for="(tag, ti) in tplDisplayTags(tpl).slice(0, 3)"
                  :key="`${tpl.id}-tag-${ti}`"
                  class="tpl-tag"
                >
                  {{ tag }}
                </span>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- 右侧：详情预览面板 -->
      <aside v-if="activeTpl" class="tpl-detail">
        <header class="tpl-detail__header">
          <div class="tpl-detail__title-row">
            <h3 class="tpl-detail__title">{{ tplDisplayName(activeTpl) }}</h3>
            <div class="tpl-detail__header-actions">
              <PwcButton type="primary" @click="confirm">
                {{ t('custom_page_template_modal.apply_this_template') }}
              </PwcButton>
              <button
                type="button"
                class="tpl-detail__close"
                :title="t('custom_page_template_modal.collapse_panel')"
                @click="closeDetail"
              >
                ×
              </button>
            </div>
          </div>
          <div class="tpl-detail__meta">
            <span
              class="tpl-detail__theme-chip"
              :style="{ background: themeColor(activeTpl.themeId) }"
            ></span>
            <span>{{ themeDisplayLabel(activeTpl.themeId) }}</span>
            <span class="tpl-detail__sep">·</span>
            <span>{{ categoryLabel(activeTpl.category) }}</span>
            <span class="tpl-detail__sep">·</span>
            <span>
              {{
                t('custom_page_template_modal.page_structure', {
                  count: activeTpl.pageCount
                })
              }}
            </span>
          </div>
        </header>

        <div class="tpl-detail__desc">
          {{ tplDisplayDescription(activeTpl) }}
        </div>

        <div class="tpl-detail__tags">
          <span
            v-for="(tag, ti) in tplDisplayTags(activeTpl)"
            :key="`${activeTpl.id}-dtag-${ti}`"
            class="tpl-tag tpl-tag--detail"
          >
            {{ tag }}
          </span>
        </div>

        <div
          class="tpl-detail__phone"
          :style="[
            detailCanvasStyle,
            presetVars(activeTpl.themeId),
            bgStyle(activeTpl)
          ]"
        >
          <div
            class="tpl-detail__phone-canvas"
            v-html="tplDisplayHtml(activeTpl)"
          ></div>
        </div>
      </aside>
    </div>

    <template #footer>
      <div class="tpl-dialog__footer">
        <span class="tpl-dialog__footer-hint">
          {{
            t('custom_page_template_modal.footer_templates', {
              shown: filtered.length,
              total: templates.length
            })
          }}
        </span>
        <!-- <PwcButton type="ordinary" @click="close">取消</PwcButton> -->
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch, computed } from 'vue';
import { Dialog as PlvDialog } from '@polyv/polyv-ui/lib-admin';
import { PwcButton } from '@polyv/vue-components';
import { useI18n } from '@/intl/i18n';
import {
  PAGE_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type PageTemplate,
  type TemplateCategory
} from '../page-templates';
import { THEMES, createThemeVarStyle, getThemeById } from '../editor-presets';

type CategoryFilter = 'ALL' | TemplateCategory;

const CATEGORY_I18N_KEY: Record<TemplateCategory, string> = {
  多页门户: 'custom_page_template_modal.category_multi_page_portal',
  单页转化: 'custom_page_template_modal.category_single_conversion',
  专题聚合: 'custom_page_template_modal.category_topic_hub',
  工具服务: 'custom_page_template_modal.category_tool_service',
  信息采集: 'custom_page_template_modal.category_lead_capture',
  沉浸背景: 'custom_page_template_modal.category_immersive_bg'
};

const { t, localeMessages } = useI18n();

// 预设主题色查表，展示用（不影响实际切换逻辑）
const themeColor = (themeId: string): string => getThemeById(themeId).primary;
const themeLabel = (themeId: string): string => getThemeById(themeId).label;

function readNested(obj: unknown, path: string): unknown {
  const keys = path.split('.');
  let cur: unknown = obj;
  for (const k of keys) {
    if (cur && typeof cur === 'object' && k in (cur as object)) {
      cur = (cur as Record<string, unknown>)[k];
    } else {
      return undefined;
    }
  }
  return cur;
}

function categoryLabel(cat: string): string {
  const key = CATEGORY_I18N_KEY[cat as TemplateCategory];
  return key ? t(key) : cat;
}

function themeDisplayLabel(themeId: string): string {
  const key = `custom_page_template_modal.theme.${themeId}`;
  const v = t(key);
  return v !== key ? v : themeLabel(themeId);
}

function tplDisplayName(tpl: PageTemplate): string {
  const key = `custom_page_templates.items.${tpl.id}.name`;
  const v = t(key);
  return v !== key ? v : tpl.name;
}

function tplDisplayDescription(tpl: PageTemplate): string {
  const key = `custom_page_templates.items.${tpl.id}.description`;
  const v = t(key);
  return v !== key ? v : tpl.description;
}

function tplDisplayTags(tpl: PageTemplate): string[] {
  const raw = readNested(
    localeMessages.value,
    `custom_page_templates.items.${tpl.id}.tags`
  );
  if (Array.isArray(raw) && raw.every((x) => typeof x === 'string')) {
    return raw as string[];
  }
  return tpl.tags;
}

/**
 * Localized HTML for the current locale. The i18n pack ships per-locale
 * pre-rendered HTML (zh_CN / zh_TW / en_US / ja_JP / ko_KR); when a pack key
 * is missing (e.g. fresh template not yet built), we fall back to the static
 * zh_CN HTML compiled into `tpl.html`.
 */
function tplDisplayHtml(tpl: PageTemplate): string {
  const v = readNested(
    localeMessages.value,
    `custom_page_templates.items.${tpl.id}.html`
  );
  return typeof v === 'string' && v ? v : tpl.html;
}

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'confirm', template: PageTemplate): void;
}>();

const templates = PAGE_TEMPLATES;
const categories = TEMPLATE_CATEGORIES;

const activeCategory = ref<CategoryFilter>('ALL');
const keyword = ref('');
const activeTpl = ref<PageTemplate | null>(null);

/**
 * 把主题 + 设计系统 tokens 注入到预览容器。
 *
 * 预设 HTML 依赖的 `var(--cp-theme-*)` 变量只在画布 iframe 的 body 作用域。
 * 对话框不在该作用域，必须手动 inline 到每个预览根节点，否则主色 / 阴影 /
 * 圆角等 token 全部 fallback 到空值，造成白字白底、阴影消失等问题。
 */
const presetVars = (themeId: string) =>
  createThemeVarStyle(getThemeById(themeId));

// 详情手机预览容器的底色（沿用模版 canvasBg）
const detailCanvasStyle = computed(() => {
  if (!activeTpl.value) return {};
  const theme = getThemeById(activeTpl.value.themeId);
  return { '--detail-canvas-bg': theme.canvasBg } as Record<string, string>;
});

/**
 * 模版自带的画布通栏背景图 → 应用到卡片 / 详情预览容器，让「沉浸背景」分类
 * 的预览跟实际落地体验一致（看到图而不是透明底色）。
 *
 * 预览容器本身是 scroll 容器，`background-attachment` 默认 `scroll` 正好把图
 * 固定在容器边框（不会随内部内容卷动），与编辑画布和发布页的 `fixed` 体感
 * 保持一致。
 */
const bgStyle = (tpl: PageTemplate): Record<string, string> => {
  if (!tpl.bodyBackgroundUrl) return {};
  return {
    backgroundImage: `url('${tpl.bodyBackgroundUrl}')`,
    backgroundSize: 'cover',
    backgroundPosition: 'center center',
    backgroundRepeat: 'no-repeat'
  };
};

const selectCategory = (cat: CategoryFilter) => {
  activeCategory.value = cat;
};

const countByCategory = (cat: TemplateCategory) =>
  templates.filter((t) => t.category === cat).length;

// 搜索过滤：对本地化 name / description / tags / category 统一匹配，不区分大小写
const filtered = computed<PageTemplate[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  return templates.filter((t) => {
    if (activeCategory.value !== 'ALL' && t.category !== activeCategory.value) {
      return false;
    }
    if (!kw) return true;
    const haystack = [
      tplDisplayName(t),
      tplDisplayDescription(t),
      categoryLabel(t.category),
      ...tplDisplayTags(t)
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(kw);
  });
});

const openDetail = (tpl: PageTemplate) => {
  activeTpl.value = tpl;
};

const closeDetail = () => {
  activeTpl.value = null;
};

watch(
  () => props.visible,
  (val) => {
    if (val) {
      keyword.value = '';
      activeCategory.value = 'ALL';
      activeTpl.value = null;
    }
  }
);

const onVisibleChange = (val: boolean) => {
  emit('update:visible', val);
};

const close = () => {
  emit('update:visible', false);
};

const confirm = () => {
  if (activeTpl.value) {
    emit('confirm', activeTpl.value);
    close();
  }
};

// 防止未使用告警（THEMES 作为类型提示可能被静态分析忽略）
void THEMES;
</script>

<style lang="scss" scoped>
@use 'sass:color';

// ─── 令牌（仅对话框内作用域） ──────────────────────────────────────
$tpl-primary: #0F766E;
$tpl-border: #E7F5F3;
$tpl-border-soft: #E7F5F3;
$tpl-bg-canvas: #E7F5F3;
$tpl-text-strong: #172554;
$tpl-text-soft: #475569;
$tpl-text-muted: #94A3B8;
$radius-sm: 6px;
$radius-md: 10px;
$radius-lg: 14px;
$shadow-card:
  0 1px 2px rgba(11, 18, 32, 0.04),
  0 8px 24px rgba(11, 18, 32, 0.06);
$shadow-card-hover:
  0 2px 4px rgba(11, 18, 32, 0.06),
  0 16px 40px rgba(11, 18, 32, 0.1);

// ─── 布局骨架 ─────────────────────────────────────────────────────
.tpl-dialog {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 18px;
  padding: 12px 16px 4px;
  height: 70vh;
  min-height: 560px;
  max-height: 820px;
  font-family:
    -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei',
    sans-serif;

  &__footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  &__footer-hint {
    font-size: 12px;
    color: $tpl-text-muted;
  }
}

// ─── 左侧：搜索 + 分组 ─────────────────────────────────────────────
.tpl-sidebar {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 18px;
  border-right: 1px solid $tpl-border-soft;
}

.tpl-search {
  position: relative;
  display: flex;
  align-items: center;

  &__icon {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: $tpl-text-muted;
    font-size: 14px;
    pointer-events: none;
  }

  &__input {
    width: 100%;
    height: 32px;
    padding: 0 10px 0 30px;
    border: 1px solid $tpl-border;
    border-radius: $radius-sm;
    background: #FFFFFF;
    font-size: 13px;
    color: $tpl-text-strong;
    transition: border-color 0.15s ease;

    &::placeholder {
      color: $tpl-text-muted;
    }

    &:focus {
      outline: none;
      border-color: $tpl-primary;
    }
  }

  &__clear {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    width: 18px;
    height: 18px;
    border: none;
    border-radius: 50%;
    background: $tpl-border-soft;
    color: $tpl-text-soft;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover {
      background: color.adjust($tpl-border-soft, $lightness: -4%);
    }
  }
}

.tpl-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;

  &__item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    border: none;
    border-radius: $radius-sm;
    background: transparent;
    color: $tpl-text-soft;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    text-align: left;
    transition:
      background 0.15s ease,
      color 0.15s ease;

    &:hover {
      background: $tpl-border-soft;
      color: $tpl-text-strong;
    }

    &.is-active {
      background: rgba(15, 118, 110, 0.08);
      color: $tpl-primary;
      font-weight: 600;
    }
  }

  &__count {
    font-size: 11px;
    font-weight: 500;
    color: $tpl-text-muted;
    font-feature-settings: 'tnum';
  }

  &__footer {
    margin-top: auto;
    padding-top: 14px;
    border-top: 1px solid $tpl-border-soft;
  }

  &__hint {
    padding: 10px 12px;
    border-radius: $radius-sm;
    background: #FFF7ED;
    font-size: 12px;
    line-height: 1.7;
    color: $tpl-text-muted;
  }

  &__hint-title {
    margin-bottom: 4px;
    font-size: 12px;
    font-weight: 600;
    color: $tpl-text-soft;
  }
}

// ─── 中间：卡片网格 ────────────────────────────────────────────────
.tpl-grid-wrap {
  overflow-y: auto;
  padding-right: 4px;
  transition: padding-right 0.2s ease;

  &.has-detail {
    border-right: 1px solid $tpl-border-soft;
    padding-right: 18px;
  }
}

.tpl-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;

  .has-detail & {
    grid-template-columns: repeat(1, minmax(0, 1fr));
  }
}

.tpl-card {
  display: flex;
  flex-direction: column;
  border: 1px solid $tpl-border;
  border-radius: $radius-md;
  background: #FFFFFF;
  overflow: hidden;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s cubic-bezier(0.25, 1, 0.5, 1);

  &:hover {
    border-color: rgba(15, 118, 110, 0.45);
    box-shadow: $shadow-card-hover;
    transform: translateY(-2px);
  }

  &.is-active {
    border-color: $tpl-primary;
    box-shadow:
      0 0 0 3px rgba(15, 118, 110, 0.12),
      $shadow-card-hover;
  }

  // 卡片预览区（只显示模版顶部一段，避免裁切不全的错觉）
  &__preview {
    position: relative;
    width: 100%;
    height: 220px;
    background: $tpl-bg-canvas;
    overflow: hidden;
    border-bottom: 1px solid $tpl-border-soft;
  }

  &__preview-inner {
    width: 375px;
    transform: scale(0.58);
    transform-origin: top left;
    padding: 14px 12px 0;
    box-sizing: border-box;
    pointer-events: none;
    // 让内嵌 body / page-container 脱离默认 display:none（多页模版
    // 隐藏的 page-container 不影响首页展示，这里不改）
  }

  &__theme-dot {
    position: absolute;
    top: 10px;
    left: 10px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px #FFFFFF;
  }

  &__page-badge {
    position: absolute;
    top: 8px;
    right: 8px;
    padding: 2px 8px;
    border-radius: $radius-sm;
    background: rgba(23, 37, 84, 0.72);
    color: #FFFFFF;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.2px;
    line-height: 1.5;
  }

  &__body {
    padding: 12px 14px 14px;
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 4px;
  }

  &__name {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: $tpl-text-strong;
    letter-spacing: 0.2px;
  }

  &__category {
    flex-shrink: 0;
    font-size: 11px;
    color: $tpl-text-muted;
    font-weight: 500;
  }

  &__desc {
    margin: 4px 0 8px;
    font-size: 12px;
    line-height: 1.55;
    color: $tpl-text-soft;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
}

.tpl-tag {
  padding: 2px 8px;
  border-radius: $radius-sm;
  background: $tpl-border-soft;
  color: $tpl-text-soft;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.6;

  &--detail {
    background: rgba(15, 118, 110, 0.08);
    color: $tpl-primary;
  }
}

.tpl-empty {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 6px;
  height: 100%;
  padding: 40px 20px;
  text-align: center;

  &__title {
    font-size: 14px;
    font-weight: 600;
    color: $tpl-text-strong;
  }

  &__hint {
    font-size: 12px;
    color: $tpl-text-muted;
  }
}

// ─── 右侧：详情预览 ────────────────────────────────────────────────
.tpl-dialog {
  // 当 detail 出现时，改 grid 为三列
  &:has(.tpl-detail) {
    grid-template-columns: 200px 1fr 380px;
  }
}

.tpl-detail {
  display: flex;
  flex-direction: column;
  padding-left: 18px;
  gap: 10px;
  overflow-y: auto;

  &__header {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__title-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  &__title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: $tpl-text-strong;
    letter-spacing: -0.2px;
    min-width: 0;
    flex: 1;
  }

  &__header-actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 6px;
  }

  &__close {
    width: 24px;
    height: 24px;
    border: none;
    border-radius: $radius-sm;
    background: transparent;
    color: $tpl-text-soft;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover {
      background: $tpl-border-soft;
      color: $tpl-text-strong;
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: $tpl-text-muted;
  }

  &__theme-chip {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    margin-right: 2px;
    box-shadow:
      0 0 0 2px #FFFFFF,
      0 0 0 3px $tpl-border;
  }

  &__sep {
    color: $tpl-border;
  }

  &__desc {
    font-size: 13px;
    line-height: 1.7;
    color: $tpl-text-soft;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  // 详情手机预览：仅允许纵向滚动，横向永远裁剪，彻底消除底部横条。
  // 375px 是模拟移动端宽度；用 max-width 让更窄的面板也能完整容纳。
  &__phone {
    --detail-canvas-bg: #{$tpl-bg-canvas};
    flex: 1 1 0;
    min-height: 280px;
    background: var(--detail-canvas-bg);
    border-radius: $radius-md;
    border: 1px solid $tpl-border;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 10px 0;
    box-sizing: border-box;
    // 主题色 tokens 由 :style 注入到此节点，通过 CSS 变量继承级联给所有子节点
    color: var(--cp-theme-text-strong);
  }

  &__phone-canvas {
    width: 100%;
    max-width: 375px;
    margin: 0 auto;
    padding: 0 10px;
    box-sizing: border-box;
  }
}

// 预览区域的通用 reset + 画布 base 规则补齐。
//
// 背景：预设 HTML 依赖两套"画布 base 样式"：
//   1) rich-text-editor.ts 的 richTextCanvasStyles（注入画布 iframe）
//   2) editor.scss 里的 preset-section 样式（作用于编辑器 wrapper）
// 对话框通过 v-html 插入预览，两套都匹配不到 → section 间距、宫格高度
// 行为、bottom-nav 定位都会异常。这里手动补齐最关键的几条。
.tpl-card__preview-inner,
.tpl-detail__phone-canvas {
  :deep(*) {
    box-sizing: border-box;
  }

  :deep(body) {
    margin: 0;
  }

  // 关键：section 之间的纵向节奏（对应画布内 margin: 0 0 24px;
  // 预览里稍紧凑一档，让卡片能看到更多模块）
  :deep(.custom-page-preset-section) {
    margin: 0 0 16px;
  }
  :deep(.custom-page-preset-section:last-child) {
    margin-bottom: 0;
  }

  // 宫格类预设（.cp-preset-nav-grid）在独立静态容器里需要放开
  // 高度约束，否则会塌陷或被锁死
  :deep(.custom-page-preset-section.cp-preset-nav-grid) {
    height: auto !important;
    min-height: min-content !important;
    max-height: none !important;
  }

  // 图片默认不超出容器，避免瀑布流/宫格图溢出卡片
  :deep(.custom-page-preset-section img) {
    max-width: 100%;
    height: auto;
  }

  // 多页模版：只显示第一页（display:block），其余 page-container
  // 在 HTML 里已是 display:none，不影响预览
  :deep(.cp-bottom-nav) {
    position: static !important;
    margin-top: 16px;
    border-radius: 8px;
    box-shadow: none;
  }

  // 隐藏预览里的占位提示（ai chat 生成模版可能有）
  :deep([data-gjs-editable='false']) {
    pointer-events: none;
  }
}

// ─── 滚动条美化 ────────────────────────────────────────────────────
.tpl-grid-wrap,
.tpl-detail,
.tpl-detail__phone {
  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  &::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: rgba(11, 18, 32, 0.14);
  }
  &::-webkit-scrollbar-thumb:hover {
    background: rgba(11, 18, 32, 0.28);
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
}
</style>
