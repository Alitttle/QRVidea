import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const languages = ['es_ES', 'en_US', 'zh_CN', 'zh_TW', 'ja_JP', 'ko_KR'];
const json = language => JSON.parse(read(`src/intl/locales/${language}.json`));

test('QRVidea identity and the supplied artwork agree across the sites and player', () => {
  const logo = read('public/images/qrvidea.svg');
  assert.match(logo, /viewBox="118 458 1038 320"/);
  assert.match(logo, /<view id="mark"/);
  assert.ok(logo.includes('<title>QRVidea</title>'));
  assert.equal(logo, read('../b-watch/public/qrvidea.svg'));
  assert.equal(logo, read('../a-site/app/qrvidea.svg'));
  assert.equal(logo, read('../../services/player/packages/vod/public/qrvidea.svg'));
  const png = Buffer.from(logo.match(/base64,([^"\s]+)/)[1], 'base64');
  assert.equal(png.readUInt32BE(16), 1254); assert.equal(png.readUInt32BE(20), 1254);
  assert.match(read('src/constants/brand.ts'), /BRAND_NAME = 'QRVidea'/);
  assert.match(read('index.html'), /qrvidea\.svg#mark/);
  const qrSettings = read('src/pages/secure-video/qr-code/index.vue');
  assert.match(qrSettings, /BRAND_LOGO_URL \+ '#mark'/);
  assert.doesNotMatch(qrSettings, /images\/logo\/qrveo\.png/);
});

test('secondary brand surfaces and mail defaults retain the exact name', () => {
  for (const file of ['../a-site/app/support/VeoAssistant.tsx', '../a-site/app/faq/components.tsx', '../a-site/app/faq/build.mjs']) {
    const source = read(file);
    assert.match(source, /QRVidea/);
    assert.doesNotMatch(source, /\b(?:QRveo|QRVeo|QR Videa|QRvideo)\b/);
  }
  const control = read('../../services/player/packages/vod/src/control/control-bar.svelte');
  assert.match(control, />QRVidea<\/span>/);
  assert.doesNotMatch(control, /cuplayer\.com|>QRVeo</);
  const plugin = read('../../services/player/packages/vod/src/plugins/branding-logo/svelte/branding-logo.svelte');
  assert.match(plugin, /resolveBrandLogoUrl/);
  assert.doesNotMatch(plugin, /cn\.kingswayvideo\.com|kingsway-player-logo\.svg/);
  assert.match(read('../../deploy/docker/docker-compose/docker-compose.yml'), /EMAIL_FROM_NAME:-QRVidea/);
  assert.match(read('../../deploy/docker/docker-compose/.env.production.example'), /EMAIL_FROM_NAME=QRVidea/);
});
test('the new login labels exist in all six languages', () => {
  for (const language of languages) {
    const messages = json(language);
    assert.ok(messages.common_nav.workspace);
    assert.ok(messages.common_nav.brand_slogan);
    for (const key of ['flow_content', 'flow_share', 'flow_data', 'pillar_content', 'pillar_audience', 'pillar_data']) assert.ok(messages.login_page[key], `${language}:${key}`);
  }
});
test('Spanish core flows retain every interpolation parameter', () => {
  const spanish = json('es_ES'), english = json('en_US');
  const parameters = value => (String(value).match(/\$?\{[\w]+\}/g) || []).sort();
  const check = (es, en, path) => {
    for (const [key, value] of Object.entries(es)) {
      if (value && typeof value === 'object') check(value, en?.[key], path + '.' + key);
      else if (typeof en?.[key] === 'string') assert.deepEqual(parameters(value), parameters(en[key]), path + '.' + key);
    }
  };
  for (const section of ['login_page', 'video_outline', 'video_select_dialog', 'global_video_setting', 'album_collection', 'album_content_setting', 'dialog_tag_selector', 'dialog_viewer_selector', 'user_messages_list']) check(spanish[section], english[section], section);
  assert.equal(spanish.global_video_setting.footer_btn_save, 'Guardar');
  assert.equal(spanish.album_collection.title, 'Álbumes de videos');
  assert.equal(spanish.dialog_viewer_selector.title, 'Seleccionar usuarios');
});
