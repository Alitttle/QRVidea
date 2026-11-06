'use strict';

const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');

const localesDir = join(__dirname, '../src/intl/locales');
const LANGS = ['zh_CN', 'en_US', 'zh_TW', 'ja_JP', 'ko_KR'];
const STANDARD_PLANS = ['pro', 'classic', 'excellent'];

function loadLocale(name) {
  const p = join(localesDir, `${name}.json`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

function assertNonEmptyString(val, msg) {
  assert.equal(typeof val, 'string', msg);
  assert.ok(val.length > 0, msg);
}

test(
  'plan_compare keys exist and match shape for all locales',
  { timeout: 12_000 },
  () => {
    for (const lang of LANGS) {
      const j = loadLocale(lang);
      assert.ok(j.plan_compare, `${lang}: plan_compare root`);
      const {
        section_title,
        section_subtitle,
        guide_link,
        sections,
        table,
        grid,
        plans
      } = j.plan_compare;

      assertNonEmptyString(section_title, `${lang} section_title`);
      assertNonEmptyString(section_subtitle, `${lang} section_subtitle`);
      assertNonEmptyString(guide_link, `${lang} guide_link`);
      assertNonEmptyString(sections.basic_config, `${lang} sections.basic_config`);
      assertNonEmptyString(sections.general, `${lang} sections.general`);

      assertNonEmptyString(table.platform_compare, `${lang} table.platform_compare`);
      assertNonEmptyString(table.feature_compare, `${lang} table.feature_compare`);
      assertNonEmptyString(table.quality, `${lang} table.quality`);
      assertNonEmptyString(table.space, `${lang} table.space`);
      assertNonEmptyString(table.traffic, `${lang} table.traffic`);
      assertNonEmptyString(table.views, `${lang} table.views`);
      assertNonEmptyString(table.ads, `${lang} table.ads`);
      assertNonEmptyString(table.compress_heading, `${lang} table.compress_heading`);
      assertNonEmptyString(table.upload_heading, `${lang} table.upload_heading`);

      // 酷播/点播外链已下线（PQYO-22802）：介绍列与跳转文案不再存在
      assert.equal(table.intro_col, undefined, `${lang} table.intro_col removed`);
      assert.equal(table.intro_demo, undefined, `${lang} table.intro_demo removed`);
      assert.equal(j.plan_compare.links, undefined, `${lang} links removed`);
      assert.equal(j.plan_compare.footer_lead, undefined, `${lang} footer_lead removed`);

      for (const key of GRID_KEYS) {
        assertNonEmptyString(grid[key], `${lang} grid.${key}`);
      }

      const free = plans.free;
      assert.ok(free, `${lang} plans.free`);
      assertNonEmptyString(free.dialog_title, `${lang} free.dialog_title`);
      assertNonEmptyString(free.platform_cuplayer, `${lang} free.platform_cuplayer`);
      assertNonEmptyString(free.platform_other, `${lang} free.platform_other`);
      assertNonEmptyString(free.traffic_cuplayer_html, `${lang} free.traffic_cuplayer_html`);
      assertNonEmptyString(free.traffic_other, `${lang} free.traffic_other`);
      assertNonEmptyString(free.views_cuplayer_html, `${lang} free.views_cuplayer_html`);
      assertNonEmptyString(free.views_other, `${lang} free.views_other`);
      assertNonEmptyString(free.ads_cuplayer, `${lang} free.ads_cuplayer`);
      assertNonEmptyString(free.ads_other, `${lang} free.ads_other`);
      assertNonEmptyString(free.footer_note_html, `${lang} free.footer_note_html`);

      for (const pid of STANDARD_PLANS) {
        const row = plans[pid];
        assert.ok(row, `${lang} plans.${pid}`);
        assertNonEmptyString(row.platform_cuplayer, `${lang} ${pid}.platform_cuplayer`);
        assertNonEmptyString(row.platform_other, `${lang} ${pid}.platform_other`);
        assertNonEmptyString(row.quality_cuplayer, `${lang} ${pid}.quality_cuplayer`);
        assertNonEmptyString(row.traffic_cuplayer_html, `${lang} ${pid}.traffic_cuplayer_html`);
        assertNonEmptyString(row.upload_cuplayer_html, `${lang} ${pid}.upload_cuplayer_html`);
        assert.equal(row.space_cuplayer_html, undefined, `${lang} ${pid} must not define space`);
      }

      const premium = plans.premium;
      assert.ok(premium, `${lang} plans.premium`);
      assertNonEmptyString(premium.space_cuplayer_html, `${lang} premium.space_cuplayer_html`);
      assertNonEmptyString(premium.space_other_html, `${lang} premium.space_other_html`);
      assert.equal(premium.upload_cuplayer_html, undefined, `${lang} premium must not define upload`);
    }
  }
);
