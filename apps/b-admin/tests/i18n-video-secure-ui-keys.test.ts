import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test(
  'video_more_modal i18n keys exist in all locales (secure video list → More modals)',
  { timeout: 12000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const zhPath = join(__dirname, '../src/intl/locales/zh_CN.json');
    const zh = JSON.parse(readFileSync(zhPath, 'utf8')) as Record<
      string,
      unknown
    >;
    const section = zh.video_more_modal;
    assert.ok(
      section && typeof section === 'object',
      'zh_CN.video_more_modal missing'
    );
    const keyPaths = Object.keys(section as Record<string, unknown>).map(
      (k) => `video_more_modal.${k}`
    );
    assert.ok(keyPaths.length > 0, 'video_more_modal has no keys');
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of keyPaths) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `${locale} missing or non-string ${keyPath}`
        );
      }
    }
  }
);

test(
  'video outline / preview / resolution / select dialog i18n keys exist in all locales',
  { timeout: 12000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const keyPaths = [
      'video_outline.placeholder_time',
      'video_select_dialog.toast_load_fail',
      'video_select_dialog.toast_pick',
      // Pagination copy: VideoSelectDialog + video-column/edit.vue (plv-config-provider)
      'video_select_dialog.pagination_total_page',
      'video_select_dialog.pagination_size_item',
      'video_select_dialog.pagination_jump',
      'video_select_dialog.pagination_page',
      'video_preview_dialog.title',
      'video_preview_dialog.btn_download_qr',
      'video_preview_placeholder.views_suffix',
      'video_resolution_setting.toast_copy_ok',
      'video_resolution_setting.toast_save_ok',
      'video_resolution_setting.quality_sd'
    ];
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of keyPaths) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(value, keyPath, `${locale} missing ${keyPath}`);
      }
    }
  }
);

test(
  'global_video_setting i18n keys exist in all locales (global-setting/video page + sidebar)',
  { timeout: 12000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const keyPaths = [
      'global_video_setting.nav_sidebar_title',
      'global_video_setting.nav_item_video',
      'global_video_setting.nav_item_host',
      'global_video_setting.nav_item_footer',
      'global_video_setting.section_courseware_opt',
      'global_video_setting.label_courseware_clarity',
      'global_video_setting.note_courseware_clarity',
      'global_video_setting.section_preview_duration',
      'global_video_setting.label_preview_duration_sec',
      'global_video_setting.section_qr_preview',
      'global_video_setting.label_preview_page_switch',
      'global_video_setting.note_preview_page_all_categories',
      'global_video_setting.section_trace_watermark',
      'global_video_setting.label_trace_watermark',
      'global_video_setting.section_auth_marquee',
      'global_video_setting.label_api_endpoint',
      'global_video_setting.placeholder_api_url',
      'global_video_setting.section_smart_subtitle',
      'global_video_setting.label_auto_generate_subtitle',
      'global_video_setting.label_subtitle_language',
      'global_video_setting.lang_subtitle_none',
      'global_video_setting.lang_subtitle_zh_cn',
      'global_video_setting.lang_subtitle_zh_tw',
      'global_video_setting.lang_subtitle_en',
      'global_video_setting.lang_subtitle_ja',
      'global_video_setting.lang_subtitle_ko',
      'global_video_setting.label_auto_apply_new_videos',
      'global_video_setting.toast_save_success'
    ];
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of keyPaths) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(value, keyPath, `${locale} missing ${keyPath}`);
      }
    }
  }
);

test(
  'global_video_setting host/footer (playback domain + footer pages) i18n keys exist in all locales',
  { timeout: 12000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const keyPaths = [
      'global_video_setting.host_page_title',
      'global_video_setting.host_page_subtitle',
      'global_video_setting.host_section_no_limit',
      'global_video_setting.host_radio_no_limit',
      'global_video_setting.host_note_no_limit',
      'global_video_setting.host_section_forbid',
      'global_video_setting.host_radio_forbid',
      'global_video_setting.host_note_forbid',
      'global_video_setting.host_section_allow',
      'global_video_setting.host_radio_allow',
      'global_video_setting.host_note_allow',
      'global_video_setting.host_radio_composite',
      'global_video_setting.host_note_composite',
      'global_video_setting.host_placeholder_domain',
      'global_video_setting.host_btn_add',
      'global_video_setting.host_btn_delete',
      'global_video_setting.host_help_line1',
      'global_video_setting.host_help_line2',
      'global_video_setting.host_btn_submit',
      'global_video_setting.host_toast_enter_domain',
      'global_video_setting.host_toast_domain_exists',
      'global_video_setting.host_toast_max_domains',
      'global_video_setting.footer_page_title',
      'global_video_setting.footer_free_tip',
      'global_video_setting.footer_label_enable',
      'global_video_setting.footer_label_content',
      'global_video_setting.footer_label_link',
      'global_video_setting.footer_placeholder_content',
      'global_video_setting.footer_placeholder_url',
      'global_video_setting.footer_toast_content_max',
      'global_video_setting.footer_toast_url_max',
      'global_video_setting.footer_btn_save'
    ];
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of keyPaths) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(value, keyPath, `${locale} missing ${keyPath}`);
      }
    }
  }
);
