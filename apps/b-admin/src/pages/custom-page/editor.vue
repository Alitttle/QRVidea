<template>
  <div
    class="custom-page-editor"
    :class="{
      'is-fullscreen': isFullscreen,
      'custom-page-editor--guest': guestMode
    }"
  >
    <!-- <breadcrumb /> -->
    <div class="right-bg">
      <div class="editor-workflow">
        <span class="editor-workflow__studio">QRVeo Page Studio</span>
        <div class="editor-workflow__steps">
          <span class="is-complete">
            <i>01</i>
            {{ t('custom_page_create.eyebrow') }}
          </span>
          <span class="is-active">
            <i>02</i>
            {{ t('custom_page_create.step_edit') }}
          </span>
          <span>
            <i>03</i>
            {{ t('custom_page_create.step_publish') }}
          </span>
        </div>
      </div>
      <div class="editor-header">
        <div class="header-left">
          <router-link
            class="editor-back-link"
            :to="
              guestMode
                ? '/solutions/demo/pages/templates'
                : '/secure/custom-page/create'
            "
          >
            <span aria-hidden="true">←</span>
            <span>{{ t('custom_page_create.back') }}</span>
          </router-link>
          <div class="editor-title-block">
            <span v-if="!guestMode" class="editor-title-block__label">
              {{ t('custom_page_create.editor_label') }}
            </span>
            <PwcInput
              v-model="pageName"
              :placeholder="t('custom_page_editor.page_name_placeholder')"
              :maxlength="64"
              class="page-name-input"
            />
          </div>
          <span
            class="editor-status"
            :class="{ 'is-published': pageStatus === 'published' }"
          >
            <i aria-hidden="true"></i>
            {{
              pageStatus === 'published'
                ? t('custom_page_list.status_published')
                : t('custom_page_list.status_unpublished')
            }}
          </span>
        </div>
        <div class="header-center">
          <div class="editor-material-toolbar">
            <button
              type="button"
              class="editor-material-btn"
              :title="t('custom_page_editor.insert_video')"
              @click="openMaterialSelector('video')"
            >
              <span
                class="editor-material-btn__icon"
                v-html="blockIcons.video"
              ></span>
              <span class="editor-material-btn__text">
                {{ t('custom_page_editor.btn_video') }}
              </span>
            </button>
            <button
              type="button"
              class="editor-material-btn"
              :title="t('custom_page_editor.insert_image')"
              @click="openMaterialSelector('image')"
            >
              <span
                class="editor-material-btn__icon"
                v-html="blockIcons.image"
              ></span>
              <span class="editor-material-btn__text">
                {{ t('custom_page_editor.btn_image') }}
              </span>
            </button>
            <button
              type="button"
              class="editor-material-btn"
              :title="t('custom_page_editor.insert_audio')"
              @click="openMaterialSelector('audio')"
            >
              <span
                class="editor-material-btn__icon"
                v-html="blockIcons.audio"
              ></span>
              <span class="editor-material-btn__text">
                {{ t('custom_page_editor.btn_audio') }}
              </span>
            </button>
            <button
              type="button"
              class="editor-material-btn"
              :title="t('custom_page_editor.insert_pdf')"
              @click="openMaterialSelector('pdf')"
            >
              <span
                class="editor-material-btn__icon"
                v-html="blockIcons.pdf"
              ></span>
              <span class="editor-material-btn__text">
                {{ t('custom_page_editor.btn_pdf') }}
              </span>
            </button>
            <div
              class="editor-material-divider"
              style="
                width: 1px;
                height: 16px;
                background: #E2E8F0;
                margin: 0 16px;
              "
            ></div>
            <button
              type="button"
              class="editor-material-btn"
              :title="t('custom_page_editor.page_templates')"
              @click="templateDialogVisible = true"
            >
              <pwc-icon-layout class="editor-material-btn__icon" />
              <span class="editor-material-btn__text">
                {{ t('custom_page_editor.btn_templates') }}
              </span>
            </button>
          </div>
        </div>
        <div class="header-right">
          <!-- 访客页无全局顶栏：语言切换放在主操作区左侧，与「预览 / 保存」成组 -->
          <div v-if="guestMode" class="editor-guest-lang">
            <pwc-dropdown trigger="click">
              <PwcButton type="ordinary" class="editor-guest-lang__trigger">
                {{ currentLangLabel }}
              </PwcButton>
              <template #dropdown>
                <pwc-dropdown-menu>
                  <pwc-dropdown-item
                    v-for="(item, index) in guestLanguageOptions"
                    :key="`guest-lang-${index}`"
                    @click="onGuestPickLanguage(item.value)"
                  >
                    <span
                      class="editor-guest-lang__option"
                      :class="{
                        'editor-guest-lang__option--current':
                          item.value === currentLang
                      }"
                    >
                      {{ item.label }}
                    </span>
                  </pwc-dropdown-item>
                </pwc-dropdown-menu>
              </template>
            </pwc-dropdown>
          </div>
          <div ref="previewPopupWrapRef" class="preview-btn-wrapper">
            <PwcButton
              type="ordinary"
              class="editor-header-action editor-header-action--preview"
              @click="togglePreviewPopup"
            >
              {{ t('custom_page_editor.btn_preview_share') }}
            </PwcButton>
            <div v-show="previewPopupVisible" class="preview-popup">
              <div class="preview-popup-main-title">
                {{ t('custom_page_editor.preview_share_title') }}
              </div>

              <div class="preview-share-section">
                <div class="preview-share-section__label">
                  {{ t('custom_page_editor.draft_preview_label') }}
                </div>
                <div class="preview-share-section__hint">
                  {{ t('custom_page_editor.draft_preview_hint') }}
                </div>
                <div
                  v-if="isGuestLocalPreviewUrl(draftPreviewUrl)"
                  class="preview-share-section__local-hint"
                >
                  {{ t('custom_page_editor.preview_local_hint') }}
                </div>
                <div v-show="previewLoading" class="preview-loading">
                  {{ t('custom_page_editor.saving_wait') }}
                </div>
                <div
                  v-show="!previewLoading && !draftPreviewUrl.trim()"
                  class="preview-share-empty"
                >
                  {{ t('custom_page_editor.draft_preview_empty') }}
                </div>
                <div
                  v-show="!previewLoading && draftPreviewUrl.trim()"
                  class="preview-qr-wrap"
                >
                  <div ref="qrCodeRef" class="qr-code"></div>
                  <div class="preview-share-links">
                    <a
                      :href="draftPreviewUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="preview-link"
                    >
                      {{ t('custom_page_editor.open_in_new_window') }}
                    </a>
                    <button
                      type="button"
                      class="preview-link-btn"
                      @click="copyDraftPreviewUrl"
                    >
                      {{ t('custom_page_editor.copy_link') }}
                    </button>
                  </div>
                </div>
              </div>

              <div
                v-if="pageStatus === 'published' && fullHtmlUrl.trim()"
                class="preview-share-section preview-share-section--published"
              >
                <div class="preview-share-section__label">
                  {{ t('custom_page_editor.published_page_label') }}
                </div>
                <div class="preview-share-section__hint">
                  {{ t('custom_page_editor.published_page_hint') }}
                </div>
                <div class="preview-qr-wrap">
                  <div ref="publishedQrRef" class="qr-code"></div>
                  <div class="preview-share-links">
                    <a
                      :href="publishedShareUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="preview-link"
                    >
                      {{ t('custom_page_editor.open_in_new_window') }}
                    </a>
                    <button
                      type="button"
                      class="preview-link-btn"
                      @click="copyPublishedPageUrl"
                    >
                      {{ t('custom_page_editor.copy_link') }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <PwcButton
            type="ordinary"
            class="editor-header-action editor-header-action--save"
            :disabled="isSaveDisabled"
            :loading="saveLoading"
            @click="handleSave"
          >
            {{ t('custom_page_editor.btn_save') }}
          </PwcButton>
          <PwcButton
            type="primary"
            class="editor-header-action editor-header-action--publish"
            :disabled="isPublishDisabled"
            :loading="publishLoading"
            @click="handlePublish"
          >
            {{ t('custom_page_editor.btn_publish') }}
          </PwcButton>
          <!-- <button
            class="ai-toggle-btn"
            :class="{ 'is-active': chatSidebarVisible }"
            title="AI 助手"
            @click="chatSidebarVisible = !chatSidebarVisible"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M8 1L9.5 5.5H14L10.5 8.5L12 13L8 10L4 13L5.5 8.5L2 5.5H6.5L8 1Z"
                fill="currentColor"
              />
            </svg>
            AI 助手
          </button> -->
        </div>
      </div>
      <guest-access-panel v-if="guestMode" context="editor" compact />
      <div class="editor-main">
        <aside ref="presetSidebarRef" class="editor-presets-sidebar">
          <div class="editor-presets-sidebar__head">
            <span class="editor-presets-sidebar__head-icon" aria-hidden="true">
              ✦
            </span>
            <strong>{{ t('custom_page_create.components_library') }}</strong>
          </div>
          <div class="editor-presets-sidebar__theme-bar">
            <span class="editor-presets-sidebar__theme-label">
              {{ t('custom_page_editor.theme_color_label') }}
            </span>
            <div
              ref="themePickerWrapRef"
              class="editor-presets-sidebar__theme-picker-wrap"
            >
              <button
                type="button"
                class="editor-presets-sidebar__theme-indicator"
                :style="{ background: activeTheme.primary }"
                @click.stop="toggleThemePicker"
              ></button>
              <div
                v-if="themePickerVisible"
                class="editor-presets-sidebar__theme-popover"
              >
                <div class="editor-presets-sidebar__theme-popover-title">
                  {{ t('custom_page_editor.theme_primary') }}
                </div>
                <div class="editor-presets-sidebar__theme-swatches">
                  <button
                    v-for="theme in THEMES"
                    :key="theme.id"
                    type="button"
                    class="editor-presets-sidebar__theme-swatch"
                    :class="{
                      'is-active': !customTheme && activeThemeId === theme.id
                    }"
                    :style="{ background: theme.primary }"
                    :title="theme.label"
                    @click="handlePresetThemeSelect(theme.id)"
                  ></button>
                </div>
                <div class="editor-presets-sidebar__theme-tokens-title">
                  {{ t('custom_page_editor.custom_color') }}
                </div>
                <div class="editor-presets-sidebar__theme-tokens">
                  <label
                    v-for="field in THEME_COLOR_FIELDS"
                    :key="field.key"
                    class="editor-presets-sidebar__theme-token-row"
                  >
                    <span class="editor-presets-sidebar__theme-token-label">
                      {{ t('custom_page_editor.' + field.labelKey) }}
                    </span>
                    <input
                      type="color"
                      class="editor-presets-sidebar__theme-color-input"
                      :value="themeColorToInputValue(activeTheme[field.key])"
                      @input="handleThemeTokenInput(field.key, $event)"
                    />
                  </label>
                </div>
              </div>
            </div>

            <span
              class="editor-presets-sidebar__theme-label plv-ml-8"
              style="margin-left: 8px"
            >
              {{ t('custom_page_editor.margin_label') }}
            </span>
            <div
              ref="paddingPickerWrapRef"
              class="editor-presets-sidebar__theme-picker-wrap"
            >
              <button
                type="button"
                class="editor-presets-sidebar__padding-indicator"
                @click.stop="togglePaddingPicker"
              >
                <pwc-icon-layout />
              </button>
              <div
                v-if="paddingPickerVisible"
                class="editor-presets-sidebar__theme-popover"
              >
                <div class="editor-presets-sidebar__theme-popover-title">
                  {{ t('custom_page_editor.page_padding_px') }}
                </div>
                <div class="editor-presets-sidebar__padding-inputs">
                  <label class="editor-presets-sidebar__padding-token-row">
                    <span class="editor-presets-sidebar__theme-token-label">
                      {{ t('custom_page_editor.pad_top') }}
                    </span>
                    <input
                      v-model="canvasPadding.top"
                      type="number"
                      class="editor-presets-sidebar__padding-input"
                      @input="applyCanvasBodyStyle"
                    />
                  </label>
                  <label class="editor-presets-sidebar__padding-token-row">
                    <span class="editor-presets-sidebar__theme-token-label">
                      {{ t('custom_page_editor.pad_right') }}
                    </span>
                    <input
                      v-model="canvasPadding.right"
                      type="number"
                      class="editor-presets-sidebar__padding-input"
                      @input="applyCanvasBodyStyle"
                    />
                  </label>
                  <label class="editor-presets-sidebar__padding-token-row">
                    <span class="editor-presets-sidebar__theme-token-label">
                      {{ t('custom_page_editor.pad_bottom') }}
                    </span>
                    <input
                      v-model="canvasPadding.bottom"
                      type="number"
                      class="editor-presets-sidebar__padding-input"
                      @input="applyCanvasBodyStyle"
                    />
                  </label>
                  <label class="editor-presets-sidebar__padding-token-row">
                    <span class="editor-presets-sidebar__theme-token-label">
                      {{ t('custom_page_editor.pad_left') }}
                    </span>
                    <input
                      v-model="canvasPadding.left"
                      type="number"
                      class="editor-presets-sidebar__padding-input"
                      @input="applyCanvasBodyStyle"
                    />
                  </label>
                </div>
              </div>
            </div>

            <span
              class="editor-presets-sidebar__theme-label plv-ml-8"
              style="margin-left: 8px"
            >
              {{ t('custom_page_editor.background_label') }}
            </span>
            <div
              ref="bgImagePickerWrapRef"
              class="editor-presets-sidebar__theme-picker-wrap"
            >
              <button
                type="button"
                class="editor-presets-sidebar__bg-indicator"
                :class="{ 'has-bg': !!canvasBackgroundImage }"
                :style="
                  canvasBackgroundImage
                    ? {
                        backgroundImage: `url('${canvasBackgroundImage}')`,
                        ...canvasBodyBgPreviewFilterStyle(canvasBackgroundBlur)
                      }
                    : undefined
                "
                :title="
                  canvasBackgroundImage
                    ? t('custom_page_editor.bg_set')
                    : t('custom_page_editor.bg_set_action')
                "
                @click.stop="toggleBgImagePicker"
              >
                <svg
                  v-if="!canvasBackgroundImage"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
              </button>
              <div
                v-if="bgImagePickerVisible"
                class="editor-presets-sidebar__theme-popover editor-presets-sidebar__bg-popover"
              >
                <div class="editor-presets-sidebar__theme-popover-title">
                  {{ t('custom_page_editor.bg_canvas') }}
                </div>
                <div class="editor-presets-sidebar__bg-preview-wrap">
                  <div
                    class="editor-presets-sidebar__bg-preview"
                    :style="
                      canvasBackgroundImage
                        ? {
                            backgroundImage: `url('${canvasBackgroundImage}')`,
                            ...canvasBodyBgPreviewFilterStyle(
                              canvasBackgroundBlur
                            )
                          }
                        : undefined
                    "
                  >
                    <span
                      v-if="!canvasBackgroundImage"
                      class="editor-presets-sidebar__bg-preview-empty"
                    >
                      {{ t('custom_page_editor.not_set') }}
                    </span>
                  </div>
                </div>
                <div
                  v-if="canvasBackgroundImage"
                  class="editor-presets-sidebar__bg-blur-control"
                >
                  <label class="editor-presets-sidebar__bg-blur-row">
                    <span class="editor-presets-sidebar__theme-token-label">
                      {{ t('custom_page_editor.bg_blur_label') }}
                    </span>
                    <input
                      v-model.number="canvasBackgroundBlur"
                      type="range"
                      class="editor-presets-sidebar__bg-blur-slider"
                      :min="MIN_CANVAS_BODY_BG_BLUR"
                      :max="MAX_CANVAS_BODY_BG_BLUR"
                      step="1"
                      @input="applyCanvasBodyStyle"
                    />
                    <span class="editor-presets-sidebar__bg-blur-value">
                      {{ canvasBackgroundBlur }}px
                    </span>
                  </label>
                </div>
                <div class="editor-presets-sidebar__bg-actions">
                  <button
                    type="button"
                    class="editor-presets-sidebar__bg-action is-primary"
                    @click="openBackgroundImagePicker"
                  >
                    {{
                      canvasBackgroundImage
                        ? t('custom_page_editor.replace_bg')
                        : t('custom_page_editor.pick_from_library')
                    }}
                  </button>
                  <button
                    v-if="canvasBackgroundImage"
                    type="button"
                    class="editor-presets-sidebar__bg-action"
                    @click="clearCanvasBackgroundImage"
                  >
                    {{ t('custom_page_editor.clear_bg') }}
                  </button>
                </div>
                <p class="editor-presets-sidebar__bg-hint">
                  {{ t('custom_page_editor.bg_help') }}
                </p>
              </div>
            </div>
          </div>
          <div
            class="editor-presets-sidebar__tabs"
            role="tablist"
            aria-label="预设分类"
          >
            <button
              v-for="tab in presetTabs"
              :key="tab.key"
              type="button"
              role="tab"
              class="editor-presets-sidebar__tab"
              :class="{ 'is-active': activePresetTab === tab.key }"
              :aria-selected="activePresetTab === tab.key"
              @click="activePresetTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>

          <div class="editor-presets-sidebar__list">
            <button
              v-for="preset in activePresets"
              :key="preset.id"
              type="button"
              class="editor-preset-card"
              :class="{
                'is-theme': !!preset.themeId,
                'is-active':
                  preset.themeId &&
                  !customTheme &&
                  activeThemeId === preset.themeId
              }"
              :title="preset.name"
              :aria-label="preset.name"
              @click="appendPresetToEditor(preset)"
            >
              <div
                class="editor-preset-card__preview-shell"
                :style="editorCanvasThemeStyle"
              >
                <div
                  class="editor-preset-card__preview-canvas"
                  v-html="preset.html"
                ></div>
              </div>
            </button>
          </div>
        </aside>

        <div class="editor-content">
          <div class="editor-canvas-head">
            <span class="editor-canvas-head__label">
              <i aria-hidden="true"></i>
              {{ t('custom_page_create.ready') }}
            </span>
            <span class="editor-canvas-head__size">600 px</span>
          </div>
          <div class="editor-toolbar-wrap">
            <rte-toolbar
              :is-fullscreen="isFullscreen"
              :main-text-color="activeTheme.textStrong"
              :before-open-llm-modify="ensureLoggedInForGuest"
              @toggle-fullscreen="toggleFullscreen"
              @open-material-selector="handleOpenMaterialSelector"
              @sync-rte="handleRteToolbarSync"
            />
          </div>
          <div class="editor-canvas-stack">
            <div
              ref="editorContainer"
              class="editor-container"
              :style="editorCanvasThemeStyle"
            ></div>
            <div v-if="canvasEmpty" class="editor-empty-canvas">
              <div
                class="editor-empty-canvas__surface"
                aria-hidden="true"
              ></div>
              <div class="editor-empty-canvas__visual" aria-hidden="true">
                <span class="canvas-sheet canvas-sheet--back"></span>
                <span class="canvas-sheet canvas-sheet--middle"></span>
                <span class="canvas-sheet canvas-sheet--front">
                  <i></i>
                  <b></b>
                  <em></em>
                </span>
              </div>
              <span class="editor-empty-canvas__eyebrow">BLANK CANVAS</span>
              <h3>{{ t('custom_page_create.blank_create') }}</h3>
              <p>{{ t('custom_page_create.blank_desc') }}</p>
              <div class="editor-empty-canvas__actions">
                <button
                  type="button"
                  class="canvas-action canvas-action--primary"
                  @click="startBlankEditing"
                >
                  <span>{{ t('custom_page_create.start_blank_edit') }}</span>
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  class="canvas-action canvas-action--ghost"
                  @click="templateDialogVisible = true"
                >
                  <span>{{ t('custom_page_editor.btn_templates') }}</span>
                  <span aria-hidden="true">↗</span>
                </button>
                <button
                  type="button"
                  class="canvas-action canvas-action--text"
                  @click="focusPresetPanel"
                >
                  {{ t('custom_page_create.components_library') }}
                </button>
              </div>
              <div class="editor-empty-canvas__features">
                <span>{{ t('custom_page_create.ready') }}</span>
                <span>{{ t('custom_page_create.step_edit') }}</span>
                <span>{{ t('custom_page_create.step_publish') }}</span>
              </div>
            </div>
          </div>
        </div>

        <ai-chat-sidebar
          v-if="llmEnabled"
          :visible="chatSidebarVisible"
          :editor="editor"
          :build-full-html="buildFullHtml"
          @update:visible="chatSidebarVisible = $event"
          @ai-html-applied="handleAfterAiChatHtmlApplied"
        />
      </div>
    </div>

    <material-selector-dialog
      :value="selectorVisible"
      :default-type="selectorType"
      :allowed-types="[selectorType]"
      need-validate-url="N"
      @input="selectorVisible = $event"
      @select="handleMaterialSelect"
    />
    <column-selector-dialog
      :visible="columnDialogVisible"
      @update:visible="onColumnDialogVisibleChange"
      @confirm="handleColumnDialogConfirm"
    />
    <category-selector-dialog
      :visible="categoryDialogVisible"
      :max-level="categoryMaxLevel"
      :min-level="categoryMinLevel"
      :selection-mode="categorySelectionMode"
      @update:visible="onCategoryDialogVisibleChange"
      @confirm="handleCategoryDialogConfirm"
    />
    <form-template-selector-dialog
      :visible="viewerFormDialogVisible"
      :initial-template-id="
        viewerFormInitialTemplateId === null
          ? undefined
          : viewerFormInitialTemplateId
      "
      @update:visible="onViewerFormDialogVisibleChange"
      @confirm="handleViewerFormDialogConfirm"
    />
    <add-content-dialog
      :visible="routeLinkDialogVisible"
      mode="pick-link"
      @update:visible="routeLinkDialogVisible = $event"
      @pick="onRouteLinkPick"
    />
    <template-selector-dialog
      :visible="templateDialogVisible"
      @update:visible="templateDialogVisible = $event"
      @confirm="handleTemplateConfirm"
    />
    <editor-leave-dialog
      :visible="leaveDialogVisible"
      :saving="leaveDialogSaving"
      @action="handleLeaveDialogAction"
    />
  </div>
</template>

<script lang="ts" setup>
import {
  ref,
  shallowRef,
  onMounted,
  onBeforeUnmount,
  computed,
  watch,
  nextTick
} from 'vue';
import { useRouter, useRoute } from '@/hooks/use-router';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import {
  PwcButton,
  PwcInput,
  PwcIconLayout,
  PwcDropdown,
  PwcDropdownMenu,
  PwcDropdownItem
} from '@polyv/vue-components';
import { plvConfirm } from '@/tools/components';
import { copyTextToClipboard } from '@/tools/common';
import { switchAppLanguage, useI18n } from '@/intl/i18n';
import { useSystemSettingStore, Language } from '@/store/system-setting';
import {
  setCustomPageLeaveGuard,
  consumeCustomPageLeaveConfirmedOnce
} from './leave-guard';
import grapesjs from 'grapesjs';
import zh from 'grapesjs/locale/zh';
import 'grapesjs/dist/css/grapes.min.css';

import MaterialSelectorDialog from '../material/components/material-selector-dialog.vue';
import AddContentDialog, {
  type AddContentPickLinkPayload
} from '../user-video-category/add-content-dialog.vue';
import {
  buildPresetRouteColumnWatchUrl,
  buildPresetRouteVideoWatchUrl
} from './tools/preset-route-watch-urls';
import {
  getCustomPageDetailApi,
  createCustomPageApi,
  updateCustomPageApi,
  publishCustomPageApi
} from '@/apis/custom-page';
import type {
  VideoColumnItem,
  VideoColumnVideoItem
} from '@/apis/video-column';
import { type UserVideoCategoryTreeItem } from '@/apis/user-video-category';
import { useUserInfoStore } from '@/store/user-info';
import type { MaterialType } from '@/types/material';
import { polyvVideoPlugin } from './plugins/video';
import { polyvAudioPlugin, wrapBareAudioInEditor } from './plugins/audio';
import { polyvColumnPlugin } from './plugins/column';
import { polyvCarouselPlugin } from './plugins/carousel';
import { polyvVideoWidgetsPlugin } from './plugins/video-widgets';
import {
  applyColumnSelectionToPolyvColumn,
  findPolyvColumnInTree
} from './plugins/column-preset-apply';
import { polyvCategoryPlugin } from './plugins/category';
import {
  renderCategoryContentInEditor,
  renderCategoryVideoListInEditor,
  renderCategoryVideoListTabsFromParentInEditor
} from './plugins/category-card-templates';
import { setGjsIframeBody } from './plugins/category-grid-detail';
import {
  isGjsProjectData,
  sanitizeGjsProjectData
} from './tools/sanitize-gjs-project-data';
import { polyvPdfPlugin } from './plugins/pdf';
import {
  polyvViewerFormPlugin,
  findPolyvViewerFormInTree,
  refreshViewerFormEditorPreview
} from './plugins/viewer-form';
import {
  syncRteContent,
  createCustomRte,
  richTextEditorPlugin,
  injectCanvasStyles,
  setupCanvasClickHandler,
  setCanvasSharePageFooter,
  rteState
} from './plugins/rich-text-editor';
import {
  findNearestPresetSectionBlock,
  applyPresetLockAfterInsert,
  setupPresetSectionInteraction,
  refreshPresetSectionAfterCanvasReload
} from './plugins/preset-section-interaction';
import RteToolbar from './components/rte-toolbar.vue';
import AiChatSidebar from './components/ai-chat-sidebar.vue';
import ColumnSelectorDialog from './components/column-selector-dialog.vue';
import CategorySelectorDialog from './components/category-selector-dialog.vue';
import FormTemplateSelectorDialog from './components/form-template-selector-dialog.vue';
import TemplateSelectorDialog from './components/template-selector-dialog.vue';
import EditorLeaveDialog from './components/editor-leave-dialog.vue';
import type { PageTemplate } from './page-templates';
import {
  getPageTemplateById,
  parseTemplateIdFromRouteQuery
} from './tools/guest-template-from-query';
import {
  DEFAULT_PRESET_TAB,
  PRESET_TAB_KEYS,
  getPresetTabs,
  THEMES,
  THEME_COLOR_FIELDS,
  DEFAULT_THEME_ID,
  type ThemePreset,
  type ThemeColorKey,
  type ThemeTokens,
  getThemeById,
  createThemeCssRule,
  inferThemeIdFromCss,
  normalizeThemeColorHex,
  themeColorToInputValue,
  parseThemeTokensFromCss,
  findPresetThemeIdByTokens,
  findThemeIdByPrimary,
  generateThemeFromPrimary
} from './editor-presets';
import {
  buildAllPresetArrays,
  type EditorPresetItem,
  type PresetTabKey
} from './content-presets';
import {
  resolveSharePageFooterForEditor,
  setSharePageFooterView
} from './tools/share-page-footer';
import { getSharePageFoolterSettingApi } from '@/apis/secure-video';
import {
  PRESET_ROUTE_LINK_ATTR,
  PRESET_ROUTE_FORM_TEMPLATE_ID_ATTR,
  PRESET_ROUTE_FORM_TEMPLATE_NAME_ATTR,
  PRESET_ROUTE_FORM_SCHEMA_ATTR,
  findNearestRoutePresetComponent
} from './plugins/preset-route-link';
import { useDeployInfoStore } from '@/store/deploy-info';
import { storeToRefs } from 'pinia';
import {
  TOKEN_KEY,
  CUSTOM_PAGE_GUEST_LOCAL_DRAFT_PAGE_ID_KEY,
  CUSTOM_PAGE_GUEST_LOCAL_PROJECT_KEY
} from '@/utils/const';
import { md5 } from '@/utils/utils';
import type { FormTemplate } from '@/types/column-form-template';
import { defaultQRStyles } from '@/pages/secure-video/qr-code/constant';
import QRCodeStyling from 'qr-code-styling';
import GuestAccessPanel from '@/components/guest-access-panel.vue';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import { rewriteWatchUrlToShareHost } from '@/utils/resolveWatchShareBaseUrl';
import { getVodPrivateRuntimeField } from '@/utils/vod-private-runtime';
import { useCustomDomainStore } from '@/store/custom-domain';

// 抽出的业务模块
import {
  hasBottomNav,
  getActivePageContainer,
  bindBottomNavClickEvents,
  unbindBottomNavClickEvents
} from './plugins/multi-page-nav';
import { createRouteHoverActions } from './plugins/route-hover-actions';
import { createHandleMaterialSelect } from './plugins/material-select-handler';
import {
  getCategoryLevelLimit,
  getCategoryMinLevel,
  getCategorySelectionMode
} from './tools/category-level';
import { isTextComponentEmpty } from './tools/is-text-component-empty';
import { isComponentUnderAncestor } from './tools/is-component-under-ancestor';
import {
  uploadDraftToOss,
  uploadDraftPreviewToOss,
  uploadPublishedHtmlToOss,
  fetchText,
  extractHashFromPreviewUrl
} from './tools/custom-page-oss';
import {
  buildFullHtml as buildFullHtmlRaw,
  type CanvasPadding
} from './tools/build-full-html';
import {
  DEFAULT_SHARE_PAGE_FOOTER,
  resolveSharePageFooterFromSetting,
  type SharePageFooterView
} from '@/utils/share-page-footer';
import {
  CANVAS_BODY_BG_BLUR_VAR,
  CANVAS_BODY_BG_IMAGE_VAR,
  DEFAULT_CANVAS_BODY_BG_BLUR,
  MAX_CANVAS_BODY_BG_BLUR,
  MIN_CANVAS_BODY_BG_BLUR,
  canvasBodyBgPreviewFilterStyle,
  formatCanvasBodyBgImageVar,
  parseCanvasBodyBackgroundFromCss
} from './tools/canvas-body-background';

const { t, currentLang } = useI18n();
const systemSettingStore = useSystemSettingStore();
const customDomainStore = useCustomDomainStore();

const GUEST_LANGUAGE_ORDER: Language[] = [
  Language.ES_ES,
  Language.ZH_CN,
  Language.ZH_TW,
  Language.EN_US,
  Language.KO_KR,
  Language.JA_JP
];

const guestLanguageOptions = computed(() =>
  GUEST_LANGUAGE_ORDER.map((value) => ({
    value,
    label: t(`common_nav.lang_${value}`)
  }))
);

const currentLangLabel = computed(() =>
  t(`common_nav.lang_${currentLang.value}`)
);

async function onGuestPickLanguage(lang: Language) {
  await switchAppLanguage(lang);
}

const props = withDefaults(
  defineProps<{
    /** 访客模式：无登录可浏览，触发需登录操作时跳转登录页 */
    guestMode?: boolean;
  }>(),
  { guestMode: false }
);

// 四种素材图标（素材工具条与 Block 共用）
const blockIcons = {
  video:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2"></rect></svg>',
  image:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>',
  audio:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>'
};

type EditorPreset = EditorPresetItem;

const router = useRouter();
const route = useRoute();

const editorContainer = ref<HTMLElement | null>(null);
const presetSidebarRef = ref<HTMLElement | null>(null);
const canvasEmpty = ref(true);
const pageName = ref('');
const sharePageFooter = ref<SharePageFooterView>({
  ...DEFAULT_SHARE_PAGE_FOOTER
});
const editor = ref<any>(null);
/** 点击侧栏预设时 getSelected 常退化为 wrapper，用于保留「刚在画布上点过的」组件 */
const lastMeaningfulCanvasComponent = shallowRef<any>(null);
const pageId = ref<string | null>(null);
const isEditMode = computed(() => !!route.params.id);
const fullHtmlUrl = ref<string>('');
const publishedShareUrl = computed(() => {
  const raw = fullHtmlUrl.value;
  if (getVodPrivateRuntimeField('watchDomain')) {
    return raw;
  }
  return rewriteWatchUrlToShareHost(raw, customDomainStore.current);
});
/** 已发布页面的内容 hash（来自接口 fullHtmlHash），用于判断发布按钮是否禁用 */
const fullHtmlHash = ref<string>('');
/** 页面状态：draft 未发布、published 已发布，用于发布按钮禁用逻辑 */
const pageStatus = ref<'draft' | 'published'>('draft');
const draftPreviewUrl = ref<string>('');
const guestLocalPreviewHash = ref('');
let guestLocalPreviewObjectUrl: string | null = null;
// 当前内容 hash 缓存，避免在 computed 中调用 buildFullHtml 导致无限循环
const cachedCurrentHash = ref('');
/** 编辑模式下 getCustomPageDetailApi 是否尚未完成，用于禁用保存按钮 */
const editPageLoaded = ref(false);

function refreshCanvasEmptyState() {
  const wrapper = editor.value?.getWrapper?.();
  canvasEmpty.value = !wrapper || wrapper.components().length === 0;
}

// ==================================================
// 画布滚轮转发
// GrapesJS 画布是同源 iframe，实测 iframe 内的滚动容器到达边界后
// 不会向父页面发生原生滚动接力，因此必须显式转发；
// 同时转发时必须 preventDefault，否则画布与页面会同时滚动（双重滚动）。
// ==================================================
/**
 * 画布滚轮策略
 *
 * 画布 iframe 的滚动链是断的：.gjs-frame 为 overflow: clip、
 * .editor-container 为 overflow: hidden + overscroll-behavior: contain，
 * 浏览器不会把滚轮接力给页面，因此必须显式转发。
 *
 * 转发策略（按优先级）：
 * 1. 页面能滚就先滚页面 —— 画布内部常有几十像素的残余滚动量，
 *    若让画布先吃事件，第一个滚轮就「白滚」，手感表现为迟钝；
 * 2. 页面到边界后交给画布自身；
 * 3. 两边都滚不动时不吞事件，交回浏览器。
 *
 * 另外热路径里不做 getComputedStyle、不逐层遍历，并用 scrollBy 走合成器路径。
 */
function hasScrollRoom(element: HTMLElement | null, deltaY: number) {
  if (!element) {
    return false;
  }
  if (element.scrollHeight <= element.clientHeight + 1) {
    return false;
  }
  return deltaY > 0
    ? element.scrollTop + element.clientHeight < element.scrollHeight - 1
    : element.scrollTop > 0;
}

/** 画布内部还能滚就先交给画布，只查两个节点，避免逐层取计算样式 */
function iframeHasScrollRoom(doc: Document, deltaY: number) {
  const root = doc.scrollingElement as HTMLElement | null;
  return hasScrollRoom(root, deltaY) || hasScrollRoom(doc.body, deltaY);
}

type EditorScroller = HTMLElement | Window | null;
let cachedEditorScroller: EditorScroller | undefined;

/**
 * 外层真正的滚动容器：登录态整页不滚（滚动条在内部容器上），
 * 访客态是文档本身。结果做缓存，尺寸变化时再失效，
 * 不在每次滚轮事件里重新遍历祖先。
 */
function resolveEditorScroller(): EditorScroller {
  let element = document.querySelector<HTMLElement>('.editor-container');
  while (element) {
    const overflowY = window.getComputedStyle(element).overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      element.scrollHeight > element.clientHeight + 1
    ) {
      return element;
    }
    element = element.parentElement;
  }
  const root = document.scrollingElement as HTMLElement | null;
  if (root && root.scrollHeight > root.clientHeight + 1) {
    return root;
  }
  return null;
}

function getEditorScroller(): EditorScroller {
  if (cachedEditorScroller === undefined) {
    cachedEditorScroller = resolveEditorScroller();
  }
  return cachedEditorScroller;
}

function invalidateEditorScrollerCache() {
  cachedEditorScroller = undefined;
}

function scrollEditorScroller(
  target: NonNullable<EditorScroller>,
  deltaY: number
) {
  if (target === window || target === document.scrollingElement) {
    window.scrollBy({ top: deltaY, left: 0, behavior: 'auto' });
    return;
  }
  (target as HTMLElement).scrollBy({ top: deltaY, left: 0, behavior: 'auto' });
}

function bindCanvasWheelForwarding(ed: any, retry = 0) {
  if (editorInstanceDestroyed) return;
  const frameEl = ed?.Canvas?.getFrameEl?.() as HTMLIFrameElement | undefined;
  const doc = frameEl?.contentDocument;
  if (!doc) {
    // iframe 文档可能尚未就绪，短暂重试，避免滚轮转发漏绑
    if (retry < 8)
      setTimeout(() => bindCanvasWheelForwarding(ed, retry + 1), 150);
    return;
  }
  if ((doc as any).__qrCanvasWheelForwardBound) return;
  (doc as any).__qrCanvasWheelForwardBound = true;
  const handler = (event: WheelEvent) => {
    const deltaY = event.deltaY;
    if (!deltaY) return;
    const scroller = getEditorScroller();
    if (scroller && hasScrollRoom(scroller as HTMLElement, deltaY)) {
      // 页面优先：否则第一个滚轮会被画布内部残余滚动量吃掉，
      // 表现为「在空白创建区上滚不动、移开又正常」。
      event.preventDefault();
      scrollEditorScroller(scroller, deltaY);
      return;
    }
    // 页面到边界后交给画布自身；都滚不动就不吞事件
    if (!iframeHasScrollRoom(doc, deltaY) && !scroller) {
      cachedEditorScroller = undefined;
    }
  };
  doc.addEventListener('wheel', handler, { passive: false });
}

function revokeGuestLocalPreview() {
  if (guestLocalPreviewObjectUrl) {
    URL.revokeObjectURL(guestLocalPreviewObjectUrl);
    guestLocalPreviewObjectUrl = null;
  }
}

function isGuestLocalPreviewUrl(url: string) {
  return url.startsWith('blob:');
}

function saveGuestLocalDraft(): boolean {
  if (!editor.value) return false;
  try {
    syncRteContent(editor.value);
    const projectData = sanitizeGjsProjectData(editor.value.getProjectData());
    const projectJson = JSON.stringify(projectData);
    const html = buildFullHtml();
    const hash = md5(html);
    localStorage.setItem(
      CUSTOM_PAGE_GUEST_LOCAL_PROJECT_KEY,
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        pageName: pageName.value.trim() || '未命名页面',
        projectJson,
        hash
      })
    );
    revokeGuestLocalPreview();
    const blob = new Blob([html], { type: 'text/html' });
    guestLocalPreviewObjectUrl = URL.createObjectURL(blob);
    draftPreviewUrl.value = guestLocalPreviewObjectUrl;
    guestLocalPreviewHash.value = hash;
    cachedCurrentHash.value = hash;
    editPageLoaded.value = true;
    Toast.success(t('custom_page_editor.toast_save_ok'));
    return true;
  } catch (error) {
    console.error('Guest local draft save failed:', error);
    Toast.error(t('custom_page_editor.toast_save_failed'));
    return false;
  }
}

function loadGuestLocalDraft(): boolean {
  if (!editor.value) return false;
  try {
    const raw = localStorage.getItem(CUSTOM_PAGE_GUEST_LOCAL_PROJECT_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved?.projectJson) return false;
    const projectData = JSON.parse(saved.projectJson);
    editor.value.loadProjectData(sanitizeGjsProjectData(projectData));
    pageName.value = saved.pageName || '';
    guestLocalPreviewHash.value = saved.hash || '';
    editPageLoaded.value = true;
    nextTick(() => {
      wrapBareAudioInEditor(editor.value);
      injectCanvasStyles(editor.value);
      setupCanvasClickHandler(editor.value);
      refreshPresetSectionAfterCanvasReload(editor.value);
      bindRouteHoverEntry();
      refreshCanvasEmptyState();
      updateCachedCurrentHash();
    });
    return true;
  } catch (error) {
    console.warn('Guest local draft restore skipped:', error);
    return false;
  }
}

function focusPresetPanel() {
  const firstPreset = presetSidebarRef.value?.querySelector<HTMLElement>(
    '.editor-preset-card'
  );
  firstPreset?.scrollIntoView({
    behavior: 'smooth',
    block: 'center'
  });
  firstPreset?.focus({ preventScroll: true });
}

function escapeBlankStarterText(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function focusBlankCanvasComponent(component: any) {
  if (!component) return;
  await nextTick();
  component.getEl?.()?.scrollIntoView?.({
    behavior: 'smooth',
    block: 'center'
  });
  try {
    const frameEl = editor.value?.Canvas?.getFrameEl?.();
    frameEl?.focus?.();
    frameEl?.contentWindow?.focus?.();
  } catch {
    // 画布 iframe 尚未挂载时，保留当前选择状态即可。
  }
}

async function startBlankEditing() {
  await nextTick();
  const currentEditor = editor.value;
  const wrapper = currentEditor?.getWrapper?.();
  if (!currentEditor || !wrapper) return;

  canvasEmpty.value = false;
  let starter: any = null;

  if (wrapper.components().length === 0) {
    const title = escapeBlankStarterText(
      t('custom_page_create.blank_canvas_title')
    );
    const hint = escapeBlankStarterText(
      t('custom_page_create.blank_canvas_hint')
    );
    const added = wrapper.components().add(`
      <section
        data-cp-blank-starter="1"
        style="box-sizing:border-box;min-height:540px;padding:68px 48px;background:linear-gradient(145deg,#F8FAFC 0%,#FFFFFF 52%,#F8FAFC 100%);color:#172554;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;"
      >
        <div style="box-sizing:border-box;max-width:560px;padding:54px 52px;border:1px solid #F8FAFC;border-radius:30px;background:rgba(255,255,255,.9);box-shadow:0 24px 70px rgba(11, 18, 32, .1);">
          <span style="display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border:1px solid #F8FAFC;border-radius:999px;background:#F8FAFC;color:#0F766E;font-size:11px;font-weight:700;letter-spacing:.14em;">
            <span style="width:6px;height:6px;border-radius:50%;background:#0F766E;box-shadow:0 0 0 4px rgba(15, 118, 110, .1);"></span>
            BLANK CANVAS
          </span>
          <h1
            data-gjs-type="text"
            data-cp-blank-title="1"
            style="margin:26px 0 0;color:#172554;font-size:52px;font-weight:720;line-height:1.12;letter-spacing:-.045em;"
          >${title}</h1>
          <p
            data-gjs-type="text"
            data-cp-blank-hint="1"
            style="margin:18px 0 0;color:#64748B;font-size:16px;line-height:1.8;"
          >${hint}</p>
          <div style="margin-top:32px;padding-top:24px;border-top:1px solid #E7F5F3;color:#64748B;font-size:12px;line-height:1.7;">
            <strong style="display:block;margin-bottom:5px;color:#172554;font-size:13px;">${escapeBlankStarterText(t('custom_page_create.components_library'))}</strong>
            <span>${escapeBlankStarterText(t('custom_page_create.blank_desc'))}</span>
          </div>
        </div>
      </section>
    `);
    starter = Array.isArray(added) ? added[0] : added;
  }

  const titleTarget =
    starter?.find?.('[data-cp-blank-title="1"]')?.[0] || starter;
  if (titleTarget) currentEditor.select(titleTarget);
  refreshCanvasEmptyState();
  await focusBlankCanvasComponent(titleTarget);
}

function readGuestLocalDraftPageId(): string | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return null;
  }
  const v = localStorage.getItem(CUSTOM_PAGE_GUEST_LOCAL_DRAFT_PAGE_ID_KEY);
  return v?.trim() || null;
}

function persistGuestLocalDraftPageId(id: string) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  localStorage.setItem(CUSTOM_PAGE_GUEST_LOCAL_DRAFT_PAGE_ID_KEY, id);
}

function clearGuestLocalDraftPageId() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  localStorage.removeItem(CUSTOM_PAGE_GUEST_LOCAL_DRAFT_PAGE_ID_KEY);
}

/** 从远端拉草稿完成前禁用保存（/edit/:id 或访客已持久化 id） */
const awaitingRemoteDraft = computed(() => {
  const needLoadFromApi =
    (isEditMode.value && !!route.params.id) ||
    (props.guestMode && !!pageId.value);
  return needLoadFromApi && !editPageLoaded.value;
});

// 二维码相关（草稿预览 / 正式页面各一套）
const qrCodeRef = ref<HTMLDivElement | null>(null);
const publishedQrRef = ref<HTMLDivElement | null>(null);
let qrCode: QRCodeStyling | null = null;
let publishedQrCode: QRCodeStyling | null = null;

// 预览弹窗（点击按钮显示，点击外部关闭）
const previewPopupVisible = ref(false);
const previewLoading = ref(false);
const saveLoading = ref(false);
const publishLoading = ref(false);
const previewPopupWrapRef = ref<HTMLElement | null>(null);
const themePickerWrapRef = ref<HTMLElement | null>(null);
const themePickerVisible = ref(false);
const paddingPickerWrapRef = ref<HTMLElement | null>(null);
const paddingPickerVisible = ref(false);
const DEFAULT_CANVAS_PADDING: CanvasPadding = {
  top: 30,
  right: 20,
  bottom: 30,
  left: 20
};
const EDGE_TO_EDGE_CANVAS_PADDING: CanvasPadding = {
  top: 0,
  right: 0,
  bottom: 0,
  left: 0
};
// 整屏背景图模版（body 完全被 bg 图铺满）：必须把 body padding 归零，
// 否则 canvas body 的 30/20 留白会在背景图四周露出底色，破坏沉浸感。
const EDGE_TO_EDGE_TEMPLATE_CATEGORY = '沉浸背景';

const canvasPadding = ref<CanvasPadding>({ ...DEFAULT_CANVAS_PADDING });

// 画布 body 背景图（整页背景）。空串表示未设置。
// 写入画布后会体现在 `body { background-image: url(...); ... }` 规则里，
// 随画布 CSS 一起保存 / 读取，所以预览 / 发布 / 二次编辑都会保留。
const canvasBackgroundImage = ref<string>('');
/** 画布 body 背景图高斯模糊（px），0 表示不模糊 */
const canvasBackgroundBlur = ref<number>(0);
const bgImagePickerVisible = ref(false);
const bgImagePickerWrapRef = ref<HTMLElement | null>(null);
/**
 * 从工具栏「背景图」入口打开素材库时置为 true；
 * handleMaterialSelect 命中后把 URL 写到 canvasBackgroundImage 而非某个 <img>。
 */
const bodyBgImageMode = ref(false);

// 点击弹窗外部关闭
const closePreviewOnClickOutside = (e: MouseEvent) => {
  if (
    previewPopupWrapRef.value &&
    !previewPopupWrapRef.value.contains(e.target as Node)
  ) {
    previewPopupVisible.value = false;
  }
};

const closeThemePickerOnClickOutside = (e: MouseEvent) => {
  if (
    themePickerWrapRef.value &&
    !themePickerWrapRef.value.contains(e.target as Node)
  ) {
    themePickerVisible.value = false;
  }
};

const closePaddingPickerOnClickOutside = (e: MouseEvent) => {
  if (
    paddingPickerWrapRef.value &&
    !paddingPickerWrapRef.value.contains(e.target as Node)
  ) {
    paddingPickerVisible.value = false;
  }
};

const closeBgImagePickerOnClickOutside = (e: MouseEvent) => {
  if (
    bgImagePickerWrapRef.value &&
    !bgImagePickerWrapRef.value.contains(e.target as Node)
  ) {
    bgImagePickerVisible.value = false;
  }
};

const devices = [
  { name: 'iOS - iPhone 12/13/14', width: '600px', widthMedia: '600px' }
];

// 弹窗状态
const selectorVisible = ref(false);
const columnDialogVisible = ref(false);
const columnTargetComponent = ref<any | null>(null);
const categoryDialogVisible = ref(false);
const templateDialogVisible = ref(false);
const leaveDialogVisible = ref(false);
const leaveDialogSaving = ref(false);
let leaveDialogResolve: ((allowed: boolean) => void) | null = null;
let leaveDialogPromise: Promise<boolean> | null = null;

function closeLeaveDialog(allowed: boolean) {
  leaveDialogVisible.value = false;
  leaveDialogSaving.value = false;
  const resolve = leaveDialogResolve;
  leaveDialogResolve = null;
  leaveDialogPromise = null;
  resolve?.(allowed);
}

function openLeaveDialog(): Promise<boolean> {
  if (leaveDialogPromise) return leaveDialogPromise;
  leaveDialogPromise = new Promise((resolve) => {
    leaveDialogResolve = resolve;
    leaveDialogVisible.value = true;
  });
  return leaveDialogPromise;
}

async function handleLeaveDialogAction(action: 'save' | 'leave' | 'stay') {
  if (leaveDialogSaving.value) return;
  if (action === 'stay') {
    closeLeaveDialog(false);
    return;
  }
  if (action === 'leave') {
    closeLeaveDialog(true);
    return;
  }

  leaveDialogSaving.value = true;
  const saved = await handleSave();
  closeLeaveDialog(saved === true);
}
const categoryTargetComponent = ref<any | null>(null);
const categoryMaxLevel = ref<number | null>(null);
const categoryMinLevel = ref<number | null>(null);
const categorySelectionMode = ref<'node-level' | 'hierarchy-depth'>(
  'node-level'
);
const viewerFormDialogVisible = ref(false);
const viewerFormTargetComponent = ref<any | null>(null);
const viewerFormInitialTemplateId = ref<number | null>(null);
const selectorType = ref<MaterialType>('video');
const rteImageMode = ref(false);
const isFullscreen = ref(false);
const chatSidebarVisible = ref(false);
const deployInfoStore = useDeployInfoStore();
const { llmEnabled } = storeToRefs(deployInfoStore);
const presetTabs = computed(() => getPresetTabs(t));
const activePresetTab = ref<PresetTabKey>(DEFAULT_PRESET_TAB);
const activeThemeId = ref(DEFAULT_THEME_ID);
const customTheme = ref<ThemePreset | null>(null);
// 记录当前需要填充素材的组件（避免弹窗期间选区丢失）
const materialTargetComponent = ref<any | null>(null);
const activePresets = computed<EditorPreset[]>(
  () =>
    buildAllPresetArrays(t, { locale: currentLang.value })[
      activePresetTab.value
    ] || []
);
const activeTheme = computed<ThemePreset>(
  () => customTheme.value || getThemeById(activeThemeId.value)
);
const editorCanvasThemeStyle = computed(() =>
  createThemeCssRule(activeTheme.value)
);
const routeLinkPanelVisible = ref(false);
const routeLinkInput = ref('');
const routeLinkDialogVisible = ref(false);
const activeRouteComponent = ref<any | null>(null);

let routeLinkSyncing = false;
let routeLinkPanelPinned = false;

/** 游客模式下需要登录时的出口：跳转登录页 */
async function ensureLoggedInForGuest(): Promise<boolean> {
  if (!props.guestMode) return true;
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    try {
      await useUserInfoStore().getUserInfo(true);
      return true;
    } catch {
      localStorage.removeItem(TOKEN_KEY);
    }
  }
  window.location.href = `${window.location.origin}${window.location.pathname}#/login`;
  return false;
}


const openRouteLinkPanelForComponent = async (routeComponent: any) => {
  if (!routeComponent) return;
  if (!(await ensureLoggedInForGuest())) return;
  activeRouteComponent.value = routeComponent;
  routeLinkPanelVisible.value = true;
  const attrs = routeComponent.getAttributes?.() || {};
  routeLinkSyncing = true;
  const formTid = String(
    attrs[PRESET_ROUTE_FORM_TEMPLATE_ID_ATTR] || ''
  ).trim();
  const formSchema = String(attrs[PRESET_ROUTE_FORM_SCHEMA_ATTR] || '').trim();
  if (formTid && formSchema) {
    routeLinkInput.value = String(
      attrs[PRESET_ROUTE_FORM_TEMPLATE_NAME_ATTR] || `表单 #${formTid}`
    );
  } else {
    routeLinkInput.value = String(attrs[PRESET_ROUTE_LINK_ATTR] || '');
  }
  if (attrs.class && attrs.class.includes('not-link')) {
    routeLinkDialogVisible.value = false;
    return;
  }
  routeLinkDialogVisible.value = true;
  nextTick(() => {
    routeLinkSyncing = false;
  });
};

const syncRouteLinkPanelFromSelection = async () => {
  const currentEditor = editor.value;
  if (!currentEditor) return;
  const selected = currentEditor.getSelected?.();
  const wrapper = currentEditor.getWrapper?.();
  if (!selected || !wrapper) {
    if (routeLinkPanelPinned && activeRouteComponent.value) return;
    routeLinkPanelVisible.value = false;
    activeRouteComponent.value = null;
    routeLinkInput.value = '';
    return;
  }

  const routeComponent = findNearestRoutePresetComponent(selected, wrapper);
  if (!routeComponent) {
    if (routeLinkPanelPinned && activeRouteComponent.value) return;
    routeLinkPanelVisible.value = false;
    activeRouteComponent.value = null;
    routeLinkInput.value = '';
    return;
  }

  routeLinkPanelPinned = false;
  await openRouteLinkPanelForComponent(routeComponent);
};

const CLEAR_ROUTE_FORM_ATTRS = {
  [PRESET_ROUTE_FORM_TEMPLATE_ID_ATTR]: '',
  [PRESET_ROUTE_FORM_TEMPLATE_NAME_ATTR]: '',
  [PRESET_ROUTE_FORM_SCHEMA_ATTR]: ''
} as const;

// 路由悬浮操作条：所有 DOM 交互都收敛在独立模块
const { bindRouteHoverEntry, scheduleBindRouteHoverEntry } =
  createRouteHoverActions(() => editor.value, {
    openRouteLinkPanel: (routeComponent: any) => {
      void openRouteLinkPanelForComponent(routeComponent);
    },
    pinRouteLinkPanel: () => {
      routeLinkPanelPinned = true;
    },
    translate: (key, params) =>
      params === undefined
        ? t(key)
        : t(key, params as Record<string, string | number>)
  });

const onRouteLinkPick = (payload: AddContentPickLinkPayload) => {
  const target = activeRouteComponent.value;
  if (!target) return;
  if (payload.type === 'viewer-form') {
    target.addAttributes?.({
      [PRESET_ROUTE_LINK_ATTR]: '',
      ...CLEAR_ROUTE_FORM_ATTRS,
      [PRESET_ROUTE_FORM_TEMPLATE_ID_ATTR]: String(payload.templateId),
      [PRESET_ROUTE_FORM_TEMPLATE_NAME_ATTR]: payload.templateName,
      [PRESET_ROUTE_FORM_SCHEMA_ATTR]: payload.schema
    });
    routeLinkInput.value =
      payload.templateName || `表单 #${payload.templateId}`;
    scheduleBindRouteHoverEntry();
    return;
  }
  const url =
    payload.type === 'video'
      ? buildPresetRouteVideoWatchUrl(payload.videoPoolId)
      : payload.type === 'column'
        ? buildPresetRouteColumnWatchUrl(payload.rid)
        : payload.url;
  target.addAttributes?.({
    ...CLEAR_ROUTE_FORM_ATTRS,
    [PRESET_ROUTE_LINK_ATTR]: url
  });
  routeLinkInput.value = url;
  scheduleBindRouteHoverEntry();
};

/** 与 .custom-page-editor.is-fullscreen（z-index:9999）配合：`polyv-ui-overrides` 对 body 下 plv/pwc 弹层提权。 */
const FULLSCREEN_BODY_CLASS = 'cp-custom-page-editor-fullscreen';

const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value;
  if (typeof document !== 'undefined') {
    document.body.classList.toggle(FULLSCREEN_BODY_CLASS, isFullscreen.value);
  }
};

const applyCanvasBodyStyle = () => {
  const currentEditor = editor.value;
  if (!currentEditor) return;

  const themeRule = createThemeCssRule(activeTheme.value);
  const paddingStr = `${canvasPadding.value.top}px ${canvasPadding.value.right}px ${canvasPadding.value.bottom}px ${canvasPadding.value.left}px`;

  const mergedRule: Record<string, string> = {
    ...themeRule,
    display: 'flex',
    'flex-direction': 'column',
    'min-height': '100%',
    'box-sizing': 'border-box',
    padding: paddingStr
  };

  // 画布 body 背景图：URL / 模糊写入 CSS 变量，由 body::before 伪元素渲染
  // （见 canvasBodyBackgroundLayerCss）。无图时显式 none / 0，避免遗留旧值。
  if (canvasBackgroundImage.value) {
    mergedRule[CANVAS_BODY_BG_IMAGE_VAR] = formatCanvasBodyBgImageVar(
      canvasBackgroundImage.value
    );
    mergedRule[CANVAS_BODY_BG_BLUR_VAR] = String(canvasBackgroundBlur.value);
  } else {
    mergedRule[CANVAS_BODY_BG_IMAGE_VAR] = 'none';
    mergedRule[CANVAS_BODY_BG_BLUR_VAR] = '0';
  }
  // 清掉旧版直接写在 body 上的 background-image，避免与伪元素层叠
  mergedRule['background-image'] = 'none';

  currentEditor.Css.setRule('body', mergedRule);

  const canvasBody = currentEditor.Canvas?.getBody?.();
  if (canvasBody?.style) {
    Object.entries(mergedRule).forEach(([key, value]) => {
      canvasBody.style.setProperty(key, value);
    });
  }
};

const openBackgroundImagePicker = async () => {
  const ed = editor.value;
  if (!ed) return;
  if (!(await ensureLoggedInForGuest())) return;
  bgImagePickerVisible.value = false;
  bodyBgImageMode.value = true;
  selectorType.value = 'image';
  // 走 open-assets 会把当前选中组件记成 target；body 背景不涉及组件，清空 target 避免误伤
  materialTargetComponent.value = null;
  selectorVisible.value = true;
};

const clearCanvasBackgroundImage = () => {
  canvasBackgroundImage.value = '';
  canvasBackgroundBlur.value = 0;
  applyCanvasBodyStyle();
};

const setCanvasBackgroundImage = (url: string) => {
  const hadImage = !!canvasBackgroundImage.value;
  canvasBackgroundImage.value = url || '';
  if (url && !hadImage) {
    canvasBackgroundBlur.value = DEFAULT_CANVAS_BODY_BG_BLUR;
  }
  if (!url) {
    canvasBackgroundBlur.value = 0;
  }
  applyCanvasBodyStyle();
};

const toggleBgImagePicker = () => {
  bgImagePickerVisible.value = !bgImagePickerVisible.value;
  if (bgImagePickerVisible.value) {
    themePickerVisible.value = false;
    paddingPickerVisible.value = false;
  }
};

const applyThemeToCanvasWithTheme = (_theme: ThemePreset) => {
  applyCanvasBodyStyle();
};

const applyPresetThemeToCanvas = (themeId: string) => {
  const theme = getThemeById(themeId);
  activeThemeId.value = theme.id;
  customTheme.value = null;
  applyThemeToCanvasWithTheme(theme);
};

const applyCustomThemeFromTokens = (tokens: ThemeTokens) => {
  const matchedId = findPresetThemeIdByTokens(tokens);
  if (matchedId) {
    applyPresetThemeToCanvas(matchedId);
    return;
  }
  const next: ThemePreset = {
    id: 'custom',
    label: '自定义',
    ...tokens
  };
  customTheme.value = next;
  applyThemeToCanvasWithTheme(next);
};

const syncThemeFromEditorCss = () => {
  const currentEditor = editor.value;
  if (!currentEditor) return;

  const css = currentEditor.getCss();
  const parsed = parseThemeTokensFromCss(css);
  if (!parsed) {
    applyPresetThemeToCanvas(inferThemeIdFromCss(css));
    return;
  }
  applyCustomThemeFromTokens(parsed);
};

const toggleThemePicker = () => {
  themePickerVisible.value = !themePickerVisible.value;
  if (themePickerVisible.value) {
    paddingPickerVisible.value = false;
    bgImagePickerVisible.value = false;
  }
};

const togglePaddingPicker = () => {
  paddingPickerVisible.value = !paddingPickerVisible.value;
  if (paddingPickerVisible.value) {
    themePickerVisible.value = false;
    bgImagePickerVisible.value = false;
  }
};

/**
 * 从 css 中解析 body 的 padding 声明回填到面板。
 *
 * 采用和 CSS 缩写一致的展开规则（1/2/3/4 值）。
 */
const syncPaddingFromEditorCss = () => {
  const currentEditor = editor.value;
  if (!currentEditor) return;
  const css = currentEditor.getCss();

  const bodyMatch = css.match(/body\s*{[^}]*padding:\s*([^;]+);/i);
  if (!bodyMatch) {
    canvasPadding.value = { top: 0, right: 0, bottom: 0, left: 0 };
    return;
  }
  const parts = bodyMatch[1]
    .trim()
    .split(/\s+/)
    .map((p: string) => parseInt(p) || 0);
  if (parts.length === 1) {
    canvasPadding.value = {
      top: parts[0],
      right: parts[0],
      bottom: parts[0],
      left: parts[0]
    };
  } else if (parts.length === 2) {
    canvasPadding.value = {
      top: parts[0],
      right: parts[1],
      bottom: parts[0],
      left: parts[1]
    };
  } else if (parts.length === 3) {
    canvasPadding.value = {
      top: parts[0],
      right: parts[1],
      bottom: parts[2],
      left: parts[1]
    };
  } else if (parts.length >= 4) {
    canvasPadding.value = {
      top: parts[0],
      right: parts[1],
      bottom: parts[2],
      left: parts[3]
    };
  }
};

/**
 * 从 css 中解析 body 的 background-image URL 回填到状态。
 *
 * 匹配 `background-image: url("...")` / `url('...')` / `url(...)`，
 * 声明为 `none` 或缺失时回退成空串。
 */
const syncBackgroundImageFromEditorCss = () => {
  const currentEditor = editor.value;
  if (!currentEditor) return;
  const parsed = parseCanvasBodyBackgroundFromCss(currentEditor.getCss());
  canvasBackgroundImage.value = parsed.imageUrl;
  canvasBackgroundBlur.value = parsed.blur;
  if (parsed.imageUrl) {
    applyCanvasBodyStyle();
  }
};

const handlePresetThemeSelect = (themeId: string) => {
  applyPresetThemeToCanvas(themeId);
  themePickerVisible.value = false;
};

const handleThemeTokenInput = (key: ThemeColorKey, e: Event) => {
  const target = e.target as HTMLInputElement;
  const normalized = normalizeThemeColorHex(target.value);
  if (!normalized) return;

  if (key === 'primary') {
    const matchedThemeId = findThemeIdByPrimary(normalized);
    if (matchedThemeId) {
      applyPresetThemeToCanvas(matchedThemeId);
      return;
    }
    const generated = generateThemeFromPrimary(normalized);
    applyCustomThemeFromTokens({
      primary: generated.primary,
      primarySoft: generated.primarySoft,
      textStrong: generated.textStrong,
      textMuted: generated.textMuted,
      border: generated.border,
      surface: generated.surface,
      canvasBg: generated.canvasBg
    });
    return;
  }

  const base = customTheme.value ?? getThemeById(activeThemeId.value);
  const nextTokens: ThemeTokens = {
    primary: base.primary,
    primarySoft: base.primarySoft,
    textStrong: base.textStrong,
    textMuted: base.textMuted,
    border: base.border,
    surface: base.surface,
    canvasBg: base.canvasBg,
    [key]: normalized
  };
  applyCustomThemeFromTokens(nextTokens);
};

/**
 * 添加底部导航组件（启用多页面模式）。
 *
 * 逻辑较特殊：启用多页面时要重建 wrapper 根，将原有组件转移到"首页"容器内，
 * 然后按 data-pages 补齐其余空白页面。
 */
const handleAddBottomNav = async (preset: EditorPreset) => {
  const currentEditor = editor.value;
  if (!currentEditor) return;

  const wrapper = currentEditor.getWrapper();
  if (!wrapper) return;

  if (hasBottomNav(wrapper)) {
    Toast.warning(t('custom_page_editor.toast_bottom_nav_exists'));
    return;
  }

  syncRteContent(currentEditor);

  // 解析底部导航的页面配置
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = preset.html ?? '';
  const navEl = tempDiv.querySelector('[data-gjs-type="bottom-nav"]');
  const pagesAttr = navEl?.getAttribute('data-pages') || '';
  const pageIds = pagesAttr.split(',').filter(Boolean);

  if (pageIds.length === 0) {
    Toast.error(t('custom_page_editor.toast_bottom_nav_config_error'));
    return;
  }

  // 过滤出当前应该被搬到"首页"的内容（跳过已有的 page-container / bottom-nav）
  const existingComponents = wrapper.components().filter((c: any) => {
    const type = c.get('data-gjs-type') || c.get('tagName');
    return type !== 'page-container' && type !== 'bottom-nav' && type !== 'nav';
  });

  const homePageId = pageIds[0];
  const homeComponents = existingComponents.map((c: any) => c.clone?.() || c);

  wrapper.components().reset([]);

  // 首页：把启用多页面前的原有内容搬进来
  const homePageHtml = `<section data-gjs-type="page-container" data-page-id="${homePageId}" style="display: block;"></section>`;
  const homeContainer = wrapper.components().add(homePageHtml);
  if (homeContainer) {
    const container = Array.isArray(homeContainer)
      ? homeContainer[0]
      : homeContainer;
    homeComponents.forEach((comp: any) => {
      container.components().add(comp);
    });
  }

  // 其余页面：按 data-pages 顺序补齐空白 page-container（display: none），
  // 否则切换到这些 Tab 时画布上没有对应容器，预设会回退到第一个页面（首页）。
  for (let i = 1; i < pageIds.length; i++) {
    const otherPageId = pageIds[i];
    const otherPageHtml = `<section data-gjs-type="page-container" data-page-id="${otherPageId}" style="display: none;"></section>`;
    wrapper.components().add(otherPageHtml);
  }

  // 底部导航本身
  const addedNav = wrapper.components().add(preset.html);
  const navComponent = Array.isArray(addedNav) ? addedNav[0] : addedNav;

  if (navComponent) {
    nextTick(() => {
      unbindBottomNavClickEvents(currentEditor);
      bindBottomNavClickEvents(currentEditor);
      bindRouteHoverEntry();
    });

    currentEditor.select(navComponent);
    Toast.success(
      t('custom_page_editor.toast_bottom_nav_added', {
        count: pageIds.length
      })
    );
  }
};

/** AI 助手写入画布后，重注 iframe 样式并重建底部导航与路由条目的交互绑定 */
const handleAfterAiChatHtmlApplied = () => {
  const currentEditor = editor.value;
  if (!currentEditor) return;
  injectCanvasStyles(currentEditor);
  nextTick(() => {
    unbindBottomNavClickEvents(currentEditor);
    bindBottomNavClickEvents(currentEditor);
    bindRouteHoverEntry();
  });
};

/** 记录用户在画布上选中的最后一个「非外层容器」组件，供追加预设时使用 */
function trackLastMeaningfulCanvasSelection(ed: any, c: any) {
  const wrapper = ed.getWrapper?.();
  if (!c || !wrapper) return;
  if (c === wrapper) return;

  let targetContainer = wrapper;
  if (hasBottomNav(wrapper)) {
    const active = getActivePageContainer(wrapper);
    if (active) targetContainer = active;
  }
  if (c === targetContainer && targetContainer !== wrapper) return;

  lastMeaningfulCanvasComponent.value = c;
}

function resolveTextComponentFromRteDom(
  ed: any,
  rteInnerEl: HTMLElement,
  targetContainer: any
): any | null {
  const getComponentModel = ed.Utils?.getComponentModel;
  if (!getComponentModel) return null;

  let el: HTMLElement | null = rteInnerEl;
  const body = rteInnerEl.ownerDocument?.body;
  while (el && el !== body) {
    const model = getComponentModel(el);
    if (
      model?.is?.('text') &&
      isComponentUnderAncestor(targetContainer, model)
    ) {
      return model;
    }
    el = el.parentElement;
  }
  return null;
}

/** 追加预设时用：侧栏点击时 getSelected 常为 wrapper / page-container */
function resolvePresetInsertionAnchor(
  ed: any,
  wrapper: any,
  targetContainer: any,
  rawSelected: any
): any {
  const generic =
    !rawSelected || rawSelected === wrapper || rawSelected === targetContainer;

  if (!generic) return rawSelected;

  if (rteState.active && rteState.el) {
    const fromRte = resolveTextComponentFromRteDom(
      ed,
      rteState.el,
      targetContainer
    );
    if (fromRte) return fromRte;
  }

  const fb = lastMeaningfulCanvasComponent.value;
  if (
    fb &&
    typeof fb.parent === 'function' &&
    isComponentUnderAncestor(targetContainer, fb)
  ) {
    return fb;
  }

  return rawSelected;
}

/** 在选择附近插入预设：空文本插在文本前；否则插在最近预设区块后 */
function addPresetAdjacentToCanvasSelection(args: {
  presetHtml: string;
  wrapper: any;
  targetContainer: any;
  selected: any;
}) {
  const { presetHtml, wrapper, targetContainer, selected } = args;
  if (!selected || selected === wrapper || selected === targetContainer) {
    return null;
  }
  if (selected.is?.('text') && isTextComponentEmpty(selected)) {
    const parent = selected.parent();
    if (parent) {
      const idx = parent.components().indexOf(selected);
      if (idx >= 0) {
        return parent.components().add(presetHtml, { at: idx });
      }
    }
  }
  const sectionBlock = findNearestPresetSectionBlock(selected, wrapper);
  if (sectionBlock) {
    const parent = sectionBlock.parent();
    if (parent) {
      const idx = parent.components().indexOf(sectionBlock);
      if (idx >= 0) {
        return parent.components().add(presetHtml, { at: idx + 1 });
      }
    }
  }
  return null;
}

const appendPresetToEditor = (preset: EditorPreset) => {
  const currentEditor = editor.value;
  if (!currentEditor || !preset.html) return;

  // 底部导航是特殊预设，走独立分支
  const isBottomNav = preset.html.includes('data-gjs-type="bottom-nav"');
  if (isBottomNav) {
    handleAddBottomNav(preset);
    return;
  }

  syncRteContent(currentEditor);
  const wrapper = currentEditor.getWrapper();
  if (!wrapper) return;

  // Floating Video：同页仅一个
  if (preset.html.includes('data-cp-video-widget="float"')) {
    const existing =
      wrapper.find?.('[data-cp-video-widget="float"]') ||
      wrapper.find?.('.cp-vw--float') ||
      [];
    if (existing.length > 0) {
      Toast.warning('已存在悬浮视频，请先删除现有组件');
      return;
    }
  }

  // 多页面模式：向当前激活的页面容器追加；否则向 wrapper 追加
  const isMultiPage = hasBottomNav(wrapper);
  let targetContainer = wrapper;

  if (isMultiPage) {
    const activeContainer = getActivePageContainer(wrapper);
    if (activeContainer) targetContainer = activeContainer;
  }

  const selected = resolvePresetInsertionAnchor(
    currentEditor,
    wrapper,
    targetContainer,
    currentEditor.getSelected()
  );
  let addedComponent = null as ReturnType<
    ReturnType<typeof targetContainer.components>['add']
  > | null;

  addedComponent = addPresetAdjacentToCanvasSelection({
    presetHtml: preset.html,
    wrapper,
    targetContainer,
    selected
  });

  if (addedComponent == null) {
    addedComponent = targetContainer.components().add(preset.html);
  }

  const inserted = Array.isArray(addedComponent)
    ? addedComponent[0]
    : addedComponent;

  if (!inserted) return;

  applyPresetLockAfterInsert(currentEditor, inserted);
  currentEditor.select(inserted);
  nextTick(async () => {
    // 新增预设后，立即为其中的 route 节点补齐"设置跳转"入口
    bindRouteHoverEntry();

    // 新增专栏预设：立即打开专栏选择弹窗
    const col = findPolyvColumnInTree(inserted);
    if (col) {
      if (!(await ensureLoggedInForGuest())) return;
      columnTargetComponent.value = col;
      columnDialogVisible.value = true;
    }

    // 新增分类预设：自动打开分类选择弹窗
    const isCategoryPreset =
      typeof preset.id === 'string' &&
      (preset.id.startsWith('category-') ||
        preset.id.startsWith('content-category'));
    if (isCategoryPreset) {
      if (!(await ensureLoggedInForGuest())) return;
      categoryTargetComponent.value = inserted;
      const pa = inserted.getAttributes?.() || {};
      const levelKey =
        pa['data-category-type'] || pa['data-content-type'] || '';
      categoryMaxLevel.value = getCategoryLevelLimit(levelKey);
      categoryMinLevel.value = getCategoryMinLevel(levelKey);
      categorySelectionMode.value = getCategorySelectionMode(levelKey);
      categoryDialogVisible.value = true;
    }

    const isViewerFormPreset =
      typeof preset.id === 'string' && preset.id.startsWith('viewer-form-');
    if (isViewerFormPreset) {
      const vf = findPolyvViewerFormInTree(inserted);
      if (vf) {
        if (!(await ensureLoggedInForGuest())) return;
        viewerFormTargetComponent.value = vf;
        viewerFormInitialTemplateId.value = null;
        viewerFormDialogVisible.value = true;
      }
    }
  });
};

const handleOpenMaterialSelector = async (payload: {
  type: 'image';
  rteMode: true;
}) => {
  if (!(await ensureLoggedInForGuest())) return;
  if (payload.rteMode && payload.type === 'image') {
    rteImageMode.value = true;
  }
  selectorType.value = payload.type;
  // 通过外部按钮打开时，尝试记录当前选中的组件
  materialTargetComponent.value = editor.value?.getSelected() || null;
  selectorVisible.value = true;
};

const handleRteToolbarSync = () => {
  const ed = editor.value;
  if (ed) syncRteContent(ed);
};

/** 从顶部素材工具条打开素材选择器，选中后在画布中插入对应素材 */
const openMaterialSelector = async (type: MaterialType) => {
  if (!editor.value) return;
  if (!(await ensureLoggedInForGuest())) return;
  editor.value.runCommand('open-material-dialog', { type });
};

const handleMaterialSelect = createHandleMaterialSelect({
  getEditor: () => editor.value,
  getSelectorType: () => selectorType.value,
  getMaterialTargetComponent: () => materialTargetComponent.value,
  setMaterialTargetComponent: (v) => {
    materialTargetComponent.value = v;
  },
  getRteImageMode: () => rteImageMode.value,
  setRteImageMode: (v) => {
    rteImageMode.value = v;
  },
  getBodyBgImageMode: () => bodyBgImageMode.value,
  setBodyBgImageMode: (v) => {
    bodyBgImageMode.value = v;
  },
  setCanvasBackgroundImage,
  scheduleBindRouteHoverEntry
});

const buildFullHtml = (hasFooter = true): string =>
  buildFullHtmlRaw({
    editor: editor.value,
    pageName: pageName.value,
    padding: canvasPadding.value,
    hasFooter,
    footer: sharePageFooter.value
  });

const updateCachedCurrentHash = () => {
  try {
    cachedCurrentHash.value = md5(buildFullHtml());
  } catch {
    cachedCurrentHash.value = '';
  }
};

const onColumnDialogVisibleChange = (v: boolean) => {
  columnDialogVisible.value = v;
  if (!v) {
    columnTargetComponent.value = null;
  }
};

const onCategoryDialogVisibleChange = (v: boolean) => {
  categoryDialogVisible.value = v;
  if (!v) {
    categoryTargetComponent.value = null;
    categoryMaxLevel.value = null;
    categoryMinLevel.value = null;
    categorySelectionMode.value = 'node-level';
  }
};

const onViewerFormDialogVisibleChange = (v: boolean) => {
  viewerFormDialogVisible.value = v;
  if (!v) {
    viewerFormTargetComponent.value = null;
    viewerFormInitialTemplateId.value = null;
  }
};

const handleViewerFormDialogConfirm = (template: FormTemplate) => {
  const ed = editor.value;
  const target = viewerFormTargetComponent.value;
  viewerFormTargetComponent.value = null;
  if (!target || !template?.id) return;
  const schema = encodeURIComponent(
    JSON.stringify({ fields: template.fields || [] })
  );
  target.addAttributes?.({
    'data-form-template-id': String(template.id),
    'data-form-template-name': (
      template.name || t('custom_page_editor.vf_register_title')
    ).trim(),
    'data-form-schema': schema
  });
  refreshViewerFormEditorPreview(target);
  target.view?.render?.();
  if (ed) ed.select(target);
  scheduleBindRouteHoverEntry();
  updateCachedCurrentHash();
  Toast.success(t('custom_page_editor.toast_form_bound'));
};

const handleColumnDialogConfirm = (payload: {
  column: VideoColumnItem;
  videos: VideoColumnVideoItem[];
  total: number;
}) => {
  const ed = editor.value;
  if (!ed) return;
  const target = columnTargetComponent.value;
  columnTargetComponent.value = null;
  if (!target) return;
  const col =
    typeof target.is === 'function' && target.is('polyv-column')
      ? target
      : findPolyvColumnInTree(target);
  if (!col) {
    Toast.error(t('custom_page_editor.toast_column_component_missing'));
    return;
  }
  applyColumnSelectionToPolyvColumn(col, {
    rid: String(payload.column.rid),
    columnName: payload.column.columnName,
    videos: payload.videos,
    total: payload.total
  });
  ed.select(col);
  scheduleBindRouteHoverEntry();
  updateCachedCurrentHash();
};

const applyPageTemplateToEditor = async (
  template: PageTemplate,
  options?: { skipConfirm?: boolean }
): Promise<boolean> => {
  const ed = editor.value;
  if (!ed) return false;
  try {
    if (!options?.skipConfirm) {
      await plvConfirm({
        title: t('custom_page_editor.template_confirm_title'),
        message: t('custom_page_editor.template_confirm_message'),
        confirmText: t('custom_page_editor.template_confirm_ok'),
        cancelText: t('custom_page_editor.template_confirm_cancel')
      });
    }
    // 沉浸背景模版 → body padding 归零 + 自动写入模版声明的通栏背景图；
    // 其他模版恢复默认留白，并清除遗留的 body 背景图（避免切换模版时背景错位）。
    // 必须在 applyPresetThemeToCanvas 之前写入，避免一次 setComponents 期间
    // body 规则先用旧状态后又用新状态二次重写（会看到边距 / 背景闪一下）。
    canvasPadding.value = {
      ...(template.category === EDGE_TO_EDGE_TEMPLATE_CATEGORY
        ? EDGE_TO_EDGE_CANVAS_PADDING
        : DEFAULT_CANVAS_PADDING)
    };
    canvasBackgroundImage.value = template.bodyBackgroundUrl || '';
    canvasBackgroundBlur.value = template.bodyBackgroundUrl
      ? DEFAULT_CANVAS_BODY_BG_BLUR
      : 0;
    // 再切换主题色：画布 body CSS 先于 setComponents 写好（带新 padding / 背景），
    // 预设 HTML 注入时就能使用正确的 --cp-theme-* 变量 + padding + background，
    // 避免"先看到默认色再闪一下"。
    if (template.themeId) {
      applyPresetThemeToCanvas(template.themeId);
    } else {
      applyCanvasBodyStyle();
    }
    // 应用模版时优先使用当前语言的预渲染 HTML（来自 custom_page_templates
    // i18n pack），i18n key 缺失时回退到 zh_CN 静态产物 template.html。
    // 这样保证用户应用模版后画布上是当前语言的初始文案，可继续在编辑器里改。
    const i18nHtmlKey = `custom_page_templates.items.${template.id}.html`;
    const i18nHtml = t(i18nHtmlKey);
    const html =
      i18nHtml && i18nHtml !== i18nHtmlKey ? i18nHtml : template.html;
    ed.setComponents(html);
    nextTick(() => {
      wrapBareAudioInEditor(ed);
      injectCanvasStyles(ed);
      setupCanvasClickHandler(ed);
      refreshPresetSectionAfterCanvasReload(ed);
      unbindBottomNavClickEvents(ed);
      bindBottomNavClickEvents(ed);
      bindRouteHoverEntry();
    });
    Toast.success(t('custom_page_editor.template_apply_success'));
    updateCachedCurrentHash();
    return true;
  } catch {
    return false;
  }
};

const handleTemplateConfirm = async (template: PageTemplate) => {
  await applyPageTemplateToEditor(template);
};

/** 新建页 URL 带 templateid 时自动套用对应页面模版（访客与登录态共用）。 */
const maybeApplyGuestTemplateFromQuery = async () => {
  if (!editor.value || editPageLoaded.value) return;

  const templateId = parseTemplateIdFromRouteQuery(
    route.query as Record<string, unknown>
  );
  if (!templateId) return;

  const template = getPageTemplateById(templateId);
  if (!template) {
    Toast.warning(
      t('custom_page_editor.template_not_found', { id: templateId })
    );
    return;
  }

  const applied = await applyPageTemplateToEditor(template, {
    skipConfirm: true
  });
  if (applied && !pageName.value.trim()) {
    const nameKey = `custom_page_templates.items.${template.id}.name`;
    const localizedName = t(nameKey);
    pageName.value =
      localizedName && localizedName !== nameKey
        ? localizedName
        : template.name;
  }
};

const handleCategoryDialogConfirm = async (payload: {
  categoryId: number | null;
  category?: UserVideoCategoryTreeItem;
  categoryPath?: UserVideoCategoryTreeItem[];
}) => {
  const ed = editor.value;
  if (!ed) return;
  const target = categoryTargetComponent.value;
  categoryTargetComponent.value = null;
  categoryMaxLevel.value = null;
  categoryMinLevel.value = null;
  categorySelectionMode.value = 'node-level';
  if (!target) return;

  const categoryId = payload.categoryId;
  const categoryName = payload.category?.categoryName || '';
  const attrs = target.getAttributes?.() || {};
  const categoryType = attrs['data-category-type'] || '';
  const contentType = attrs['data-content-type'] || '';

  // video-list-tabs 的父分类 id 由子 Tab 在渲染函数内写入，这里不直接覆盖
  if (contentType !== 'video-list-tabs') {
    target.addAttributes?.({
      'data-category-id': categoryId !== null ? String(categoryId) : ''
    });
  }

  const rootEl = target.view?.el as HTMLElement | undefined;
  const categoryNameEl =
    contentType === 'video-list-tabs'
      ? null
      : rootEl?.querySelector?.(
          '.cp-category-title, .cp-content-title span:last-child'
        );
  if (categoryNameEl && categoryName) {
    categoryNameEl.textContent = categoryName;
  }

  let tabsFromParentOk = true;
  if (categoryId) {
    if (contentType === 'video-list') {
      await renderCategoryVideoListInEditor(target, categoryId, categoryName);
    } else if (contentType === 'video-list-tabs') {
      tabsFromParentOk = await renderCategoryVideoListTabsFromParentInEditor(
        target,
        categoryId,
        categoryName,
        ed
      );
    } else {
      await renderCategoryContentInEditor(
        target,
        categoryType || 'level1-tabs',
        categoryId,
        categoryName,
        {
          categoryPath: payload.categoryPath,
          category: payload.category
        }
      );
    }

    if (tabsFromParentOk) {
      scheduleBindRouteHoverEntry();
    }
  } else if (contentType === 'video-list-tabs') {
    target.addAttributes?.({ 'data-category-id': '' });
  }

  ed.select(target);
  updateCachedCurrentHash();
  if (contentType !== 'video-list-tabs' || tabsFromParentOk) {
    Toast.success(t('custom_page_editor.toast_category_set_ok'));
  }
};

// ==================================================
// GrapesJS 初始化
// ==================================================
const initEditor = () => {
  if (!editorContainer.value) return;
  editorInstanceDestroyed = false;

  const plugins = [
    polyvVideoPlugin,
    polyvAudioPlugin,
    polyvColumnPlugin,
    polyvCategoryPlugin,
    polyvPdfPlugin,
    polyvViewerFormPlugin,
    polyvCarouselPlugin,
    polyvVideoWidgetsPlugin,
    richTextEditorPlugin
  ];

  editor.value = grapesjs.init({
    container: editorContainer.value,
    height: '100%',
    width: '100%',
    fromElement: false,
    showToolbar: false,
    showDevices: false,
    panels: { defaults: [] },
    storageManager: { autoload: false, autosave: false },
    assetManager: {
      // 禁用默认 Asset Manager 弹窗，我们通过覆盖 open-assets 接管
      embedAsBase64: false
    },
    plugins,
    deviceManager: { devices },
    i18n: {
      locale: 'zh',
      detectLocale: false,
      localeFallback: 'en',
      messages: { zh }
    }
  });

  // 隐藏 GrapesJS 自带左侧面板（见文档 panels.defaults / Panels.removePanel）
  const panels = editor.value.Panels;
  const viewsPanel = panels.getPanel('views');
  if (viewsPanel) panels.removePanel(viewsPanel);
  const commandsPanel = panels.getPanel('commands');
  if (commandsPanel) panels.removePanel(commandsPanel);

  // 自定义富文本：工具条在画布外，编辑在 iframe 内
  editor.value.setCustomRte(createCustomRte(editor.value));
  setupPresetSectionInteraction(editor.value);

  // 个人头像：img 换素材后内联样式常被清空；用 Css 规则兜底让其绝对铺满容器
  editor.value.Css.setRule('.cp-profile-avatar', {
    position: 'relative',
    overflow: 'hidden'
  });
  editor.value.Css.setRule('.cp-profile-avatar img', {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    display: 'block',
    'object-fit': 'cover',
    'object-position': 'center',
    'max-width': 'none',
    margin: '0',
    'border-radius': '0'
  });

  registerGjsCustomTypes(editor.value);
  registerGjsCommands(editor.value);
  registerGjsBlocks(editor.value);
  lastMeaningfulCanvasComponent.value = null;
  bindGjsEvents(editor.value);
};

/** 注册自定义 component type：多页面容器 + 底部导航。 */
function registerGjsCustomTypes(ed: any) {
  const domComponents = ed.DomComponents;

  // 通用 toHTML：保留所有 attributes，不被 GrapesJS 默认规则过滤
  const preserveAttrsToHTML = function (this: any, opts?: any) {
    const attrs = this.getAttributes();
    const attrsStr = Object.keys(attrs)
      .map((key) => `${key}="${attrs[key]}"`)
      .join(' ');
    const comps = this.components();
    const content = comps.map((c: any) => c.toHTML(opts)).join('');
    const tag = this.get('tagName');
    return `<${tag} ${attrsStr}>${content}</${tag}>`;
  };

  domComponents.addType('page-container', {
    model: {
      defaults: {
        tagName: 'section',
        draggable: false,
        copyable: false,
        removable: false,
        highlightable: false,
        attributes: { 'data-gjs-type': 'page-container' }
      },
      toHTML: preserveAttrsToHTML
    }
  });

  domComponents.addType('bottom-nav', {
    model: {
      defaults: {
        tagName: 'nav',
        draggable: false,
        copyable: false,
        removable: true,
        highlightable: false,
        attributes: { 'data-gjs-type': 'bottom-nav' }
      },
      toHTML: preserveAttrsToHTML
    }
  });

  // HTML 注释不要进画布：comment 节点没有 classList，渲染时会 throw
  domComponents.addType('comment', {
    isComponent: () => false,
    view: {
      _createElement() {
        return document.createTextNode('');
      }
    }
  });
}

/** 注册 Commands：三个自定义弹窗 + 覆盖默认 open-assets。 */
function registerGjsCommands(ed: any) {
  const runWithGuestAuth = (fn: () => void) => {
    if (!props.guestMode) {
      fn();
      return;
    }
    void (async () => {
      if (!(await ensureLoggedInForGuest())) return;
      fn();
    })();
  };

  ed.Commands.add('open-material-dialog', {
    run(
      _ed: any,
      _sender: any,
      options: { type: MaterialType; component?: any } = { type: 'image' }
    ) {
      runWithGuestAuth(() => {
        materialTargetComponent.value =
          options.component || _ed.getSelected() || null;
        selectorType.value = options.type || 'image';
        selectorVisible.value = true;
      });
    }
  });

  ed.Commands.add('open-column-dialog', {
    run(_ed: any, _sender: any, options: { component?: any } = {}) {
      runWithGuestAuth(() => {
        columnTargetComponent.value =
          options.component || _ed.getSelected() || null;
        columnDialogVisible.value = true;
      });
    }
  });

  ed.Commands.add('open-category-dialog', {
    run(_ed: any, _sender: any, options: { component?: any } = {}) {
      runWithGuestAuth(() => {
        const component = options.component;
        if (!component) return;
        ed.select(component);
        categoryTargetComponent.value = component;
        const attrs = component.getAttributes?.() || {};
        const categoryType = attrs['data-category-type'] || '';
        const contentType = attrs['data-content-type'] || '';
        const levelKey = categoryType || contentType;
        categoryMaxLevel.value = getCategoryLevelLimit(levelKey);
        categoryMinLevel.value = getCategoryMinLevel(levelKey);
        categorySelectionMode.value = getCategorySelectionMode(levelKey);
        categoryDialogVisible.value = true;
      });
    }
  });

  ed.Commands.add('open-viewer-form-dialog', {
    run(_ed: any, _sender: any, options: { component?: any } = {}) {
      runWithGuestAuth(() => {
        let c = options.component || _ed.getSelected?.();
        while (c) {
          if (isPolyvViewerFormComponent(c)) break;
          c = typeof c.parent === 'function' ? c.parent() : null;
        }
        if (!c) return;
        _ed.select(c);
        viewerFormTargetComponent.value = c;
        const attrs = c.getAttributes?.() || {};
        const rawId = parseInt(
          String(attrs['data-form-template-id'] || ''),
          10
        );
        viewerFormInitialTemplateId.value =
          Number.isFinite(rawId) && rawId > 0 ? rawId : null;
        viewerFormDialogVisible.value = true;
      });
    }
  });

  // 覆盖默认 open-assets：双击图片 / Asset Manager 按钮 → 打开图片素材选择
  ed.Commands.add('open-assets', {
    run(_ed: any, _sender: any, opts: any) {
      runWithGuestAuth(() => {
        materialTargetComponent.value =
          opts?.target || _ed.getSelected() || null;
        selectorType.value = 'image';
        selectorVisible.value = true;
      });
    }
  });
}

/** 注册左侧 Blocks：四种素材（虽然面板被隐藏，但 block:drag:stop 仍可用于拖入画布）。 */
function registerGjsBlocks(ed: any) {
  const bm = ed.BlockManager;

  bm.add('video-material', {
    label: '视频',
    category: '素材库',
    media: blockIcons.video,
    content: { type: 'polyv-video' },
    activate: true,
    select: true
  });
  bm.add('image-material', {
    label: '图片',
    category: '素材库',
    media: blockIcons.image,
    content: { type: 'image', style: { width: '100%', height: 'auto' } },
    activate: true,
    select: true
  });
  bm.add('audio-material', {
    label: '音频',
    category: '素材库',
    media: blockIcons.audio,
    content: { type: 'polyv-audio' },
    activate: true,
    select: true
  });
  bm.add('pdf-material', {
    label: 'PDF',
    category: '素材库',
    media: blockIcons.pdf,
    content: { type: 'polyv-pdf' },
    activate: true,
    select: true
  });
}

/** 判断组件是否是某种 polyv 业务组件（用于双击进入对应弹窗）。 */
function isPolyvVideoComponent(cmp: any): boolean {
  if (!cmp) return false;
  if (typeof cmp.is === 'function' && cmp.is('polyv-video')) return true;
  const el = cmp.getEl?.() as HTMLElement | null;
  if (el) {
    if (el.getAttribute('data-gjs-type') === 'polyv-video') return true;
    if (el.classList.contains('polyv-video-wrapper')) return true;
  }
  return false;
}

function isPolyvAudioComponent(cmp: any): boolean {
  if (!cmp) return false;
  if (typeof cmp.is === 'function' && cmp.is('polyv-audio')) return true;
  const el = cmp.getEl?.() as HTMLElement | null;
  if (el) {
    if (el.getAttribute('data-gjs-type') === 'polyv-audio') return true;
    if (el.classList.contains('polyv-audio-wrapper')) return true;
  }
  if (cmp.get?.('tagName') === 'audio') return true;
  return false;
}

function isPolyvPdfComponent(cmp: any): boolean {
  if (!cmp) return false;
  if (typeof cmp.is === 'function' && cmp.is('polyv-pdf')) return true;
  const el = cmp.getEl?.() as HTMLElement | null;
  if (el) {
    if (el.getAttribute('data-gjs-type') === 'polyv-pdf') return true;
    if (el.classList.contains('polyv-pdf-wrapper')) return true;
  }
  return false;
}

function isPolyvColumnComponent(cmp: any): boolean {
  if (!cmp) return false;
  if (typeof cmp.is === 'function' && cmp.is('polyv-column')) return true;
  const el = cmp.getEl?.() as HTMLElement | null;
  return el?.getAttribute('data-gjs-type') === 'polyv-column';
}

function isPolyvViewerFormComponent(cmp: any): boolean {
  if (!cmp) return false;
  if (typeof cmp.is === 'function' && cmp.is('polyv-viewer-form')) return true;
  const el = cmp.getEl?.() as HTMLElement | null;
  return el?.getAttribute('data-gjs-type') === 'polyv-viewer-form';
}

/** 监听 GrapesJS 事件：素材拖拽、双击、组件增改、画布重建等。 */
function bindGjsEvents(ed: any) {
  // 素材 Block 拖入：按类型触发对应素材选择弹窗
  ed.on('block:drag:stop', () => {
    const selected = ed.getSelected();
    if (!selected) return;

    if (selected.is?.('polyv-video')) {
      ed.runCommand('open-material-dialog', {
        type: 'video',
        component: selected
      });
    } else if (selected.is?.('image')) {
      ed.runCommand('open-material-dialog', {
        type: 'image',
        component: selected
      });
    } else if (isPolyvAudioComponent(selected)) {
      ed.runCommand('open-material-dialog', {
        type: 'audio',
        component: selected.is?.('polyv-audio')
          ? selected
          : selected.parent?.() || selected
      });
    } else if (selected.is?.('polyv-pdf')) {
      ed.runCommand('open-material-dialog', {
        type: 'pdf',
        component: selected
      });
    }
  });

  // 双击组件：向上找最近的业务组件 → 打开对应弹窗
  ed.on('component:dblclick', (component: any) => {
    let vf = component as any;
    while (vf) {
      if (isPolyvViewerFormComponent(vf)) {
        ed.runCommand('open-viewer-form-dialog', { component: vf });
        return;
      }
      vf = typeof vf.parent === 'function' ? vf.parent() : null;
    }

    // 优先匹配专栏（专栏内的视频双击交给专栏，避免被视频组件抢占）
    let target = component;
    let columnAncestor: any | null = null;
    while (target) {
      if (isPolyvColumnComponent(target)) {
        columnAncestor = target;
        break;
      }
      target = typeof target.parent === 'function' ? target.parent() : null;
    }
    if (columnAncestor) {
      ed.runCommand('open-column-dialog', { component: columnAncestor });
      return;
    }

    target = component;
    while (target) {
      if (isPolyvVideoComponent(target)) {
        ed.runCommand('open-material-dialog', {
          type: 'video',
          component: target
        });
        return;
      }
      if (isPolyvAudioComponent(target)) {
        ed.runCommand('open-material-dialog', {
          type: 'audio',
          component: target.is?.('polyv-audio')
            ? target
            : target.parent?.() || target
        });
        return;
      }
      if (isPolyvPdfComponent(target)) {
        ed.runCommand('open-material-dialog', {
          type: 'pdf',
          component: target
        });
        return;
      }
      if (isPolyvColumnComponent(target)) {
        ed.runCommand('open-column-dialog', { component: target });
        return;
      }
      target = typeof target.parent === 'function' ? target.parent() : null;
    }
    // 图片走默认 open-assets，已覆盖为图片素材库
  });

  // 变更 → 防抖更新 hash，避免与 GrapesJS 内部事件形成无限循环
  let updateHashTimer: ReturnType<typeof setTimeout> | null = null;
  ed.on('change', () => {
    if (updateHashTimer) clearTimeout(updateHashTimer);
    updateHashTimer = setTimeout(() => {
      updateHashTimer = null;
      updateCachedCurrentHash();
    }, 100);
  });

  ed.on('load', () => {
    const openBlocksBtn = ed.Panels.getButton('views', 'open-blocks');
    if (openBlocksBtn) {
      openBlocksBtn.set('active', true);
    } else {
      try {
        ed.runCommand('open-blocks');
      } catch (e) {
        console.warn('无法自动打开 Blocks 面板', e);
      }
    }
    // 默认关闭组件虚线边框（View components）
    const swVisibilityBtn = ed.Panels.getButton('options', 'sw-visibility');
    if (swVisibilityBtn?.get('active')) {
      swVisibilityBtn.set('active', false);
      ed.stopCommand('core:component-outline');
    }

    applyPresetThemeToCanvas(activeThemeId.value);
    void syncRouteLinkPanelFromSelection();
    refreshCanvasEmptyState();
  });

  ed.on('component:selected', (c: any) => {
    if (editorInstanceDestroyed) return;
    trackLastMeaningfulCanvasSelection(ed, c);
    void syncRouteLinkPanelFromSelection();
  });
  ed.on('component:deselected', () => {
    if (editorInstanceDestroyed) return;
    void syncRouteLinkPanelFromSelection();
  });
  ed.on('component:add', () => {
    if (editorInstanceDestroyed) return;
    bindRouteHoverEntry();
    nextTick(refreshCanvasEmptyState);
  });
  ed.on('component:remove', () => {
    if (editorInstanceDestroyed) return;
    nextTick(refreshCanvasEmptyState);
  });
  // 文本编辑结束会重绘/替换局部 DOM，导致注入的 hover 按钮监听丢失；结束后立即补绑。
  ed.on('rte:disable', () => {
    if (editorInstanceDestroyed) return;
    nextTick(() => bindRouteHoverEntry());
  });

  // 撤销删除后需重新绑定悬浮入口
  ed.on('undo', () => {
    if (editorInstanceDestroyed) return;
    bindRouteHoverEntry();
    nextTick(refreshCanvasEmptyState);
  });
  ed.on('redo', () => {
    if (editorInstanceDestroyed) return;
    bindRouteHoverEntry();
    nextTick(refreshCanvasEmptyState);
  });

  // 预设组件拖拽换位：GrapesJS 可能重建 DOM；polyv-video 的 render 会清空 wrapper，延迟再绑。
  // 底部导航 Tab 换位后若不 unbind+bind，click 仍挂在已卸载的旧节点上，导致点击无法切页。
  const scheduleRebindBottomNavAfterDrag = () => {
    if (editorInstanceDestroyed) return;
    const wrapper = ed.getWrapper?.();
    if (!wrapper || !hasBottomNav(wrapper)) return;
    nextTick(() => {
      if (editorInstanceDestroyed) return;
      unbindBottomNavClickEvents(ed);
      bindBottomNavClickEvents(ed);
    });
  };
  ed.on('component:drag:end', () => {
    if (editorInstanceDestroyed) return;
    scheduleBindRouteHoverEntry();
    scheduleRebindBottomNavAfterDrag();
  });
  ed.on('sorter:drag:end', () => {
    if (editorInstanceDestroyed) return;
    scheduleBindRouteHoverEntry();
    scheduleRebindBottomNavAfterDrag();
  });

  const refreshCanvasSize = () => {
    // 画布尺寸或内容变化后，外层可滚容器可能随之改变
    invalidateEditorScrollerCache();
    try {
      ed.refresh?.();
      ed.Canvas?.getBody?.();
    } catch {
      // 画布刷新失败不影响编辑内容，仅可能保留旧尺寸。
    }
    bindCanvasWheelForwarding(ed);
  };
  nextTick(refreshCanvasSize);
  setTimeout(refreshCanvasSize, 120);
  setTimeout(refreshCanvasSize, 500);

  // 空白画布上直接点击即可开始创建（原本只有引导层按钮能触发）
  ed.on('canvas:click', () => {
    if (editorInstanceDestroyed || !canvasEmpty.value) return;
    void startBlankEditing();
  });

  ed.on('canvas:frame:load', () => {
    if (editorInstanceDestroyed) return;
    bindCanvasWheelForwarding(ed);
    wrapBareAudioInEditor(ed);
    refreshCanvasSize();
    nextTick(() => bindRouteHoverEntry());

    // 暴露 iframe body 给分类详情覆盖层使用
    const iframe = ed.Canvas.getFrameEl();
    if (iframe?.contentDocument?.body) {
      setGjsIframeBody(iframe.contentDocument.body);
    }
  });
}

function buildQrOptions(data: string) {
  return {
    ...defaultQRStyles[0].getOptions(),
    width: 160,
    height: 160,
    margin: 0,
    data
  };
}

/** 草稿预览二维码（仅绑定 previewUrl，避免与正式地址混淆） */
const updateDraftQrCode = () => {
  const url = draftPreviewUrl.value?.trim();
  if (!qrCodeRef.value || !url) return;
  const opts = buildQrOptions(url);
  if (!qrCode) {
    qrCode = new QRCodeStyling(opts);
    qrCode.append(qrCodeRef.value);
  } else {
    qrCode.update(opts);
  }
};

/** 已发布页面二维码（扫码统计：entry=qrcode） */
const updatePublishedQrCode = () => {
  const url = publishedShareUrl.value?.trim();
  if (!publishedQrRef.value || !url || pageStatus.value !== 'published') {
    return;
  }
  const opts = buildQrOptions(appendQrcodeEntryParam(url));
  if (!publishedQrCode) {
    publishedQrCode = new QRCodeStyling(opts);
    publishedQrCode.append(publishedQrRef.value);
  } else {
    publishedQrCode.update(opts);
  }
};

const updateShareQRCodes = () => {
  updateDraftQrCode();
  updatePublishedQrCode();
};

function copyDraftPreviewUrl() {
  const url = draftPreviewUrl.value?.trim();
  if (!url) return;
  copyTextToClipboard(url).then((ok) => {
    if (ok) {
      Toast.success(t('custom_page_editor.toast_draft_link_copied'));
    } else {
      Toast.error(t('custom_page_editor.toast_copy_failed'));
    }
  });
}

function copyPublishedPageUrl() {
  const url = publishedShareUrl.value?.trim();
  if (!url) return;
  copyTextToClipboard(url).then((ok) => {
    if (ok) {
      Toast.success(t('custom_page_editor.toast_published_link_copied'));
    } else {
      Toast.error(t('custom_page_editor.toast_copy_failed'));
    }
  });
}

// 加载页面数据（从接口的 htmlUrl/cssUrl 恢复编辑器内容）
const loadPageData = async () => {
  if (props.guestMode && !localStorage.getItem(TOKEN_KEY)) return;
  let loadId: string | null = null;
  if (isEditMode.value && route.params.id) {
    loadId = route.params.id as string;
  } else if (props.guestMode && pageId.value) {
    loadId = pageId.value;
  }
  if (!loadId) return;

  try {
    const pageData = await getCustomPageDetailApi(loadId);
    pageId.value = pageData.id;
    if (props.guestMode) {
      persistGuestLocalDraftPageId(pageData.id);
    }
    pageName.value = pageData.pageName;
    pageStatus.value = pageData.status ?? 'draft';
    editPageLoaded.value = true;

    if (!editor.value) return;

    // 新格式：htmlUrl 指向 JSON（GrapesJS project data），保留完整组件结构
    // 旧格式：htmlUrl 指向 HTML + cssUrl 指向 CSS（向后兼容）
    if (pageData.htmlUrl) {
      const dataStr = await fetchText(pageData.htmlUrl);
      let projectData: unknown = null;
      try {
        projectData = JSON.parse(dataStr);
      } catch {
        projectData = null;
      }
      if (isGjsProjectData(projectData)) {
        editor.value.loadProjectData(sanitizeGjsProjectData(projectData));
        // loadProjectData 会重建 iframe 内容，丢失 canvas 样式 / 点击处理器，需要重注入
        wrapBareAudioInEditor(editor.value);
        injectCanvasStyles(editor.value);
        setupCanvasClickHandler(editor.value);
        nextTick(() => {
          refreshPresetSectionAfterCanvasReload(editor.value);
          // 如果有底部导航，清理旧事件并重新绑定
          unbindBottomNavClickEvents(editor.value);
          bindBottomNavClickEvents(editor.value);
        });
        syncThemeFromEditorCss();
        syncPaddingFromEditorCss();
        syncBackgroundImageFromEditorCss();
      } else {
        // 向后兼容：旧格式是纯 HTML + CSS
        editor.value.setComponents(dataStr);
        wrapBareAudioInEditor(editor.value);
        if (pageData.cssUrl) {
          const css = await fetchText(pageData.cssUrl);
          editor.value.setStyle(css);
        }
        nextTick(() => refreshPresetSectionAfterCanvasReload(editor.value));
        syncThemeFromEditorCss();
        syncPaddingFromEditorCss();
        syncBackgroundImageFromEditorCss();
      }
    } else if (pageData.cssUrl) {
      const css = await fetchText(pageData.cssUrl);
      editor.value.setStyle(css);
      syncThemeFromEditorCss();
      syncBackgroundImageFromEditorCss();
    } else {
      applyPresetThemeToCanvas(activeThemeId.value);
    }

    if (pageData.fullHtmlUrl) {
      fullHtmlUrl.value = pageData.fullHtmlUrl;
    }
    fullHtmlHash.value = pageData.fullHtmlHash ?? '';
    if (pageData.previewUrl) {
      draftPreviewUrl.value = pageData.previewUrl;
    }
    nextTick(updateCachedCurrentHash);
  } catch (error) {
    Toast.error(t('custom_page_editor.toast_load_page_failed'));
    console.error(error);
    editPageLoaded.value = false;
    if (props.guestMode) {
      clearGuestLocalDraftPageId();
      pageId.value = null;
    }
  }
};

/**
 * 发布按钮是否禁用：草稿始终可点；已发布且 hash 与 fullHtmlHash 一致时禁用；
 * 内容或名称编辑后会自动重新可点击（hash 由 buildFullHtml 生成，已含名称）。
 */
const isPublishDisabled = computed(() => {
  if (pageStatus.value === 'draft') return false;
  if (awaitingRemoteDraft.value) return true;
  if (!fullHtmlHash.value?.trim() || !cachedCurrentHash.value) return false;
  return fullHtmlHash.value === cachedCurrentHash.value;
});

/**
 * 保存按钮是否禁用：编辑模式接口未加载完成时禁用；无预览地址时可点击；
 * 有预览且 hash 与 previewUrl 一致时禁用。
 */
const isSaveDisabled = computed(() => {
  if (awaitingRemoteDraft.value) return true;
  const previewUrl = draftPreviewUrl.value?.trim();
  if (!previewUrl) return false;
  if (isGuestLocalPreviewUrl(previewUrl)) {
    return (
      !!guestLocalPreviewHash.value &&
      guestLocalPreviewHash.value === cachedCurrentHash.value
    );
  }
  const previewHash = extractHashFromPreviewUrl(previewUrl);
  if (!previewHash || !cachedCurrentHash.value) return false;
  return previewHash === cachedCurrentHash.value;
});

// pageName 参与 buildFullHtml 的 title，变化时更新 hash
let pageNameHashTimer: ReturnType<typeof setTimeout> | null = null;
watch(pageName, () => {
  if (pageNameHashTimer) clearTimeout(pageNameHashTimer);
  pageNameHashTimer = setTimeout(() => {
    pageNameHashTimer = null;
    updateCachedCurrentHash();
  }, 100);
});

watch(routeLinkDialogVisible, (visible) => {
  if (!visible) {
    routeLinkPanelPinned = false;
  }
});

// 保存页面（将当前 HTML/CSS 上传 OSS 并更新接口），成功返回 true，失败或跳过返回 false
const handleSave = async (): Promise<boolean> => {
  if (props.guestMode && !localStorage.getItem(TOKEN_KEY)) {
    return saveGuestLocalDraft();
  }
  if (props.guestMode && !(await ensureLoggedInForGuest())) return false;
  if (saveLoading.value) return false;
  saveLoading.value = true;
  try {
    // 将富文本最新内容同步到组件模型再序列化
    syncRteContent(editor.value);

    // 使用 GrapesJS project data（JSON）保存草稿，保留完整组件结构
    const projectData = sanitizeGjsProjectData(editor.value.getProjectData());
    const projectJson = JSON.stringify(projectData);
    const name = pageName.value.trim() || '未命名页面';

    // 尚无页面 id → 新建；已有 id → 直接进入上传与 updateCustomPageApi（含游客草稿恢复）
    if (!pageId.value) {
      const result = await createCustomPageApi({ pageName: name });
      pageId.value = result.id;
      if (props.guestMode) {
        persistGuestLocalDraftPageId(result.id);
      }
      // 创建页首次保存不要跳到 /edit，否则侧栏会高亮「二维码管理」
    }

    // 生成并上传草稿预览 HTML，供二维码扫码预览
    const previewUrl = await uploadDraftPreviewToOss(
      pageId.value!,
      buildFullHtml()
    );

    const { htmlUrl } = await uploadDraftToOss(pageId.value!, projectJson, '');
    const updateResult = await updateCustomPageApi(pageId.value!, {
      pageName: name,
      htmlUrl,
      cssUrl: undefined,
      previewUrl
    });

    draftPreviewUrl.value = updateResult.previewUrl || previewUrl;
    updateCachedCurrentHash();

    // 访客首次保存会在此刻才写入 pageId，此前 loadPageData 因无 loadId 直接返回，
    // editPageLoaded 一直为 false；若不置位，awaitingRemoteDraft 会一直为 true 导致保存按钮永久禁用。
    editPageLoaded.value = true;

    Toast.success(t('custom_page_editor.toast_save_ok'));
    // 重置"未保存变更"计数：离开页时仅在有新编辑时再弹窗
    editor.value?.clearDirtyCount?.();
    return true;
  } catch (error) {
    console.error(error);
    return false;
  } finally {
    saveLoading.value = false;
  }
};

// 预览弹窗 - 有修改时先保存再展示二维码，无修改时直接展示
const showPreviewPopup = async () => {
  previewPopupVisible.value = true;
  if (props.guestMode && !localStorage.getItem(TOKEN_KEY)) {
    previewLoading.value = true;
    try {
      saveGuestLocalDraft();
    } finally {
      previewLoading.value = false;
      nextTick(() => updateShareQRCodes());
    }
    return;
  }
  if (props.guestMode && !(await ensureLoggedInForGuest())) {
    previewPopupVisible.value = false;
    return;
  }
  if (previewLoading.value) return;
  // 开发环境强制重新生成预览，避免运行时脚本更新后仍命中旧 previewUrl 缓存
  const shouldForceSavePreview = import.meta.env.DEV;
  if (shouldForceSavePreview || !isSaveDisabled.value) {
    previewLoading.value = true;
    try {
      await handleSave();
    } finally {
      previewLoading.value = false;
      nextTick(() => updateShareQRCodes());
    }
  } else {
    nextTick(() => updateShareQRCodes());
  }
};

const togglePreviewPopup = () => {
  if (previewPopupVisible.value) {
    previewPopupVisible.value = false;
    return;
  }
  showPreviewPopup();
};

watch(previewPopupVisible, (visible) => {
  if (visible) {
    nextTick(() => {
      document.addEventListener('click', closePreviewOnClickOutside);
    });
  } else {
    document.removeEventListener('click', closePreviewOnClickOutside);
  }
});

watch(themePickerVisible, (visible) => {
  if (visible) {
    nextTick(() => {
      document.addEventListener('click', closeThemePickerOnClickOutside);
    });
  } else {
    document.removeEventListener('click', closeThemePickerOnClickOutside);
  }
});

watch(paddingPickerVisible, (visible) => {
  if (visible) {
    nextTick(() => {
      document.addEventListener('click', closePaddingPickerOnClickOutside);
    });
  } else {
    document.removeEventListener('click', closePaddingPickerOnClickOutside);
  }
});

watch(bgImagePickerVisible, (visible) => {
  if (visible) {
    nextTick(() => {
      document.addEventListener('click', closeBgImagePickerOnClickOutside);
    });
  } else {
    document.removeEventListener('click', closeBgImagePickerOnClickOutside);
  }
});

// 发布页面
const handlePublish = async () => {
  if (publishLoading.value) return;
  if (props.guestMode && !(await ensureLoggedInForGuest())) return;
  if (!pageName.value.trim()) {
    Toast.warning(t('custom_page_editor.toast_name_required'));
    return;
  }

  publishLoading.value = true;

  // 先保存当前草稿，确保页面信息与草稿内容已落盘
  const saved = await handleSave();
  if (!saved) {
    publishLoading.value = false;
    return;
  }

  try {
    const fullHtml = buildFullHtml();
    try {
      const uploadedHtmlUrl = await uploadPublishedHtmlToOss(
        pageId.value!,
        fullHtml
      );

      const currentHash = md5(fullHtml);
      const publishResult = await publishCustomPageApi(pageId.value!, {
        fullHtmlUrl: uploadedHtmlUrl,
        fullHtmlHash: currentHash
      });

      fullHtmlUrl.value = publishResult.fullHtmlUrl;
      fullHtmlHash.value = publishResult.fullHtmlHash ?? currentHash;
      pageStatus.value = 'published';
      updateCachedCurrentHash();

      Toast.success(t('custom_page_editor.toast_publish_ok'));
      nextTick(() => updateShareQRCodes());
    } catch (ossError) {
      console.error('OSS 上传失败:', ossError);
      Toast.warning(t('custom_page_editor.toast_oss_upload_failed'));
    }
  } catch (error) {
    Toast.error(t('custom_page_editor.toast_publish_failed'));
    console.error(error);
  } finally {
    publishLoading.value = false;
  }
};

// 预览 / 正式 URL 变化时刷新对应二维码
watch([draftPreviewUrl, publishedShareUrl, pageStatus], () => {
  nextTick(() => updateShareQRCodes());
});

let unregisterLeaveGuard: (() => void) | null = null;

/** 路由守卫传入的上下文，用于保存后显式跳转。 */
interface LeaveGuardContext {
  to: { fullPath: string };
}

// 记录侧边栏菜单已完成的离开确认结果，避免同一次导航中重复弹窗
let lastLeaveDecision: boolean | null = null;
let editorInstanceDestroyed = false;
let canvasResizeObserver: ResizeObserver | null = null;

/** 有未保存变更时弹窗确认是否保存后离开，返回是否允许离开（true=允许，false=取消） */
async function confirmLeaveIfDirty(
  guardContext?: LeaveGuardContext
): Promise<boolean> {
  if (isSaveDisabled.value) return true;

  // 路由守卫 + 侧边栏已完成确认：直接复用上次结果
  if (guardContext && lastLeaveDecision !== null) {
    const decision = lastLeaveDecision;
    lastLeaveDecision = null;
    return decision;
  }

  const allowedToLeave = await openLeaveDialog();
  if (!allowedToLeave) return false;

  // “保存并离开”已在弹窗内完成保存；“直接离开”无需再次保存。
  // 路由守卫会在 Promise 返回 true 后调用 next() 完成唯一一次跳转。
  lastLeaveDecision = true;
  return true;
}

// 在 setup 中同步注册路由守卫，确保点击左侧导航时守卫已生效
unregisterLeaveGuard = router.beforeEach((to, from, next) => {
  const fromPath = from.path || '';
  const leavingGuestPublic =
    /^\/custom-page-public\/create$/i.test(fromPath) &&
    !/^\/custom-page-public\/create$/i.test(to.path || '');
  const leavingBuiltinEditor =
    /\/custom-page\/(?:create|edit)/.test(fromPath) &&
    !/\/custom-page\/(?:create|edit)/.test(to.path || '');
  const isLeavingEditor = leavingGuestPublic || leavingBuiltinEditor;

  if (!isLeavingEditor) {
    next();
    return;
  }

  // 外层（左侧菜单等）若已完成确认（包括"直接离开"），这里不再重复弹窗
  if (consumeCustomPageLeaveConfirmedOnce()) {
    next();
    return;
  }

  if (isSaveDisabled.value) {
    next();
    return;
  }

  return confirmLeaveIfDirty({ to })
    .then((allowed) => {
      if (allowed) next();
      else next(false);
    })
    .catch(() => {
      next(false);
    });
});

onMounted(async () => {
  lastLeaveDecision = null;
  if (props.guestMode) {
    const gid = readGuestLocalDraftPageId();
    if (gid) pageId.value = gid;
  }
  const skipUserBootstrap = props.guestMode && !localStorage.getItem(TOKEN_KEY);
  if (!skipUserBootstrap) {
    await useUserInfoStore().getUserInfo();
    // 自定义域名仅影响分享链接 host，失败不阻断编辑器初始化与详情加载
    void customDomainStore.ensureLoaded().catch(() => undefined);
    try {
      const footerSetting = await getSharePageFoolterSettingApi();
      sharePageFooter.value = resolveSharePageFooterFromSetting(footerSetting);
      setCanvasSharePageFooter(sharePageFooter.value);
    } catch {
      sharePageFooter.value = { ...DEFAULT_SHARE_PAGE_FOOTER };
      setCanvasSharePageFooter(sharePageFooter.value);
    }
  }
  initEditor();
  window.addEventListener('resize', invalidateEditorScrollerCache);
  if (editorContainer.value && typeof ResizeObserver !== 'undefined') {
    canvasResizeObserver = new ResizeObserver(() => {
      invalidateEditorScrollerCache();
      try {
        editor.value?.refresh?.();
      } catch {
        // ignore refresh errors during teardown
      }
    });
    canvasResizeObserver.observe(editorContainer.value);
  }
  if (skipUserBootstrap) {
    loadGuestLocalDraft();
  }
  await loadPageData();
  await maybeApplyGuestTemplateFromQuery();

  // 初始化/加载内容会被 GrapesJS 记为变更，此处重置，仅用户后续编辑才计入 dirtyCount
  setTimeout(() => {
    editor.value?.clearDirtyCount?.();
  });

  // 供左侧菜单在跳转前调用：先弹窗确认再允许跳转
  setCustomPageLeaveGuard(() => confirmLeaveIfDirty());
});

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.classList.remove(FULLSCREEN_BODY_CLASS);
  }
  window.removeEventListener('resize', invalidateEditorScrollerCache);
  invalidateEditorScrollerCache();
  canvasResizeObserver?.disconnect();
  canvasResizeObserver = null;
  editorInstanceDestroyed = true;
  revokeGuestLocalPreview();
  const currentEditor = editor.value;
  editor.value = null;

  // GrapesJS 在销毁含组件的画布时可能异步触发内部 reset 异常；
  // 仅在编辑器卸载窗口内抑制这类已知内部错误，避免污染 Console。
  const suppressGrapesDestroyError = (event: ErrorEvent) => {
    const message = event.message || event.error?.message || '';
    if (
      editorInstanceDestroyed &&
      /(removeChildren|resetChildren|getSelected|getAll)/.test(message)
    ) {
      event.preventDefault();
    }
  };
  const previousOnError = window.onerror;
  window.onerror = (message, scriptSource, lineNumber, columnNumber, error) => {
    const text = String(message || error?.message || '');
    if (
      editorInstanceDestroyed &&
      /(removeChildren|resetChildren|getSelected|getAll)/.test(text)
    ) {
      return true;
    }
    if (typeof previousOnError === 'function') {
      return previousOnError(
        message,
        scriptSource,
        lineNumber,
        columnNumber,
        error
      );
    }
    return false;
  };
  window.addEventListener('error', suppressGrapesDestroyError, true);
  setTimeout(() => {
    window.removeEventListener('error', suppressGrapesDestroyError, true);
    window.onerror = previousOnError;
  }, 1200);

  if (currentEditor) {
    try {
      currentEditor.off?.();
      currentEditor.destroy();
    } catch (error) {
      console.warn('Editor cleanup warning:', error);
    }
  }
  qrCode = null;
  publishedQrCode = null;
  document.removeEventListener('click', closePreviewOnClickOutside);
  document.removeEventListener('click', closeThemePickerOnClickOutside);
  document.removeEventListener('click', closePaddingPickerOnClickOutside);
  document.removeEventListener('click', closeBgImagePickerOnClickOutside);
  setCustomPageLeaveGuard(null);
  if (unregisterLeaveGuard) {
    unregisterLeaveGuard();
    unregisterLeaveGuard = null;
  }
});
</script>

<style lang="scss" scoped src="./editor.scss"></style>
<style lang="scss" scoped>
/* 访客页根节点占满视口，子级 flex 才能分高，左右列各自滚动 */
.custom-page-editor.custom-page-editor--guest {
  min-height: 100vh;
  height: auto;
  max-height: none;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: visible;
}
</style>
