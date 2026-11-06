/**
 * Spanish video QR / More dialogs must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/video-more-qr-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const localesDir = join(__dirname, '../src/intl/locales');
const es = JSON.parse(readFileSync(join(localesDir, 'es_ES.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(localesDir, 'en_US.json'), 'utf8'));

function assertMostlyTranslated(sec, requiredKeys) {
  const a = es[sec];
  const b = en[sec];
  assert.ok(a, sec);
  for (const key of requiredKeys) {
    assert.notEqual(a[key], b[key], `${sec}.${key}`);
  }
}

test('video_more_modal chrome is Spanish', () => {
  assertMostlyTranslated('video_more_modal', [
    'replace_title',
    'rename_title',
    'embed_title',
    'watch_title',
    'share_title',
    'change_cover_title',
    'btn_save',
    'watch_heading',
    'watch_radio_password'
  ]);
  assert.equal(es.video_more_modal.replace_title, 'Reemplazar vídeo');
  assert.equal(es.video_more_modal.embed_copy, 'Copiar código');
});

test('video_preview_dialog and qr_code_dialog are Spanish', () => {
  assertMostlyTranslated('video_preview_dialog', [
    'title',
    'btn_download_qr',
    'btn_edit',
    'btn_close'
  ]);
  assertMostlyTranslated('qr_code_dialog', [
    'style_title',
    'color_title',
    'foreground_color',
    'icon_title',
    'link_title',
    'copy_link',
    'toast_copy_success',
    'toast_copy_failed',
    'save',
    'save_large'
  ]);
  assert.equal(es.qr_code_dialog.save, 'Guardar código QR');
});

test('video_resolution_setting is Spanish', () => {
  assertMostlyTranslated('video_resolution_setting', [
    'dialog_title',
    'label_quality',
    'btn_save',
    'label_watch_link',
    'btn_copy_link',
    'hint_body'
  ]);
});

test('video_list menu_embed stays compact in Spanish', () => {
  assert.ok(es.video_list.menu_embed.length <= 20);
  assert.notEqual(es.video_list.menu_embed, en.video_list.menu_embed);
});
