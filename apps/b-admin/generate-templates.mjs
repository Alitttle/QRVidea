// Page template generator.
//
// Principles (after the 2026-04 redesign):
// 1. Reference presets by ID, NOT by array index. Preset reordering must
//    never break templates again.
// 2. Every template carries industry metadata (category / themeId / tags /
//    description / pageCount) so the dialog can filter + the editor can
//    auto-switch the canvas theme on apply.
// 3. Only 10 curated templates. Each one should be production-usable without
//    adding more than a few sections.
//
// Run: node generate-templates.mjs
import fs from 'fs';
import {
  titlePresets,
  contentPresets,
  imagePresets,
  routePresets,
  bottomNavPresets,
  linePresets,
  videoPresets,
  columnPresets,
  categoryPresets,
  formCollectionPresets,
  qrcodePresets
} from './src/pages/custom-page/content-presets.ts';

/** Kingsway 静态/素材 CDN（与 polyv-cuplayer-node materialCdnDomain 一致） */
const MATERIAL_CDN_HOST = 'static.kingswayvideo.com';

// ─── ID-based preset lookup (replaces `arr[index]`) ────────────────────────
const ALL_PRESETS = [
  ...titlePresets,
  ...contentPresets,
  ...imagePresets,
  ...routePresets,
  ...bottomNavPresets,
  ...linePresets,
  ...videoPresets,
  ...columnPresets,
  ...categoryPresets,
  ...formCollectionPresets,
  ...qrcodePresets
];
const BY_ID = new Map(ALL_PRESETS.map((p) => [p.id, p]));

function byId(id) {
  const hit = BY_ID.get(id);
  if (!hit) {
    throw new Error(
      `[generate-templates] preset not found: ${id}. Check content-presets.js exports.`
    );
  }
  return hit.html;
}

// Verify every referenced preset exists before we build anything, so typos
// surface as a single readable list rather than mid-template crashes.
function assertReferencesExist(templates) {
  const missing = new Set();
  for (const tpl of templates) {
    for (const page of tpl.pages) {
      for (const chunk of page.chunks) {
        if (chunk.type === 'preset' && !BY_ID.has(chunk.id)) {
          missing.add(chunk.id);
        }
      }
    }
  }
  if (missing.size > 0) {
    throw new Error(
      `[generate-templates] unknown preset ids:\n  ${[...missing].join(', ')}`
    );
  }
}

// Render one page into a section. A chunk is either a preset reference or an
// inline raw HTML snippet (used for industry-tailored hero / CTA banners).
function renderPage(page) {
  return page.chunks
    .map((c) => {
      if (c.type === 'preset') {
        const comment = c.note ? ` <!-- ${c.note} -->` : '';
        return `${byId(c.id)}${comment}`;
      }
      return c.html;
    })
    .join('\n  ');
}

function buildMultiPageHtml(template) {
  const { pages, bottomNavId, bottomNavHtml: inlineBottomNavHtml } = template;
  if (!bottomNavId) {
    if (inlineBottomNavHtml) {
      const pagesMatch = inlineBottomNavHtml.match(/data-pages="([^"]+)"/);
      const pageIds = pagesMatch?.[1]?.split(',').filter(Boolean) || [];
      if (pageIds.length > 0) {
        let finalHtml = '';
        for (let i = 0; i < pageIds.length; i++) {
          const display = i === 0 ? 'display: block;' : 'display: none;';
          const rendered =
            pages[i] != null
              ? renderPage(pages[i])
              : `<div data-gjs-type="text" style="padding: 16px; min-height: 100px; width: 100%;"><p>开发中敬请期待</p></div>`;
          finalHtml += `<section data-gjs-type="page-container" data-page-id="${pageIds[i]}" style="${display}">\n  ${rendered}\n</section>\n`;
        }
        return finalHtml + inlineBottomNavHtml;
      }
    }
    return renderPage(pages[0]);
  }

  const bottomNavHtml = byId(bottomNavId);
  const pagesMatch = bottomNavHtml.match(/data-pages="([^"]+)"/);
  if (!pagesMatch) {
    return renderPage(pages[0]) + bottomNavHtml;
  }

  const pageIds = pagesMatch[1].split(',').filter(Boolean);
  if (pageIds.length === 0) {
    return renderPage(pages[0]) + bottomNavHtml;
  }

  let finalHtml = '';
  for (let i = 0; i < pageIds.length; i++) {
    const display = i === 0 ? 'display: block;' : 'display: none;';
    const rendered =
      pages[i] != null
        ? renderPage(pages[i])
        : `<div data-gjs-type="text" style="padding: 16px; min-height: 100px; width: 100%;"><p>开发中敬请期待</p></div>`;
    finalHtml += `<section data-gjs-type="page-container" data-page-id="${pageIds[i]}" style="${display}">\n  ${rendered}\n</section>\n`;
  }
  return finalHtml + bottomNavHtml;
}

// ─── Industry-tailored raw snippets ────────────────────────────────────────
// Used sparingly as hero / CTA to give each template a clear industry voice
// that generic preset composition cannot reach on its own.

const HERO_EDU = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 28px 22px; border-radius: 16px; background: linear-gradient(135deg, var(--cp-theme-primary), color-mix(in srgb, var(--cp-theme-primary) 70%, black)); color: rgb(255, 255, 255); position: relative; overflow: hidden; box-shadow: var(--cp-theme-shadow-lg);"><section style="position: absolute; right: -60px; top: -60px; width: 180px; height: 180px; border-radius: 50%; background: rgba(255, 255, 255, 0.08);"></section><section style="position: absolute; left: -40px; bottom: -60px; width: 140px; height: 140px; border-radius: 50%; background: rgba(255, 255, 255, 0.05);"></section><section data-name="btn1" class="btn-edit btn1" style="position: relative; display: inline-block; padding: 6px 14px; border-radius: var(--cp-theme-radius-pill); background: rgba(255, 255, 255, 0.18); color: rgb(255, 255, 255); font-size: 12px; font-weight: 600; letter-spacing: 1px;">持续学习 · 稳步精进</section><section data-name="title1" class="title-edit title1" style="position: relative; margin-top: 14px; font-size: 28px; line-height: 38px; font-weight: 700;">把每一堂课都变成你的成长</section><section data-name="desc1" class="desc-edit desc1" style="position: relative; margin: 10px 0 18px; font-size: 14px; line-height: 24px; opacity: 0.88;">从导学规划到实战复盘，跟随讲师和学员社群，把知识沉淀成可以复用的方法。</section><section style="position: relative; display: flex; gap: 12px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="display: inline-block; padding: 12px 22px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-surface); color: var(--cp-theme-primary); font-size: 14px; font-weight: 600;"><section>立即报名</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="display: inline-block; padding: 12px 22px; border-radius: var(--cp-theme-radius-pill); border: 1px solid rgba(255, 255, 255, 0.4); color: rgb(255, 255, 255); font-size: 14px;"><section>先试听一节</section></section></section></section>`;

const HERO_ENTERPRISE = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 30px 24px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 14%, white), var(--cp-theme-surface)); box-shadow: var(--cp-theme-shadow-md); position: relative; overflow: hidden;"><section style="position: absolute; right: -80px; top: -60px; width: 220px; height: 220px; border-radius: 50%; background: color-mix(in srgb, var(--cp-theme-primary) 12%, transparent);"></section><section data-name="btn1" class="btn-edit btn1" style="position: relative; display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: var(--cp-theme-radius-pill); background: color-mix(in srgb, var(--cp-theme-primary) 12%, white); color: var(--cp-theme-primary); font-size: 12px; font-weight: 600; letter-spacing: 1px;"><section style="width: 6px; height: 6px; border-radius: 50%; background: var(--cp-theme-primary);"></section>企业实力 · 值得信赖</section><section data-name="title1" class="title-edit title1" style="position: relative; margin-top: 16px; font-size: 30px; line-height: 40px; font-weight: 700; color: var(--cp-theme-text-strong); letter-spacing: -0.5px;">以专业和专注<br/>陪伴合作伙伴持续增长</section><section data-name="desc1" class="desc-edit desc1" style="position: relative; margin: 12px 0 20px; font-size: 14px; line-height: 24px; color: var(--cp-theme-text-muted); max-width: 560px;">深耕行业多年，为客户提供从咨询、方案到落地交付的一体化服务，已与众多头部企业建立长期合作。</section><section style="position: relative; display: flex; gap: 12px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="display: inline-block; padding: 12px 22px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-primary); color: rgb(255, 255, 255); font-size: 14px; font-weight: 600; box-shadow: var(--cp-theme-shadow-lg);"><section>了解我们</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="display: inline-flex; align-items: center; gap: 6px; padding: 12px 22px; color: var(--cp-theme-text-strong); font-size: 14px; font-weight: 600;"><section>商务合作</section><section style="width: 6px; height: 6px; border-top: 1.5px solid var(--cp-theme-text-strong); border-right: 1.5px solid var(--cp-theme-text-strong); transform: rotate(45deg);"></section></section></section></section>`;

const HERO_ECOM_COUNTDOWN = `<section class="custom-page-preset-section cp-theme-block" style="display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-radius: 14px; background: linear-gradient(135deg, var(--cp-theme-primary), color-mix(in srgb, var(--cp-theme-primary) 60%, black)); color: rgb(255, 255, 255); box-shadow: var(--cp-theme-shadow-lg);"><section style="display: flex; flex-direction: column; gap: 4px;"><section data-name="title1" class="title-edit title1" style="font-size: 16px; font-weight: 700; letter-spacing: 0.5px;">限时大促 · 今日仅剩</section><section data-name="desc1" class="desc-edit desc1" style="font-size: 12px; opacity: 0.85;">全场满 199 减 30，点击查看专享福利</section></section><section style="display: flex; gap: 6px; align-items: center;"><section style="min-width: 32px; padding: 4px 0; text-align: center; border-radius: 6px; background: rgba(255, 255, 255, 0.22); font-size: 16px; font-weight: 800; line-height: 1;">06</section><section style="font-size: 16px; font-weight: 800; opacity: 0.8;">:</section><section style="min-width: 32px; padding: 4px 0; text-align: center; border-radius: 6px; background: rgba(255, 255, 255, 0.22); font-size: 16px; font-weight: 800; line-height: 1;">24</section><section style="font-size: 16px; font-weight: 800; opacity: 0.8;">:</section><section style="min-width: 32px; padding: 4px 0; text-align: center; border-radius: 6px; background: rgba(255, 255, 255, 0.22); font-size: 16px; font-weight: 800; line-height: 1;">58</section></section></section>`;

const CTA_COURSE_BOTTOM = `<section class="custom-page-preset-section cp-theme-block" style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 16px 18px; border-radius: 16px; background: linear-gradient(135deg, var(--cp-theme-primary), color-mix(in srgb, var(--cp-theme-primary) 70%, black)); color: rgb(255, 255, 255); box-shadow: var(--cp-theme-shadow-lg);"><section style="display: flex; flex-direction: column; gap: 4px;"><section style="display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: var(--cp-theme-radius-pill); background: rgba(255, 255, 255, 0.22); font-size: 11px; font-weight: 600; width: fit-content;"><section style="width: 5px; height: 5px; border-radius: 50%; background: var(--cp-theme-accent-highlight);"></section>名额即将售罄</section><section data-name="title1" class="title-edit title1" style="font-size: 18px; font-weight: 700; line-height: 24px;">现在加入还能享首发优惠</section></section><section data-name="btn1" class="btn-edit btn1 nav-list" style="flex-shrink: 0; padding: 12px 24px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-surface); color: var(--cp-theme-primary); font-size: 14px; font-weight: 700;"><section>立即购买</section></section></section>`;

const CTA_KOL_COMMUNITY = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 24px 20px; border-radius: 18px; background: linear-gradient(135deg, var(--cp-theme-primary), color-mix(in srgb, var(--cp-theme-primary) 65%, black)); color: rgb(255, 255, 255); text-align: center; position: relative; overflow: hidden; box-shadow: var(--cp-theme-shadow-lg);"><section style="position: absolute; left: 50%; top: -40px; transform: translateX(-50%); width: 260px; height: 120px; background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.16), transparent 70%);"></section><section data-name="btn1" class="btn-edit btn1" style="position: relative; display: inline-block; padding: 6px 14px; border-radius: var(--cp-theme-radius-pill); background: rgba(255, 255, 255, 0.2); color: rgb(255, 255, 255); font-size: 12px; font-weight: 600; letter-spacing: 1px;">加入 · 专属粉丝群</section><section data-name="title1" class="title-edit title1" style="position: relative; margin-top: 14px; font-size: 24px; line-height: 32px; font-weight: 700;">一起聊创作，一起走得更远</section><section data-name="desc1" class="desc-edit desc1" style="position: relative; margin: 10px auto 18px; max-width: 560px; font-size: 13px; line-height: 22px; opacity: 0.88;">定期分享幕后拆解、工作流模板与精选素材，粉丝优先参与线上连麦。</section><section style="position: relative; display: flex; justify-content: center; gap: 12px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding: 12px 22px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-surface); color: var(--cp-theme-primary); font-size: 14px; font-weight: 600;"><section>扫码进群</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding: 12px 22px; border-radius: var(--cp-theme-radius-pill); border: 1px solid rgba(255, 255, 255, 0.4); color: rgb(255, 255, 255); font-size: 14px;"><section>联系合作</section></section></section></section>`;

const CTA_CAMP_SIGNUP = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 26px 22px; border-radius: 18px; background: linear-gradient(135deg, var(--cp-theme-primary), color-mix(in srgb, var(--cp-theme-primary) 65%, black)); color: rgb(255, 255, 255); text-align: center; box-shadow: var(--cp-theme-shadow-lg);"><section style="display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px; border-radius: var(--cp-theme-radius-pill); background: rgba(255, 255, 255, 0.18); font-size: 11px; font-weight: 600; letter-spacing: 1px;"><section style="width: 5px; height: 5px; border-radius: 50%; background: var(--cp-theme-accent-highlight);"></section>本期仅剩 18 个名额</section><section data-name="title1" class="title-edit title1" style="margin-top: 14px; font-size: 26px; line-height: 34px; font-weight: 700;">和 100 位同学一起<br/>完成这次进阶训练</section><section data-name="desc1" class="desc-edit desc1" style="margin: 10px auto 18px; max-width: 560px; font-size: 13px; line-height: 22px; opacity: 0.88;">训练营提供讲师陪伴、每周答疑、作业复盘与结业证书，支持分期付款和 7 天无理由退款。</section><section style="display: flex; justify-content: center; gap: 12px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding: 14px 28px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-surface); color: var(--cp-theme-primary); font-size: 15px; font-weight: 700;"><section>立即锁定名额</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding: 14px 22px; border-radius: var(--cp-theme-radius-pill); border: 1px solid rgba(255, 255, 255, 0.4); color: rgb(255, 255, 255); font-size: 14px;"><section>咨询助教</section></section></section></section>`;

const PRODUCT_PRICE_WHITE = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 24px 20px; border-radius: 16px; background: var(--cp-theme-surface); border: 1px solid var(--cp-theme-border); text-align: center; box-shadow: var(--cp-theme-shadow-md);"><section data-name="btn1" class="btn-edit btn1" style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: var(--cp-theme-radius-pill); background: color-mix(in srgb, var(--cp-theme-primary) 10%, white); color: var(--cp-theme-primary); font-size: 11px; font-weight: 700; letter-spacing: 1px;">限时首发</section><section data-name="title1" class="title-edit title1" style="margin-top: 14px; font-size: 14px; color: var(--cp-theme-text-muted); text-decoration: line-through;">建议零售价 ¥2,999</section><section style="margin-top: 6px; display: flex; justify-content: center; align-items: baseline; gap: 4px; color: var(--cp-theme-text-strong);"><section style="font-size: 16px;">¥</section><section data-name="title2" class="title-edit title2" style="font-size: 48px; font-weight: 800; line-height: 1; letter-spacing: -1px;">1,899</section><section data-name="desc1" class="desc-edit desc1" style="font-size: 13px; color: var(--cp-theme-text-muted);">起 · 12 期免息</section></section><section data-name="btn2" class="btn-edit btn2 nav-list" style="display: inline-block; margin-top: 18px; padding: 14px 38px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-text-strong); color: rgb(255, 255, 255); font-size: 15px; font-weight: 600;"><section>立即购买</section></section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 10px; font-size: 12px; color: var(--cp-theme-text-muted);">7 天无理由退 · 全国联保 · 顺丰次日达</section></section>`;

const FAQ_CONTACT_BAR = `<section class="custom-page-preset-section cp-theme-block" style="display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; border-radius: 14px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 1%, white), var(--cp-theme-surface)); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 14%, white); box-shadow: var(--cp-theme-shadow-sm);"><section style="display: flex; align-items: center; gap: 12px;"><section style="display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 50%; background: color-mix(in srgb, var(--cp-theme-primary) 12%, white); color: var(--cp-theme-primary); font-size: 18px;">💬</section><section style="display: flex; flex-direction: column; gap: 2px;"><section data-name="title1" class="title-edit title1" style="font-size: 15px; font-weight: 700; color: var(--cp-theme-text-strong);">没有找到答案？</section><section data-name="desc1" class="desc-edit desc1" style="font-size: 12px; color: var(--cp-theme-text-muted);">在线客服 9:00-22:00 · 通常 1 分钟内回复</section></section></section><section data-name="btn1" class="btn-edit btn1 nav-list" style="flex-shrink: 0; padding: 10px 20px; border-radius: var(--cp-theme-radius-pill); background: var(--cp-theme-primary); color: rgb(255, 255, 255); font-size: 13px; font-weight: 600; box-shadow: var(--cp-theme-shadow-lg);"><section>联系客服</section></section></section>`;

// ─── 信息采集单页专用 Info 片段 ─────────────────────────────────────────────
// Hero 主视觉已抽到 titlePresets（title-71/72/73）作为可复用标题预设；
// 这里只保留与具体单页强相关的说明信息带。

// 盛典邀请函附带的「时间 / 地点 / 着装」三行信息条
const INFO_GALA_DETAILS = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 22px 18px; border-radius: 16px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 8%, white), var(--cp-theme-surface)); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 18%, white); box-shadow: var(--cp-theme-shadow-sm);"><section style="display: flex; flex-direction: column; gap: 14px;"><section style="display: flex; align-items: center; gap: 14px;"><section style="flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--cp-theme-primary) 14%, white); color: var(--cp-theme-primary); font-size: 16px;">⏱</section><section style="flex: 1 1 0%;"><section style="font-size: 11px; letter-spacing: 2px; color: var(--cp-theme-text-muted); text-transform: uppercase;">WHEN</section><section data-name="title1" class="title-edit title1" style="margin-top: 2px; font-size: 15px; line-height: 22px; font-weight: 700; color: var(--cp-theme-text-strong);">2026 年 5 月 18 日 · 周六 19:30</section></section></section><section style="display: flex; align-items: center; gap: 14px;"><section style="flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--cp-theme-primary) 14%, white); color: var(--cp-theme-primary); font-size: 16px;">⚑</section><section style="flex: 1 1 0%;"><section style="font-size: 11px; letter-spacing: 2px; color: var(--cp-theme-text-muted); text-transform: uppercase;">WHERE</section><section data-name="title2" class="title-edit title2" style="margin-top: 2px; font-size: 15px; line-height: 22px; font-weight: 700; color: var(--cp-theme-text-strong);">上海 · 外滩 W 酒店 · 空中宴会厅</section></section></section><section style="display: flex; align-items: center; gap: 14px;"><section style="flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--cp-theme-primary) 14%, white); color: var(--cp-theme-primary); font-size: 16px;">♛</section><section style="flex: 1 1 0%;"><section style="font-size: 11px; letter-spacing: 2px; color: var(--cp-theme-text-muted); text-transform: uppercase;">DRESS CODE</section><section data-name="title3" class="title-edit title3" style="margin-top: 2px; font-size: 15px; line-height: 22px; font-weight: 700; color: var(--cp-theme-text-strong);">Black Tie · 正装或盛装</section></section></section></section></section>`;

// 新品发布预约的三个亮点 Spark 卡（提醒、福利、席位）
const INFO_LAUNCH_HIGHLIGHTS = `<section class="custom-page-preset-section cp-theme-block" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;"><section style="display: block; padding: 16px 12px; border-radius: 14px; background: linear-gradient(165deg, color-mix(in srgb, var(--cp-theme-primary) 12%, white), var(--cp-theme-surface)); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 18%, white); box-shadow: var(--cp-theme-shadow-sm); text-align: center;"><section style="display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 16%, white); color: var(--cp-theme-primary); font-size: 18px;">🔔</section><section data-name="title1" class="title-edit title1" style="margin-top: 10px; font-size: 13px; font-weight: 700; color: var(--cp-theme-text-strong); line-height: 1.4;">发布提醒</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 4px; font-size: 11px; line-height: 1.6; color: var(--cp-theme-text-muted);">短信 + 站内双通道</section></section><section style="display: block; padding: 16px 12px; border-radius: 14px; background: linear-gradient(165deg, color-mix(in srgb, var(--cp-theme-primary) 12%, white), var(--cp-theme-surface)); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 18%, white); box-shadow: var(--cp-theme-shadow-sm); text-align: center;"><section style="display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 16%, white); color: var(--cp-theme-primary); font-size: 18px;">🎁</section><section data-name="title2" class="title-edit title2" style="margin-top: 10px; font-size: 13px; font-weight: 700; color: var(--cp-theme-text-strong); line-height: 1.4;">预约福利</section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 4px; font-size: 11px; line-height: 1.6; color: var(--cp-theme-text-muted);">抽限量周边礼盒</section></section><section style="display: block; padding: 16px 12px; border-radius: 14px; background: linear-gradient(165deg, color-mix(in srgb, var(--cp-theme-primary) 12%, white), var(--cp-theme-surface)); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 18%, white); box-shadow: var(--cp-theme-shadow-sm); text-align: center;"><section style="display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 16%, white); color: var(--cp-theme-primary); font-size: 18px;">⚡</section><section data-name="title3" class="title-edit title3" style="margin-top: 10px; font-size: 13px; font-weight: 700; color: var(--cp-theme-text-strong); line-height: 1.4;">优先席位</section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 4px; font-size: 11px; line-height: 1.6; color: var(--cp-theme-text-muted);">前 200 位享早鸟价</section></section></section>`;

// 社群招募页的三个权益项
const INFO_COMMUNITY_BENEFITS = `<section class="custom-page-preset-section cp-theme-block" style="display: block; padding: 4px 0;"><section style="display: flex; flex-direction: column; gap: 10px;"><section style="display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; background: linear-gradient(90deg, color-mix(in srgb, var(--cp-theme-primary) 8%, white), var(--cp-theme-surface)); border-left: 3px solid var(--cp-theme-primary);"><section style="flex-shrink: 0; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; background: var(--cp-theme-primary); color: rgb(255, 255, 255); font-weight: 700; font-size: 13px;">01</section><section style="flex: 1 1 0%;"><section data-name="title1" class="title-edit title1" style="font-size: 14px; font-weight: 700; color: var(--cp-theme-text-strong); line-height: 1.4;">每月一次主题共创</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 2px; font-size: 12px; color: var(--cp-theme-text-muted); line-height: 1.6;">选主题 · 定方向 · 做作品 · 一起迭代</section></section></section><section style="display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; background: linear-gradient(90deg, color-mix(in srgb, var(--cp-theme-primary) 8%, white), var(--cp-theme-surface)); border-left: 3px solid var(--cp-theme-primary);"><section style="flex-shrink: 0; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; background: var(--cp-theme-primary); color: rgb(255, 255, 255); font-weight: 700; font-size: 13px;">02</section><section style="flex: 1 1 0%;"><section data-name="title2" class="title-edit title2" style="font-size: 14px; font-weight: 700; color: var(--cp-theme-text-strong); line-height: 1.4;">每周主理人答疑</section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 2px; font-size: 12px; color: var(--cp-theme-text-muted); line-height: 1.6;">真实问题被认真对待 · 可回看完整记录</section></section></section><section style="display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; background: linear-gradient(90deg, color-mix(in srgb, var(--cp-theme-primary) 8%, white), var(--cp-theme-surface)); border-left: 3px solid var(--cp-theme-primary);"><section style="flex-shrink: 0; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; background: var(--cp-theme-primary); color: rgb(255, 255, 255); font-weight: 700; font-size: 13px;">03</section><section style="flex: 1 1 0%;"><section data-name="title3" class="title-edit title3" style="font-size: 14px; font-weight: 700; color: var(--cp-theme-text-strong); line-height: 1.4;">每季线下见面会</section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 2px; font-size: 12px; color: var(--cp-theme-text-muted); line-height: 1.6;">城市共创日 · 来见见屏幕那头的伙伴</section></section></section></section></section>`;

// ─── 小众场景 · 五个截图原生还原 ────────────────────────────────────────────
// 2026-04 追加：参考实际落地页截图设计的 5 个高辨识度单页模版。
// 主要签名组件已抽象到 content-presets.js 的预设，让它们也能出现在左侧的
// 组件面板中。下面只保留 **必须内联、复用价值低** 的片段：
//   - TRAVEL_INTRO_PARAGRAPH  衬线正文段落（narrative，非结构化组件）
//   - MENU_CATEGORY_MAINS/DRINKS  route-62 小食分组的"变体内容"占位
//   - MENU_CTA_RESERVE  与 route-61 不同的深黑金预定条

// 14. 文旅 · 衬线正文段落（左边竖线 + 两端对齐，强编辑感）
const TRAVEL_INTRO_PARAGRAPH = `<section class="custom-page-preset-section cp-theme-block" style="padding: 18px 18px; border-radius: 12px; background: var(--cp-theme-surface); border-left: 2px solid color-mix(in srgb, var(--cp-theme-primary) 50%, white); box-shadow: var(--cp-theme-shadow-sm);"><section data-name="title1" class="title-edit title1" style="font-family: 'Songti SC', 'SimSun', Georgia, serif; font-size: 15px; font-weight: 700; color: var(--cp-theme-text-strong); letter-spacing: 1px;">何为小东江</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 10px; font-family: 'Songti SC', 'SimSun', Georgia, serif; font-size: 14px; line-height: 28px; color: var(--cp-theme-text-strong); text-align: justify; letter-spacing: 0.5px;">小东江的雾，轻若薄纱、恍若若梦；每当旭日东升或夕阳西下时，在令人止步陶醉的湖面上，泛起一层层魔幻般的雾色，宛若一条白色的玉带在山涧中飘舞。</section></section>`;

// 18. 菜单 · 主菜分组（route-62 同版式的数据变体；每个菜品行带 nav-list）
const MENU_CATEGORY_MAINS = `<section class="custom-page-preset-section cp-theme-block just-list" style="padding: 0; border-radius: 12px; background: #15100d; overflow: hidden; box-shadow: var(--cp-theme-shadow-md);"><section class="nav-list no-link" style="display: flex; align-items: center; gap: 10px; padding: 14px 16px; background: linear-gradient(90deg, rgba(245, 198, 114, 0.12), transparent); border-bottom: 1px solid rgba(245, 198, 114, 0.18);"><section style="width: 3px; height: 18px; background: #f5c672; border-radius: 2px;"></section><section data-name="title0" class="title-edit title0" style="font-family: 'Songti SC', serif; font-size: 17px; font-weight: 700; color: #f5c672; letter-spacing: 2px;">主菜</section><section data-name="desc0" class="desc-edit desc0" style="font-family: Georgia, serif; font-size: 12px; font-style: italic; color: #c2995f; letter-spacing: 2px;">Main Course</section></section><section style="display: flex; flex-direction: column;"><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px dashed rgba(245, 198, 114, 0.12);"><section style="flex-shrink: 0; width: 52px; height: 52px; border-radius: 8px; background: linear-gradient(135deg, #5a2820, #a8332a); border: 1px solid rgba(245, 198, 114, 0.25); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 22px; color: rgba(245, 198, 114, 0.5);">牛</section><section style="flex: 1 1 0%; min-width: 0;"><section data-name="title1" class="title-edit title1" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: #f5edd8; letter-spacing: 1px;">黑椒菲力牛排</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 2px; font-family: Georgia, serif; font-size: 11px; font-style: italic; color: #c2995f; letter-spacing: 1px;">Filet Mignon</section></section><section data-name="btn1" class="btn-edit btn1" style="flex-shrink: 0; font-family: Georgia, serif; font-weight: 700; font-size: 17px; color: #f5c672; letter-spacing: 1px;">¥168</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px dashed rgba(245, 198, 114, 0.12);"><section style="flex-shrink: 0; width: 52px; height: 52px; border-radius: 8px; background: linear-gradient(135deg, #4a2810, #8a5020); border: 1px solid rgba(245, 198, 114, 0.25); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 22px; color: rgba(245, 198, 114, 0.5);">鲈</section><section style="flex: 1 1 0%; min-width: 0;"><section data-name="title2" class="title-edit title2" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: #f5edd8; letter-spacing: 1px;">香煎鲈鱼配时蔬</section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 2px; font-family: Georgia, serif; font-size: 11px; font-style: italic; color: #c2995f; letter-spacing: 1px;">Pan-seared Seabass</section></section><section data-name="btn2" class="btn-edit btn2" style="flex-shrink: 0; font-family: Georgia, serif; font-weight: 700; font-size: 17px; color: #f5c672; letter-spacing: 1px;">¥128</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px;"><section style="flex-shrink: 0; width: 52px; height: 52px; border-radius: 8px; background: linear-gradient(135deg, #6a3818, #b05a20); border: 1px solid rgba(245, 198, 114, 0.25); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 22px; color: rgba(245, 198, 114, 0.5);">意</section><section style="flex: 1 1 0%; min-width: 0;"><section data-name="title3" class="title-edit title3" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: #f5edd8; letter-spacing: 1px;">松露蘑菇意面</section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 2px; font-family: Georgia, serif; font-size: 11px; font-style: italic; color: #c2995f; letter-spacing: 1px;">Truffle Pasta</section></section><section data-name="btn3" class="btn-edit btn3" style="flex-shrink: 0; font-family: Georgia, serif; font-weight: 700; font-size: 17px; color: #f5c672; letter-spacing: 1px;">¥88</section></section></section></section>`;

// 18. 菜单 · 饮品分组（route-62 同版式的数据变体；每个饮品行带 nav-list）
const MENU_CATEGORY_DRINKS = `<section class="custom-page-preset-section cp-theme-block just-list" style="padding: 0; border-radius: 12px; background: #15100d; overflow: hidden; box-shadow: var(--cp-theme-shadow-md);"><section class="nav-list no-link" style="display: flex; align-items: center; gap: 10px; padding: 14px 16px; background: linear-gradient(90deg, rgba(245, 198, 114, 0.12), transparent); border-bottom: 1px solid rgba(245, 198, 114, 0.18);"><section style="width: 3px; height: 18px; background: #f5c672; border-radius: 2px;"></section><section data-name="title0" class="title-edit title0" style="font-family: 'Songti SC', serif; font-size: 17px; font-weight: 700; color: #f5c672; letter-spacing: 2px;">饮品</section><section data-name="desc0" class="desc-edit desc0" style="font-family: Georgia, serif; font-size: 12px; font-style: italic; color: #c2995f; letter-spacing: 2px;">Beverages</section></section><section style="display: flex; flex-direction: column;"><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px dashed rgba(245, 198, 114, 0.12);"><section style="flex-shrink: 0; width: 52px; height: 52px; border-radius: 8px; background: linear-gradient(135deg, #3a1f10, #6a3820); border: 1px solid rgba(245, 198, 114, 0.25); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 22px; color: rgba(245, 198, 114, 0.5);">咖</section><section style="flex: 1 1 0%; min-width: 0;"><section data-name="title1" class="title-edit title1" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: #f5edd8; letter-spacing: 1px;">手冲单品咖啡</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 2px; font-family: Georgia, serif; font-size: 11px; font-style: italic; color: #c2995f; letter-spacing: 1px;">Pour-over Coffee</section></section><section data-name="btn1" class="btn-edit btn1" style="flex-shrink: 0; font-family: Georgia, serif; font-weight: 700; font-size: 17px; color: #f5c672; letter-spacing: 1px;">¥42</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px;"><section style="flex-shrink: 0; width: 52px; height: 52px; border-radius: 8px; background: linear-gradient(135deg, #4a2828, #8a4040); border: 1px solid rgba(245, 198, 114, 0.25); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 22px; color: rgba(245, 198, 114, 0.5);">酒</section><section style="flex: 1 1 0%; min-width: 0;"><section data-name="title2" class="title-edit title2" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: #f5edd8; letter-spacing: 1px;">房酒窖臻选红酒</section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 2px; font-family: Georgia, serif; font-size: 11px; font-style: italic; color: #c2995f; letter-spacing: 1px;">House Red Wine</section></section><section data-name="btn2" class="btn-edit btn2" style="flex-shrink: 0; font-family: Georgia, serif; font-weight: 700; font-size: 17px; color: #f5c672; letter-spacing: 1px;">¥68</section></section></section></section>`;

// 18. 菜单 · 底部深黑金预定 CTA（与 route-61 的中国红 CTA 语气不同）
const MENU_CTA_RESERVE = `<section class="custom-page-preset-section cp-theme-block"><div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 12px; background: linear-gradient(135deg, #1c1410, #2a1c14); border: 1px solid rgba(245, 198, 114, 0.3); box-shadow: var(--cp-theme-shadow-md);"><section><section data-name="title1" class="title-edit title1" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: #f5c672; letter-spacing: 1px;">提前预定享 9 折</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 2px; font-size: 11px; color: rgba(245, 198, 114, 0.72); letter-spacing: 1px;">每日限前 20 桌 · 营业至 22:30</section></section><section data-name="btn1" class="btn-edit btn1 nav-list" style="flex-shrink: 0; padding: 9px 18px; border-radius: 999px; background: #f5c672; color: #2a1c14; font-size: 12px; font-weight: 700; letter-spacing: 1px;"><section>立即预定</section></section></div></section>`;

// ─── 沉浸背景 · 整屏背景图套系 ───────────────────────────────────────────────
// 2026-04 追加：参考高端移动端设计（Apple / Aesop / 小红书 KOL 主页）做的 4 款
// "整屏背景图 + 无边框炫酷标题"单页。
//
// 技术方案（2026-04-v2 重构）：
//   - 背景图不嵌在模版 HTML 里，而是写到画布 body 的 `background-image` 样式。
//     模版通过 `bodyBackgroundUrl` 字段声明默认图；应用模版时 editor 自动写入。
//   - 用户换图用工具栏「背景图」按钮 → 素材库一键换，不需要双击画布。
//
// 结构约定（所有 4 个 IMMERSIVE_ 模版统一）：
//   ┌─ 预设根 section · 透明背景（让画布 body 背景穿透）─────────────┐
//   │ <section.local-overlay>  ← 仅 Hero 首屏的可读性渐变（100vh 高）  │
//   │ <section.hero>           → 顶部 kicker + 超大标题 + 副标 + meta  │
//   │ <section.cards>          → 行业内容卡（深色玻璃拟态 · 半透明）    │
//   │ <section.cta>            → 底部 CTA                             │
//   └───────────────────────────────────────────────────────────────┘
//
// Hero 标题坚持「无 border」审美：仅通过字号、字重、行距、透明度、渐变文字与光晕
// 建立视觉层级，不使用任何 border / background 色块。

const IMMERSIVE_BG_FITNESS_URL = `https://${MATERIAL_CDN_HOST}/system/uploadmaterial/20260414/jj3.png?x-oss-process=image/format,webp,image/resize,w_750`;

// T1. 健身训练营 · 暗色能量 / 冲击字
const IMMERSIVE_FITNESS = `<section class="custom-page-preset-section cp-theme-block" style="position: relative; display: block; margin: 0; padding: 0; border-radius: 0; overflow: hidden; background: transparent; color: rgb(255, 255, 255);"><section style="position: absolute; left: 0; right: 0; top: 0; height: 100vh; z-index: 0; pointer-events: none; background: linear-gradient(180deg, rgba(8, 6, 10, 0.72) 0%, rgba(8, 6, 10, 0.28) 28%, rgba(8, 6, 10, 0.55) 62%, rgba(8, 6, 10, 0.92) 100%);"></section><section style="position: absolute; right: -80px; top: 120px; width: 280px; height: 280px; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--cp-theme-primary) 55%, transparent), transparent 70%); filter: blur(40px); z-index: 0; pointer-events: none;"></section><section style="position: relative; z-index: 1; padding: 72px 24px 38px; min-height: 100vh; display: flex; flex-direction: column;"><section data-name="btn1" class="btn-edit btn1" style="font-family: 'Inter', 'SF Pro Display', system-ui, sans-serif; font-size: 11px; letter-spacing: 6px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); text-transform: uppercase;">— FITNESS · NO.03 —</section><section data-name="title1" class="title-edit title1" style="margin-top: 22px; font-family: 'Songti SC', 'STHeiti', Georgia, serif; font-size: 62px; line-height: 66px; font-weight: 900; color: rgb(255, 255, 255); letter-spacing: -3px;">燃烧吧<br>你值得更强</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 22px; font-size: 15px; line-height: 28px; color: rgba(255, 255, 255, 0.86); max-width: 320px; letter-spacing: 0.5px;">每周 5 次深度训练 · 私教 1v1 跟练 · 运动康复同步覆盖，把每次出汗都变成看得见的进步。</section><section style="margin-top: auto; padding-top: 80px; display: flex; align-items: center; gap: 0;"><section style="display: flex; flex-direction: column; gap: 4px; flex: 1 1 0%;"><section style="font-family: 'Inter', sans-serif; font-size: 26px; font-weight: 800; color: rgb(255, 255, 255); letter-spacing: -1px;">12</section><section style="font-size: 11px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.56); text-transform: uppercase;">课程</section></section><section style="width: 1px; height: 32px; background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.2), transparent);"></section><section style="display: flex; flex-direction: column; gap: 4px; flex: 1 1 0%; padding-left: 22px;"><section style="font-family: 'Inter', sans-serif; font-size: 26px; font-weight: 800; color: rgb(255, 255, 255); letter-spacing: -1px;">8</section><section style="font-size: 11px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.56); text-transform: uppercase;">教练</section></section><section style="width: 1px; height: 32px; background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.2), transparent);"></section><section style="display: flex; flex-direction: column; gap: 4px; flex: 1 1 0%; padding-left: 22px;"><section style="font-family: 'Inter', sans-serif; font-size: 26px; font-weight: 800; color: rgb(255, 255, 255); letter-spacing: -1px;">1.2k</section><section style="font-size: 11px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.56); text-transform: uppercase;">学员</section></section></section><section style="margin-top: 22px; display: flex; align-items: center; gap: 10px; color: rgba(255, 255, 255, 0.48); font-size: 10px; letter-spacing: 4px;"><section style="width: 24px; height: 1px; background: rgba(255, 255, 255, 0.4);"></section><section>SCROLL TO EXPLORE</section></section></section><section style="position: relative; z-index: 1; padding: 48px 20px 20px;"><section style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 18px;"><section data-name="title2" class="title-edit title2" style="font-family: 'Songti SC', serif; font-size: 24px; font-weight: 800; color: rgb(255, 255, 255); letter-spacing: -0.5px;">核心课程</section><section data-name="desc2" class="desc-edit desc2" style="font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48); text-transform: uppercase;">PROGRAMS · 03</section></section><section style="display: flex; flex-direction: column; gap: 10px;"><section class="nav-list" style="display: flex; align-items: center; gap: 14px; padding: 16px 16px; border-radius: 14px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);"><section style="flex-shrink: 0; width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 85%, white), color-mix(in srgb, var(--cp-theme-primary) 55%, black)); display: flex; align-items: center; justify-content: center; font-family: 'Inter', sans-serif; font-size: 16px; font-weight: 900; color: rgb(255, 255, 255);">01</section><section style="flex: 1 1 0%;"><section data-name="title3" class="title-edit title3" style="font-size: 16px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">力量训练 · Strength</section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 2px; font-size: 12px; color: rgba(255, 255, 255, 0.6); letter-spacing: 0.3px;">杠铃 · 哑铃 · 自由重量 · 每周 3 练</section></section><section data-name="btn2" class="btn-edit btn2" style="flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 1px;">→</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 14px; padding: 16px 16px; border-radius: 14px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);"><section style="flex-shrink: 0; width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 85%, white), color-mix(in srgb, var(--cp-theme-primary) 55%, black)); display: flex; align-items: center; justify-content: center; font-family: 'Inter', sans-serif; font-size: 16px; font-weight: 900; color: rgb(255, 255, 255);">02</section><section style="flex: 1 1 0%;"><section data-name="title4" class="title-edit title4" style="font-size: 16px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">燃脂有氧 · HIIT</section><section data-name="desc4" class="desc-edit desc4" style="margin-top: 2px; font-size: 12px; color: rgba(255, 255, 255, 0.6); letter-spacing: 0.3px;">战绳 · 壶铃 · 循环训练 · 30min 爆汗</section></section><section data-name="btn3" class="btn-edit btn3" style="flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 1px;">→</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 14px; padding: 16px 16px; border-radius: 14px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);"><section style="flex-shrink: 0; width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 85%, white), color-mix(in srgb, var(--cp-theme-primary) 55%, black)); display: flex; align-items: center; justify-content: center; font-family: 'Inter', sans-serif; font-size: 16px; font-weight: 900; color: rgb(255, 255, 255);">03</section><section style="flex: 1 1 0%;"><section data-name="title5" class="title-edit title5" style="font-size: 16px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">功能康复 · Recovery</section><section data-name="desc5" class="desc-edit desc5" style="margin-top: 2px; font-size: 12px; color: rgba(255, 255, 255, 0.6); letter-spacing: 0.3px;">筋膜松解 · 体态调整 · 1 对 1 指导</section></section><section data-name="btn4" class="btn-edit btn4" style="flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 1px;">→</section></section></section></section><section style="position: relative; z-index: 1; padding: 32px 20px 20px;"><section style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 14px;"><section data-name="title6" class="title-edit title6" style="font-family: 'Songti SC', serif; font-size: 24px; font-weight: 800; color: rgb(255, 255, 255); letter-spacing: -0.5px;">本周训练表</section><section data-name="desc6" class="desc-edit desc6" style="font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48); text-transform: uppercase;">THIS WEEK</section></section><section style="display: flex; flex-direction: column; gap: 2px; padding: 18px 16px; border-radius: 14px; background: rgba(0, 0, 0, 0.32); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);"><section style="display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 14px; padding: 10px 0;"><section style="font-family: 'Inter', sans-serif; font-size: 12px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; letter-spacing: 2px;">MON 20:00</section><section data-name="title7" class="title-edit title7" style="font-size: 14px; color: rgb(255, 255, 255); font-weight: 600;">下肢力量 · 深蹲日</section><section data-name="btn5" class="btn-edit btn5" style="font-size: 11px; color: rgba(255, 255, 255, 0.6); letter-spacing: 1px;">仅 2 席</section></section><section style="display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, 0.06);"><section style="font-family: 'Inter', sans-serif; font-size: 12px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; letter-spacing: 2px;">WED 19:30</section><section data-name="title8" class="title-edit title8" style="font-size: 14px; color: rgb(255, 255, 255); font-weight: 600;">推胸+背部 · 上肢</section><section data-name="btn6" class="btn-edit btn6" style="font-size: 11px; color: rgba(255, 255, 255, 0.6); letter-spacing: 1px;">4 席</section></section><section style="display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, 0.06);"><section style="font-family: 'Inter', sans-serif; font-size: 12px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; letter-spacing: 2px;">FRI 20:30</section><section data-name="title9" class="title-edit title9" style="font-size: 14px; color: rgb(255, 255, 255); font-weight: 600;">HIIT · 燃脂循环</section><section data-name="btn7" class="btn-edit btn7" style="font-size: 11px; color: rgba(255, 255, 255, 0.6); letter-spacing: 1px;">6 席</section></section><section style="display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, 0.06);"><section style="font-family: 'Inter', sans-serif; font-size: 12px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; letter-spacing: 2px;">SAT 10:00</section><section data-name="title10" class="title-edit title10" style="font-size: 14px; color: rgb(255, 255, 255); font-weight: 600;">体态矫正 · 1v1</section><section data-name="btn8" class="btn-edit btn8" style="font-size: 11px; color: rgba(255, 255, 255, 0.6); letter-spacing: 1px;">1 席</section></section></section></section><section style="position: relative; z-index: 1; padding: 36px 20px 68px;"><section class="nav-list" style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 22px; border-radius: 999px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 100%, white), color-mix(in srgb, var(--cp-theme-primary) 60%, black)); box-shadow: 0 14px 34px -12px color-mix(in srgb, var(--cp-theme-primary) 65%, transparent);"><section style="display: flex; flex-direction: column; gap: 2px;"><section data-name="title11" class="title-edit title11" style="font-size: 16px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">立即解锁本月课表</section><section data-name="desc7" class="desc-edit desc7" style="font-size: 11px; color: rgba(255, 255, 255, 0.82); letter-spacing: 0.5px;">首节免费体验 · 48 小时无忧退</section></section><section data-name="btn9" class="btn-edit btn9" style="flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 999px; background: rgba(255, 255, 255, 0.98); color: color-mix(in srgb, var(--cp-theme-primary) 75%, black); font-size: 13px; font-weight: 800; letter-spacing: 0.5px;"><section>Get Started</section><section style="width: 5px; height: 5px; border-top: 1.5px solid currentColor; border-right: 1.5px solid currentColor; transform: rotate(45deg);"></section></section></section></section></section>`;

// T2. 民宿 · 精品客栈（暖调金光 / 衬线编辑体）
const IMMERSIVE_HOMESTAY = `<section class="custom-page-preset-section cp-theme-block" style="position: relative; display: block; margin: 0; padding: 0; border-radius: 0; overflow: hidden; background: transparent; color: rgb(255, 255, 255);"><section style="position: absolute; left: 0; right: 0; top: 0; height: 100vh; z-index: 0; pointer-events: none; background: linear-gradient(180deg, rgba(28, 19, 8, 0.55) 0%, rgba(28, 19, 8, 0.15) 32%, rgba(28, 19, 8, 0.48) 65%, rgba(28, 19, 8, 0.92) 100%);"></section><section style="position: relative; z-index: 1; padding: 80px 26px 44px; min-height: 100vh; display: flex; flex-direction: column;"><section style="display: flex; align-items: center; gap: 12px;"><section style="width: 28px; height: 1px; background: rgba(245, 215, 140, 0.7);"></section><section data-name="btn1" class="btn-edit btn1" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 12px; letter-spacing: 7px; font-weight: 400; color: rgb(245, 215, 140); text-transform: uppercase; font-style: italic;">Stay · Tea House</section></section><section data-name="title1" class="title-edit title1" style="margin-top: 24px; font-family: 'Songti SC', 'STHeiti', Georgia, serif; font-size: 56px; line-height: 70px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 6px;">把日子<br>住成风景</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 22px; font-family: 'Songti SC', serif; font-size: 14px; line-height: 28px; color: rgba(255, 255, 255, 0.82); max-width: 320px; letter-spacing: 3px;">藏在古城深巷的庭院民宿，六间房、六种性格。住一次是旅行，住久了是生活。</section><section style="margin-top: auto; padding-top: 100px; display: flex; align-items: flex-end; gap: 28px;"><section style="flex: 1 1 0%;"><section data-name="title2" class="title-edit title2" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 13px; letter-spacing: 3px; color: rgba(245, 215, 140, 0.82); font-style: italic;">Since 2018</section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 4px; font-family: 'Songti SC', serif; font-size: 12px; line-height: 20px; color: rgba(255, 255, 255, 0.64); letter-spacing: 2px;">6 间房 · 24H 管家 · 四季下午茶</section></section><section data-name="btn2" class="btn-edit btn2" style="display: inline-flex; align-items: center; gap: 8px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 12px; letter-spacing: 4px; color: rgb(245, 215, 140); font-style: italic; white-space: nowrap;"><section>SCROLL</section><section style="width: 22px; height: 1px; background: rgba(245, 215, 140, 0.7);"></section></section></section></section><section style="position: relative; z-index: 1; padding: 48px 22px 20px;"><section style="text-align: center; margin-bottom: 22px;"><section data-name="title3" class="title-edit title3" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 11px; letter-spacing: 7px; color: rgba(245, 215, 140, 0.72); text-transform: uppercase; font-style: italic;">Our Rooms</section><section data-name="title4" class="title-edit title4" style="margin-top: 6px; font-family: 'Songti SC', serif; font-size: 26px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 5px;">六间房 · 六个故事</section></section><section style="display: flex; flex-direction: column; gap: 12px;"><section class="nav-list" style="display: flex; gap: 14px; padding: 16px 16px; border-radius: 14px; background: rgba(255, 255, 255, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section style="flex-shrink: 0; width: 72px; height: 72px; border-radius: 10px; background: linear-gradient(135deg, #8a6a3a, #5a3a18); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 30px; color: rgba(245, 215, 140, 0.92);">竹</section><section style="flex: 1 1 0%;"><section style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px;"><section data-name="title5" class="title-edit title5" style="font-family: 'Songti SC', serif; font-size: 17px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 3px;">听竹</section><section data-name="btn3" class="btn-edit btn3" style="font-family: 'Cormorant Garamond', serif; font-size: 13px; font-weight: 600; color: rgb(245, 215, 140); font-style: italic;">¥ 688 / 晚</section></section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 4px; font-family: 'Songti SC', serif; font-size: 12px; line-height: 20px; color: rgba(255, 255, 255, 0.66); letter-spacing: 1px;">窗外半壁翠竹 · 1.8m 大床 · 独立庭院</section></section></section><section class="nav-list" style="display: flex; gap: 14px; padding: 16px 16px; border-radius: 14px; background: rgba(255, 255, 255, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section style="flex-shrink: 0; width: 72px; height: 72px; border-radius: 10px; background: linear-gradient(135deg, #6a5238, #3a2a15); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 30px; color: rgba(245, 215, 140, 0.92);">月</section><section style="flex: 1 1 0%;"><section style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px;"><section data-name="title6" class="title-edit title6" style="font-family: 'Songti SC', serif; font-size: 17px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 3px;">望月</section><section data-name="btn4" class="btn-edit btn4" style="font-family: 'Cormorant Garamond', serif; font-size: 13px; font-weight: 600; color: rgb(245, 215, 140); font-style: italic;">¥ 888 / 晚</section></section><section data-name="desc4" class="desc-edit desc4" style="margin-top: 4px; font-family: 'Songti SC', serif; font-size: 12px; line-height: 20px; color: rgba(255, 255, 255, 0.66); letter-spacing: 1px;">阁楼天窗赏月 · 观景阳台 · 可加 1 床</section></section></section><section class="nav-list" style="display: flex; gap: 14px; padding: 16px 16px; border-radius: 14px; background: rgba(255, 255, 255, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section style="flex-shrink: 0; width: 72px; height: 72px; border-radius: 10px; background: linear-gradient(135deg, #7a4a28, #3a1a08); display: flex; align-items: center; justify-content: center; font-family: 'Songti SC', serif; font-size: 30px; color: rgba(245, 215, 140, 0.92);">茶</section><section style="flex: 1 1 0%;"><section style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px;"><section data-name="title7" class="title-edit title7" style="font-family: 'Songti SC', serif; font-size: 17px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 3px;">煮茶</section><section data-name="btn5" class="btn-edit btn5" style="font-family: 'Cormorant Garamond', serif; font-size: 13px; font-weight: 600; color: rgb(245, 215, 140); font-style: italic;">¥ 1,288 / 晚</section></section><section data-name="desc5" class="desc-edit desc5" style="margin-top: 4px; font-family: 'Songti SC', serif; font-size: 12px; line-height: 20px; color: rgba(255, 255, 255, 0.66); letter-spacing: 1px;">整套两居 · 可煮茶会友 · 适合家庭出行</section></section></section></section></section><section style="position: relative; z-index: 1; padding: 32px 22px 20px;"><section style="text-align: center; margin-bottom: 18px;"><section data-name="title8" class="title-edit title8" style="font-family: 'Cormorant Garamond', serif; font-size: 11px; letter-spacing: 7px; color: rgba(245, 215, 140, 0.72); text-transform: uppercase; font-style: italic;">Around</section><section data-name="title9" class="title-edit title9" style="margin-top: 6px; font-family: 'Songti SC', serif; font-size: 22px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 4px;">步行 5 分钟圈</section></section><section style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;"><section style="padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section data-name="title10" class="title-edit title10" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">南门古巷</section><section data-name="desc6" class="desc-edit desc6" style="margin-top: 4px; font-size: 11px; color: rgba(245, 215, 140, 0.78); letter-spacing: 1px;">步行 3 min · 摄影胜地</section></section><section style="padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section data-name="title11" class="title-edit title11" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">青石老茶馆</section><section data-name="desc7" class="desc-edit desc7" style="margin-top: 4px; font-size: 11px; color: rgba(245, 215, 140, 0.78); letter-spacing: 1px;">步行 4 min · 手工茶</section></section><section style="padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section data-name="title12" class="title-edit title12" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">江畔晨跑</section><section data-name="desc8" class="desc-edit desc8" style="margin-top: 4px; font-size: 11px; color: rgba(245, 215, 140, 0.78); letter-spacing: 1px;">步行 6 min · 清晨最美</section></section><section style="padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section data-name="title13" class="title-edit title13" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">黄昏餐酒馆</section><section data-name="desc9" class="desc-edit desc9" style="margin-top: 4px; font-size: 11px; color: rgba(245, 215, 140, 0.78); letter-spacing: 1px;">步行 5 min · 晚餐小酌</section></section></section></section><section style="position: relative; z-index: 1; padding: 36px 22px 68px;"><section class="nav-list" style="display: flex; align-items: center; gap: 14px; padding: 4px 4px 4px 22px; border-radius: 999px; background: rgba(255, 255, 255, 0.1); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);"><section style="flex: 1 1 0%;"><section data-name="title14" class="title-edit title14" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">查看空房日历</section><section data-name="desc10" class="desc-edit desc10" style="margin-top: 2px; font-family: 'Cormorant Garamond', serif; font-size: 11px; color: rgba(245, 215, 140, 0.76); letter-spacing: 2px; font-style: italic;">Check availability</section></section><section data-name="btn6" class="btn-edit btn6" style="flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: 50px; height: 50px; border-radius: 50%; background: rgb(245, 215, 140); color: #2a1c08; font-family: Georgia, serif; font-size: 20px; font-weight: 700;">→</section></section></section></section>`;

// T3. 婚礼邀请函 · 柔粉银 / 古典衬线（信息采集类）
const IMMERSIVE_WEDDING = `<section class="custom-page-preset-section cp-theme-block" style="position: relative; display: block; margin: 0; padding: 0; border-radius: 0; overflow: hidden; background: transparent; color: rgb(255, 255, 255);"><section style="position: absolute; left: 0; right: 0; top: 0; height: 100vh; z-index: 0; pointer-events: none; background: linear-gradient(180deg, rgba(26, 15, 20, 0.52) 0%, rgba(26, 15, 20, 0.12) 30%, rgba(26, 15, 20, 0.55) 70%, rgba(26, 15, 20, 0.94) 100%);"></section><section style="position: relative; z-index: 1; padding: 78px 28px 44px; min-height: 100vh; display: flex; flex-direction: column; align-items: center; text-align: center;"><section data-name="btn1" class="btn-edit btn1" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 11px; letter-spacing: 8px; color: rgba(255, 225, 230, 0.88); text-transform: uppercase; font-style: italic;">Invitation · 2026 · Oct</section><section style="margin-top: 34px; display: flex; flex-direction: column; align-items: center; gap: 6px;"><section data-name="title1" class="title-edit title1" style="font-family: 'Cormorant Garamond', 'Playfair Display', Georgia, serif; font-size: 64px; line-height: 1; font-weight: 500; color: rgb(255, 255, 255); letter-spacing: -1px; font-style: italic;">Wei</section><section data-name="desc1" class="desc-edit desc1" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 26px; line-height: 1; color: rgba(255, 225, 230, 0.88); font-style: italic; letter-spacing: 4px;">&amp;</section><section data-name="title2" class="title-edit title2" style="font-family: 'Cormorant Garamond', 'Playfair Display', Georgia, serif; font-size: 64px; line-height: 1; font-weight: 500; color: rgb(255, 255, 255); letter-spacing: -1px; font-style: italic;">Chen</section></section><section style="margin-top: 30px; display: flex; align-items: center; gap: 12px;"><section style="width: 36px; height: 1px; background: rgba(255, 225, 230, 0.6);"></section><section data-name="desc2" class="desc-edit desc2" style="font-family: 'Songti SC', serif; font-size: 12px; color: rgba(255, 225, 230, 0.82); letter-spacing: 6px;">诚邀挚友莅临 · 共享此刻</section><section style="width: 36px; height: 1px; background: rgba(255, 225, 230, 0.6);"></section></section><section style="margin-top: 44px; display: flex; align-items: flex-start; gap: 22px;"><section style="text-align: center;"><section data-name="title3" class="title-edit title3" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 10px; letter-spacing: 4px; color: rgba(255, 225, 230, 0.72); text-transform: uppercase; font-style: italic;">Saturday</section><section data-name="title4" class="title-edit title4" style="margin-top: 6px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 56px; line-height: 1; font-weight: 300; color: rgb(255, 255, 255); font-style: italic;">10</section></section><section style="text-align: center;"><section data-name="title5" class="title-edit title5" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 10px; letter-spacing: 4px; color: rgba(255, 225, 230, 0.72); text-transform: uppercase; font-style: italic;">Month</section><section data-name="title6" class="title-edit title6" style="margin-top: 6px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 56px; line-height: 1; font-weight: 300; color: rgb(255, 255, 255); font-style: italic;">18</section></section><section style="text-align: center;"><section data-name="title7" class="title-edit title7" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 10px; letter-spacing: 4px; color: rgba(255, 225, 230, 0.72); text-transform: uppercase; font-style: italic;">Year</section><section data-name="title8" class="title-edit title8" style="margin-top: 6px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 56px; line-height: 1; font-weight: 300; color: rgb(255, 255, 255); font-style: italic;">26</section></section></section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 28px; font-family: 'Songti SC', serif; font-size: 13px; line-height: 24px; color: rgba(255, 225, 230, 0.88); letter-spacing: 3px;">上海外滩三号 · 17:30 入场 · 18:30 仪式</section></section><section style="position: relative; z-index: 1; padding: 40px 24px 20px;"><section style="text-align: center; margin-bottom: 22px;"><section data-name="title9" class="title-edit title9" style="font-family: 'Cormorant Garamond', serif; font-size: 11px; letter-spacing: 7px; color: rgba(255, 225, 230, 0.72); text-transform: uppercase; font-style: italic;">Schedule</section><section data-name="title10" class="title-edit title10" style="margin-top: 6px; font-family: 'Songti SC', serif; font-size: 22px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 4px;">当日流程</section></section><section style="padding: 22px 22px; border-radius: 18px; background: rgba(255, 255, 255, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section style="display: grid; grid-template-columns: 72px 1fr; gap: 14px; padding: 10px 0;"><section data-name="btn2" class="btn-edit btn2" style="font-family: 'Cormorant Garamond', serif; font-size: 16px; font-weight: 600; color: rgb(255, 225, 230); font-style: italic; letter-spacing: 1px;">17:30</section><section><section data-name="title11" class="title-edit title11" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">签到 · 迎宾酒会</section><section data-name="desc4" class="desc-edit desc4" style="margin-top: 2px; font-size: 11px; color: rgba(255, 225, 230, 0.64);">一楼大堂 · 签到墙合影</section></section></section><section style="display: grid; grid-template-columns: 72px 1fr; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, 0.08);"><section data-name="btn3" class="btn-edit btn3" style="font-family: 'Cormorant Garamond', serif; font-size: 16px; font-weight: 600; color: rgb(255, 225, 230); font-style: italic; letter-spacing: 1px;">18:30</section><section><section data-name="title12" class="title-edit title12" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">神圣的婚礼仪式</section><section data-name="desc5" class="desc-edit desc5" style="margin-top: 2px; font-size: 11px; color: rgba(255, 225, 230, 0.64);">主厅 · 请各位准时入席</section></section></section><section style="display: grid; grid-template-columns: 72px 1fr; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, 0.08);"><section data-name="btn4" class="btn-edit btn4" style="font-family: 'Cormorant Garamond', serif; font-size: 16px; font-weight: 600; color: rgb(255, 225, 230); font-style: italic; letter-spacing: 1px;">19:20</section><section><section data-name="title13" class="title-edit title13" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">晚宴 · 共饮一杯</section><section data-name="desc6" class="desc-edit desc6" style="margin-top: 2px; font-size: 11px; color: rgba(255, 225, 230, 0.64);">主厅 · 十二道精选菜式</section></section></section><section style="display: grid; grid-template-columns: 72px 1fr; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, 0.08);"><section data-name="btn5" class="btn-edit btn5" style="font-family: 'Cormorant Garamond', serif; font-size: 16px; font-weight: 600; color: rgb(255, 225, 230); font-style: italic; letter-spacing: 1px;">21:00</section><section><section data-name="title14" class="title-edit title14" style="font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">游戏互动 · 送别</section><section data-name="desc7" class="desc-edit desc7" style="margin-top: 2px; font-size: 11px; color: rgba(255, 225, 230, 0.64);">游戏环节 · 伴手礼</section></section></section></section></section><section style="position: relative; z-index: 1; padding: 28px 24px 20px;"><section style="padding: 22px 22px; border-radius: 18px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);"><section style="display: flex; align-items: center; gap: 14px;"><section style="flex-shrink: 0; width: 46px; height: 46px; border-radius: 50%; border: 1px solid rgba(255, 225, 230, 0.4); display: flex; align-items: center; justify-content: center; font-family: 'Cormorant Garamond', serif; font-size: 20px; color: rgb(255, 225, 230); font-style: italic;">⚑</section><section style="flex: 1 1 0%;"><section data-name="title15" class="title-edit title15" style="font-family: 'Songti SC', serif; font-size: 15px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 2px;">上海外滩三号宴会厅</section><section data-name="desc8" class="desc-edit desc8" style="margin-top: 2px; font-size: 11px; color: rgba(255, 225, 230, 0.68); letter-spacing: 1px;">中山东一路 3 号 · 7F</section></section></section><section style="margin-top: 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;"><section style="padding: 10px 12px; border-radius: 10px; background: rgba(255, 255, 255, 0.05);"><section data-name="title16" class="title-edit title16" style="font-size: 11px; color: rgba(255, 225, 230, 0.64); letter-spacing: 2px;">PARKING</section><section data-name="desc9" class="desc-edit desc9" style="margin-top: 2px; font-family: 'Songti SC', serif; font-size: 12px; color: rgb(255, 255, 255); letter-spacing: 1px;">地下车库免费</section></section><section style="padding: 10px 12px; border-radius: 10px; background: rgba(255, 255, 255, 0.05);"><section data-name="title17" class="title-edit title17" style="font-size: 11px; color: rgba(255, 225, 230, 0.64); letter-spacing: 2px;">METRO</section><section data-name="desc10" class="desc-edit desc10" style="margin-top: 2px; font-family: 'Songti SC', serif; font-size: 12px; color: rgb(255, 255, 255); letter-spacing: 1px;">10 号线豫园</section></section></section></section></section><section style="position: relative; z-index: 1; padding: 34px 24px 80px;"><section style="text-align: center; margin-bottom: 16px;"><section data-name="title18" class="title-edit title18" style="font-family: 'Cormorant Garamond', serif; font-size: 11px; letter-spacing: 7px; color: rgba(255, 225, 230, 0.72); text-transform: uppercase; font-style: italic;">Your Presence</section><section data-name="desc11" class="desc-edit desc11" style="margin-top: 6px; font-family: 'Songti SC', serif; font-size: 13px; color: rgba(255, 255, 255, 0.86); letter-spacing: 3px;">是我们今天最好的礼物</section></section><section style="display: flex; gap: 12px; justify-content: center;"><section data-name="btn6" class="btn-edit btn6 nav-list" style="flex: 1 1 0%; padding: 16px 0; text-align: center; border-radius: 999px; background: rgb(255, 225, 230); color: #4a1a28; font-family: 'Songti SC', serif; font-size: 14px; font-weight: 700; letter-spacing: 4px; box-shadow: 0 12px 26px -12px rgba(255, 200, 212, 0.7);"><section>我会出席</section></section><section data-name="btn7" class="btn-edit btn7 nav-list" style="flex: 1 1 0%; padding: 16px 0; text-align: center; border-radius: 999px; background: rgba(255, 255, 255, 0.08); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); color: rgba(255, 225, 230, 0.88); font-family: 'Songti SC', serif; font-size: 14px; letter-spacing: 4px;"><section>抱歉缺席</section></section></section></section></section>`;

// T4. 潮牌发售 · 紫夜 / 霓虹边 + 单色冲击字（限时转化类）
const IMMERSIVE_FASHION = `<section class="custom-page-preset-section cp-theme-block" style="position: relative; display: block; margin: 0; padding: 0; border-radius: 0; overflow: hidden; background: transparent; color: rgb(255, 255, 255);"><section style="position: absolute; left: 0; right: 0; top: 0; height: 100vh; z-index: 0; pointer-events: none; background: linear-gradient(180deg, rgba(7, 6, 12, 0.58) 0%, rgba(7, 6, 12, 0.2) 25%, rgba(7, 6, 12, 0.62) 68%, rgba(7, 6, 12, 0.96) 100%);"></section><section style="position: absolute; left: -60px; top: 180px; width: 280px; height: 280px; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--cp-theme-primary) 65%, transparent), transparent 72%); filter: blur(50px); z-index: 0; pointer-events: none;"></section><section style="position: relative; z-index: 1; padding: 72px 22px 40px; min-height: 100vh; display: flex; flex-direction: column;"><section style="display: flex; align-items: center; justify-content: space-between; gap: 12px;"><section data-name="btn1" class="btn-edit btn1" style="font-family: 'JetBrains Mono', 'SF Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 4px; color: color-mix(in srgb, var(--cp-theme-primary) 95%, white); font-weight: 700;">[ INK ] / DROP_03</section><section data-name="desc1" class="desc-edit desc1" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">2026 · SS</section></section><section data-name="title1" class="title-edit title1" style="margin-top: 38px; font-family: 'Inter', 'SF Pro Display', system-ui, sans-serif; font-size: 92px; line-height: 82px; font-weight: 900; color: rgb(255, 255, 255); letter-spacing: -6px;">INK<br>NOIR.</section><section data-name="desc2" class="desc-edit desc2" style="margin-top: 22px; font-size: 14px; line-height: 24px; color: rgba(255, 255, 255, 0.72); max-width: 300px; letter-spacing: 0.5px;">限量 200 件 · 5.21 Fri 20:00 发售 · 胶囊系列「黑墨」独立编号发售</section><section style="margin-top: 30px; display: flex; gap: 10px;"><section style="flex: 1 1 0%; text-align: center; padding: 16px 0; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section data-name="btn2" class="btn-edit btn2" style="font-family: 'Inter', sans-serif; font-size: 32px; font-weight: 900; color: rgb(255, 255, 255); line-height: 1; letter-spacing: -2px;">02</section><section data-name="desc3" class="desc-edit desc3" style="margin-top: 6px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">DAYS</section></section><section style="flex: 1 1 0%; text-align: center; padding: 16px 0; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section data-name="btn3" class="btn-edit btn3" style="font-family: 'Inter', sans-serif; font-size: 32px; font-weight: 900; color: rgb(255, 255, 255); line-height: 1; letter-spacing: -2px;">14</section><section data-name="desc4" class="desc-edit desc4" style="margin-top: 6px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">HOURS</section></section><section style="flex: 1 1 0%; text-align: center; padding: 16px 0; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section data-name="btn4" class="btn-edit btn4" style="font-family: 'Inter', sans-serif; font-size: 32px; font-weight: 900; color: rgb(255, 255, 255); line-height: 1; letter-spacing: -2px;">33</section><section data-name="desc5" class="desc-edit desc5" style="margin-top: 6px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">MINS</section></section><section style="flex: 1 1 0%; text-align: center; padding: 16px 0; border-radius: 12px; background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);"><section data-name="btn5" class="btn-edit btn5" style="font-family: 'Inter', sans-serif; font-size: 32px; font-weight: 900; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); line-height: 1; letter-spacing: -2px;">22</section><section data-name="desc6" class="desc-edit desc6" style="margin-top: 6px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">SECS</section></section></section><section style="margin-top: auto; padding-top: 44px; display: flex; align-items: center; gap: 10px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.42);"><section style="width: 20px; height: 1px; background: rgba(255, 255, 255, 0.32);"></section><section>// SCROLL</section></section></section><section style="position: relative; z-index: 1; padding: 48px 20px 20px;"><section style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 16px;"><section data-name="title2" class="title-edit title2" style="font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 900; color: rgb(255, 255, 255); letter-spacing: -1px; text-transform: uppercase;">The Drop</section><section data-name="desc7" class="desc-edit desc7" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">04 ITEMS</section></section><section style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;"><section style="padding: 0; border-radius: 14px; background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02)); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); overflow: hidden;"><section class="link-img-box" style="width: 100%; aspect-ratio: 1 / 1; overflow: hidden; background: linear-gradient(135deg, #1a1625, #0a0810);"><img src="https://static.kingswayvideo.com/system/uploadmaterial/20260414/rename10.png?x-oss-process=image/format,webp,image/resize,w_750" alt="" style="width: 100%; height: 100%; display: block; object-fit: cover;"></section><section style="padding: 12px 12px 14px;"><section data-name="title3" class="title-edit title3" style="font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.3px;">Heavyweight Tee</section><section style="margin-top: 4px; display: flex; align-items: center; justify-content: space-between;"><section data-name="btn6" class="btn-edit btn6" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 0.5px;">¥ 598</section><section data-name="desc8" class="desc-edit desc8" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.46);">M · L · XL</section></section></section></section><section style="padding: 0; border-radius: 14px; background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02)); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); overflow: hidden;"><section class="link-img-box" style="width: 100%; aspect-ratio: 1 / 1; overflow: hidden; background: linear-gradient(135deg, #251832, #120812);"><img src="https://static.kingswayvideo.com/system/uploadmaterial/20260414/rename8.png?x-oss-process=image/format,webp,image/resize,w_750" alt="" style="width: 100%; height: 100%; display: block; object-fit: cover;"></section><section style="padding: 12px 12px 14px;"><section data-name="title4" class="title-edit title4" style="font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.3px;">Oversized Hoodie</section><section style="margin-top: 4px; display: flex; align-items: center; justify-content: space-between;"><section data-name="btn7" class="btn-edit btn7" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 0.5px;">¥ 1,288</section><section data-name="desc9" class="desc-edit desc9" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.46);">S - XL</section></section></section></section><section style="padding: 0; border-radius: 14px; background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02)); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); overflow: hidden;"><section class="link-img-box" style="width: 100%; aspect-ratio: 1 / 1; overflow: hidden; background: linear-gradient(135deg, #1d1525, #080410);"><img src="https://static.kingswayvideo.com/system/uploadmaterial/20260414/rename15.png?x-oss-process=image/format,webp,image/resize,w_750" alt="" style="width: 100%; height: 100%; display: block; object-fit: cover;"></section><section style="padding: 12px 12px 14px;"><section data-name="title5" class="title-edit title5" style="font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.3px;">Wide Leg Trouser</section><section style="margin-top: 4px; display: flex; align-items: center; justify-content: space-between;"><section data-name="btn8" class="btn-edit btn8" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 0.5px;">¥ 988</section><section data-name="desc10" class="desc-edit desc10" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.46);">28 - 34</section></section></section></section><section style="padding: 0; border-radius: 14px; background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02)); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); overflow: hidden;"><section class="link-img-box" style="width: 100%; aspect-ratio: 1 / 1; overflow: hidden; background: linear-gradient(135deg, #2a1a28, #110612);"><img src="https://static.kingswayvideo.com/system/uploadmaterial/20260414/rename21.png?x-oss-process=image/format,webp,image/resize,w_750" alt="" style="width: 100%; height: 100%; display: block; object-fit: cover;"></section><section style="padding: 12px 12px 14px;"><section data-name="title6" class="title-edit title6" style="font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.3px;">Cap &amp; Tote Set</section><section style="margin-top: 4px; display: flex; align-items: center; justify-content: space-between;"><section data-name="btn9" class="btn-edit btn9" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); letter-spacing: 0.5px;">¥ 388</section><section data-name="desc11" class="desc-edit desc11" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 9px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.46);">BUNDLE</section></section></section></section></section></section><section style="position: relative; z-index: 1; padding: 32px 20px 20px;"><section style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 14px;"><section data-name="title7" class="title-edit title7" style="font-family: 'Inter', sans-serif; font-size: 22px; font-weight: 900; color: rgb(255, 255, 255); letter-spacing: -1px; text-transform: uppercase;">Store List</section><section data-name="desc12" class="desc-edit desc12" style="font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 3px; color: rgba(255, 255, 255, 0.48);">03 CITIES</section></section><section style="display: flex; flex-direction: column; gap: 8px;"><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section style="flex-shrink: 0; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 2px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; width: 48px;">01 /</section><section style="flex: 1 1 0%;"><section data-name="title8" class="title-edit title8" style="font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">SHANGHAI · 新天地旗舰店</section><section data-name="desc13" class="desc-edit desc13" style="margin-top: 2px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 1px; color: rgba(255, 255, 255, 0.52);">兴业路 123 号 · 10:00 - 22:00</section></section><section data-name="btn10" class="btn-edit btn10" style="flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 14px; color: rgba(255, 255, 255, 0.68);">→</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section style="flex-shrink: 0; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 2px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; width: 48px;">02 /</section><section style="flex: 1 1 0%;"><section data-name="title9" class="title-edit title9" style="font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">CHENGDU · 远洋太古里</section><section data-name="desc14" class="desc-edit desc14" style="margin-top: 2px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 1px; color: rgba(255, 255, 255, 0.52);">纱帽街 8 号 · 10:00 - 22:00</section></section><section data-name="btn11" class="btn-edit btn11" style="flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 14px; color: rgba(255, 255, 255, 0.68);">→</section></section><section class="nav-list" style="display: flex; align-items: center; gap: 12px; padding: 14px 14px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);"><section style="flex-shrink: 0; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 2px; color: color-mix(in srgb, var(--cp-theme-primary) 90%, white); font-weight: 700; width: 48px;">03 /</section><section style="flex: 1 1 0%;"><section data-name="title10" class="title-edit title10" style="font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 700; color: rgb(255, 255, 255); letter-spacing: 0.5px;">BEIJING · 三里屯太古里</section><section data-name="desc15" class="desc-edit desc15" style="margin-top: 2px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 1px; color: rgba(255, 255, 255, 0.52);">工体北路 · 10:00 - 22:00</section></section><section data-name="btn12" class="btn-edit btn12" style="flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 14px; color: rgba(255, 255, 255, 0.68);">→</section></section></section></section><section style="position: relative; z-index: 1; padding: 32px 20px 72px;"><section class="nav-list" style="display: block; padding: 20px 22px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 92%, black), color-mix(in srgb, var(--cp-theme-primary) 55%, #000)); box-shadow: 0 18px 40px -14px color-mix(in srgb, var(--cp-theme-primary) 70%, transparent);"><section style="display: flex; align-items: center; justify-content: space-between; gap: 10px;"><section><section data-name="title11" class="title-edit title11" style="font-family: 'Inter', sans-serif; font-size: 16px; font-weight: 800; color: rgb(255, 255, 255); letter-spacing: 0.5px;">Join Priority List</section><section data-name="desc16" class="desc-edit desc16" style="margin-top: 4px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 2px; color: rgba(255, 255, 255, 0.78);">发售前 24H 专属抢购通道</section></section><section data-name="btn13" class="btn-edit btn13" style="flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px; border-radius: 50%; background: rgb(255, 255, 255); color: #1a0a28; font-family: 'Inter', sans-serif; font-size: 18px; font-weight: 900;">→</section></section></section></section></section>`;

// ─── 2026-05 市场调研模板扩展 · 行业化片段 ────────────────────────────────

function createMarketHero({
  eyebrow,
  title,
  desc,
  primary,
  secondary,
  accent = '',
  mode = 'light'
}) {
  const dark = mode === 'dark';
  const bg = dark
    ? 'linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 90%, black), color-mix(in srgb, var(--cp-theme-primary) 48%, #050505))'
    : 'linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 18%, white), var(--cp-theme-surface))';
  const text = dark ? 'rgb(255, 255, 255)' : 'var(--cp-theme-text-strong)';
  const muted = dark
    ? 'rgba(255, 255, 255, 0.78)'
    : 'var(--cp-theme-text-muted)';
  const soft = dark
    ? 'rgba(255, 255, 255, 0.16)'
    : 'color-mix(in srgb, var(--cp-theme-primary) 10%, white)';
  const secondaryColor = dark
    ? 'rgb(255, 255, 255)'
    : 'var(--cp-theme-text-strong)';
  return `<section class="custom-page-preset-section cp-theme-block" style="position: relative; padding: 30px 24px 24px; border-radius: 20px; background: ${bg}; color: ${text}; box-shadow: var(--cp-theme-shadow-lg); overflow: hidden;"><section style="position: absolute; right: -70px; top: -70px; width: 210px; height: 210px; border-radius: 50%; background: ${soft};"></section><section style="position: absolute; left: -40px; bottom: -70px; width: 150px; height: 150px; border-radius: 50%; background: ${soft}; opacity: 0.62;"></section><section data-name="btn1" class="btn-edit btn1" style="position: relative; display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: var(--cp-theme-radius-pill); background: ${soft}; color: ${text}; font-size: 12px; font-weight: 700; letter-spacing: 1px;"><section style="width: 6px; height: 6px; border-radius: 50%; background: var(--cp-theme-accent-highlight);"></section>${eyebrow}</section><section data-name="title1" class="title-edit title1" style="position: relative; margin-top: 18px; font-size: 31px; line-height: 40px; font-weight: 800; letter-spacing: -0.8px; color: ${text};">${title}</section><section data-name="desc1" class="desc-edit desc1" style="position: relative; margin-top: 12px; font-size: 14px; line-height: 25px; color: ${muted};">${desc}</section><section style="position: relative; margin-top: 18px; display: flex; flex-wrap: wrap; gap: 10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding: 12px 20px; border-radius: var(--cp-theme-radius-pill); background: ${dark ? 'rgb(255, 255, 255)' : 'var(--cp-theme-primary)'}; color: ${dark ? 'var(--cp-theme-primary)' : 'rgb(255, 255, 255)'}; font-size: 14px; font-weight: 700; box-shadow: var(--cp-theme-shadow-lg);"><section>${primary}</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding: 12px 18px; border-radius: var(--cp-theme-radius-pill); background: ${soft}; color: ${secondaryColor}; font-size: 14px; font-weight: 600;"><section>${secondary}</section></section></section>${accent}</section>`;
}

function createMetricStrip(items) {
  return `<section class="custom-page-preset-section cp-theme-block" style="display: grid; grid-template-columns: repeat(${items.length}, 1fr); gap: 8px;">${items
    .map(
      (item, index) =>
        `<section style="padding: 14px 10px; border-radius: var(--cp-theme-radius-md); background: var(--cp-theme-surface); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 14%, white); box-shadow: var(--cp-theme-shadow-sm); text-align: center;"><section data-name="title${index + 1}" class="title-edit title${index + 1}" style="font-size: 18px; line-height: 24px; font-weight: 800; color: var(--cp-theme-primary);">${item.value}</section><section data-name="desc${index + 1}" class="desc-edit desc${index + 1}" style="margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--cp-theme-text-muted);">${item.label}</section></section>`
    )
    .join('')}</section>`;
}

function createChecklistBlock(title, items) {
  return `<section class="custom-page-preset-section cp-theme-block just-list" style="padding: 20px 18px; border-radius: var(--cp-theme-radius-lg); background: var(--cp-theme-surface); border: 1px solid var(--cp-theme-border); box-shadow: var(--cp-theme-shadow-md);"><section data-name="title1" class="title-edit title1" style="font-size: 20px; line-height: 28px; font-weight: 800; color: var(--cp-theme-text-strong);">${title}</section><section style="margin-top: 14px; display: flex; flex-direction: column; gap: 10px;">${items
    .map(
      (item, index) =>
        `<section class="nav-list no-link" style="display: flex; gap: 12px; align-items: flex-start; padding: 12px 12px; border-radius: var(--cp-theme-radius-md); background: color-mix(in srgb, var(--cp-theme-primary) ${index === 0 ? 12 : 6}%, white);"><section style="flex-shrink: 0; width: 26px; height: 26px; border-radius: 9px; background: var(--cp-theme-primary); color: rgb(255, 255, 255); line-height: 26px; text-align: center; font-size: 12px; font-weight: 800;">${index + 1}</section><section style="flex: 1 1 0%;"><section data-name="title${index + 2}" class="title-edit title${index + 2}" style="font-size: 15px; line-height: 21px; font-weight: 700; color: var(--cp-theme-text-strong);">${item.title}</section><section data-name="desc${index + 2}" class="desc-edit desc${index + 2}" style="margin-top: 3px; font-size: 12px; line-height: 20px; color: var(--cp-theme-text-muted);">${item.desc}</section></section></section>`
    )
    .join('')}</section></section>`;
}

function createCardsGrid(title, cards) {
  return `<section class="custom-page-preset-section cp-theme-block" style="padding: 20px 18px; border-radius: var(--cp-theme-radius-lg); background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 4%, white), var(--cp-theme-surface)); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 14%, white); box-shadow: var(--cp-theme-shadow-sm);"><section data-name="title1" class="title-edit title1" style="font-size: 20px; line-height: 28px; font-weight: 800; color: var(--cp-theme-text-strong);">${title}</section><section style="margin-top: 14px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">${cards
    .map(
      (card, index) =>
        `<section class="nav-list" style="min-width: 0; padding: 15px 13px; border-radius: var(--cp-theme-radius-md); background: rgb(255, 255, 255); box-shadow: var(--cp-theme-shadow-sm); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, white);"><section data-name="btn${index + 1}" class="btn-edit btn${index + 1}" style="display: inline-flex; padding: 4px 9px; border-radius: var(--cp-theme-radius-pill); background: color-mix(in srgb, var(--cp-theme-primary) 10%, white); color: var(--cp-theme-primary); font-size: 11px; font-weight: 700;">${card.tag}</section><section data-name="title${index + 2}" class="title-edit title${index + 2}" style="margin-top: 10px; font-size: 15px; line-height: 21px; font-weight: 700; color: var(--cp-theme-text-strong);">${card.title}</section><section data-name="desc${index + 2}" class="desc-edit desc${index + 2}" style="margin-top: 5px; font-size: 12px; line-height: 20px; color: var(--cp-theme-text-muted);">${card.desc}</section></section>`
    )
    .join('')}</section></section>`;
}

const MARKET_BG_BASE_URL = `https://${MATERIAL_CDN_HOST}/system/uploadmaterial/20260506/`;
const MARKET_BG_PROCESS = '?x-oss-process=image/format,webp,image/resize,w_750';

function marketBgUrl(filename) {
  return `${MARKET_BG_BASE_URL}${filename}${MARKET_BG_PROCESS}`;
}

function marketHeroBackground(filename, overlay, position = 'center') {
  return `background-image:${overlay},url('${marketBgUrl(filename)}');background-size:cover;background-position:${position};background-repeat:no-repeat;`;
}

function createCTA(title, desc, action) {
  return `<section class="custom-page-preset-section cp-theme-block" style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 20px; border-radius: 18px; background: linear-gradient(135deg, var(--cp-theme-primary), color-mix(in srgb, var(--cp-theme-primary) 64%, black)); color: rgb(255, 255, 255); box-shadow: var(--cp-theme-shadow-lg);"><section style="flex: 1 1 0%;"><section data-name="title1" class="title-edit title1" style="font-size: 18px; line-height: 24px; font-weight: 800; color: rgb(255, 255, 255);">${title}</section><section data-name="desc1" class="desc-edit desc1" style="margin-top: 4px; font-size: 12px; line-height: 20px; color: rgba(255, 255, 255, 0.78);">${desc}</section></section><section data-name="btn1" class="btn-edit btn1 nav-list" style="flex-shrink: 0; padding: 12px 18px; border-radius: var(--cp-theme-radius-pill); background: rgb(255, 255, 255); color: var(--cp-theme-primary); font-size: 13px; font-weight: 800;"><section>${action}</section></section></section>`;
}

const PRODUCT_MANUAL_HERO = `<section data-visual="visual-product-dossier" class="custom-page-preset-section cp-theme-block" style="position:relative;padding:0;border-radius:18px;background-color:#f7f3ea;${marketHeroBackground('product-bg-01.png', 'linear-gradient(90deg,rgba(247,243,234,.98) 0%,rgba(247,243,234,.9) 48%,rgba(247,243,234,.42) 100%)')}color:#26312c;overflow:hidden;box-shadow:0 18px 50px rgba(63,55,43,.16);border:1px solid rgba(38,49,44,.1);"><section style="position:absolute;inset:0;background-image:linear-gradient(rgba(38,49,44,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(38,49,44,.055) 1px,transparent 1px);background-size:18px 18px;"></section><section style="position:relative;padding:22px;border-bottom:1px dashed rgba(38,49,44,.24);display:grid;grid-template-columns:1fr 76px;gap:16px;"><section><section data-name="btn1" class="btn-edit btn1" style="display:inline-flex;padding:5px 10px;border:1px solid rgba(38,49,44,.38);border-radius:4px;font-size:11px;letter-spacing:2px;font-weight:800;">DEVICE FILE</section><section data-name="title1" class="title-edit title1" style="margin-top:18px;font-size:34px;line-height:38px;font-weight:900;letter-spacing:-1px;">产品说明书二维码</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(38,49,44,.72);">贴在包装、说明书和设备机身上。用户先确认型号，再查看安装、使用、维护、故障排查和售后入口。</section></section><section style="height:104px;border-radius:8px;background:#26312c;color:#f7f3ea;display:flex;flex-direction:column;justify-content:space-between;padding:10px;box-shadow:8px 8px 0 rgba(38,49,44,.12);"><section style="font-size:9px;letter-spacing:2px;opacity:.72;">MODEL</section><section data-name="btn2" class="btn-edit btn2" style="font-size:18px;font-weight:900;">A-2026</section><section style="height:18px;background:repeating-linear-gradient(90deg,#f7f3ea 0 2px,transparent 2px 5px);"></section></section></section><section style="position:relative;padding:16px 22px 22px;display:grid;gap:14px;"><section style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;"><section style="padding:10px 8px;border-radius:8px;background:rgba(38,49,44,.08);"><section style="font-size:10px;letter-spacing:2px;color:rgba(38,49,44,.52);">产品参数</section><section data-name="title2" class="title-edit title2" style="margin-top:4px;font-size:13px;font-weight:800;">型号/批次</section></section><section style="padding:10px 8px;border-radius:8px;background:rgba(38,49,44,.08);"><section style="font-size:10px;letter-spacing:2px;color:rgba(38,49,44,.52);">VIDEO</section><section data-name="title3" class="title-edit title3" style="margin-top:4px;font-size:13px;font-weight:800;">步骤视频</section></section><section style="padding:10px 8px;border-radius:8px;background:rgba(38,49,44,.08);"><section style="font-size:10px;letter-spacing:2px;color:rgba(38,49,44,.52);">FAQ</section><section data-name="title4" class="title-edit title4" style="margin-top:4px;font-size:13px;font-weight:800;">常见问题</section></section></section><section style="display:flex;gap:10px;"><section data-name="btn3" class="btn-edit btn3 nav-list" style="flex:1;padding:13px 16px;border-radius:8px;background:#26312c;color:#f7f3ea;font-size:14px;font-weight:900;text-align:center;"><section>查看使用步骤</section></section><section data-name="btn4" class="btn-edit btn4 nav-list" style="padding:13px 16px;border-radius:8px;background:transparent;color:#26312c;border:1px solid rgba(38,49,44,.32);font-size:14px;font-weight:800;"><section>联系售后</section></section></section></section></section>`;
const PRODUCT_MANUAL_PARAMS = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:18px;background:#fffaf0;border:1px solid rgba(38,49,44,.12);box-shadow:0 10px 28px rgba(63,55,43,.08);"><section data-name="title1" class="title-edit title1" style="font-size:18px;font-weight:900;color:#26312c;">设备档案与投放信息</section><section style="margin-top:12px;display:grid;gap:9px;"><section class="nav-list" style="display:grid;grid-template-columns:74px 1fr;gap:12px;padding:12px;border-radius:12px;background:rgba(38,49,44,.06);"><section style="font-size:11px;letter-spacing:2px;color:rgba(38,49,44,.52);">PARAM</section><section data-name="desc1" class="desc-edit desc1" style="font-size:13px;line-height:20px;color:#26312c;">产品参数、型号、适用范围、保修说明集中展示。</section></section><section class="nav-list" style="display:grid;grid-template-columns:74px 1fr;gap:12px;padding:12px;border-radius:12px;background:rgba(38,49,44,.06);"><section style="font-size:11px;letter-spacing:2px;color:rgba(38,49,44,.52);">PLACE</section><section data-name="desc2" class="desc-edit desc2" style="font-size:13px;line-height:20px;color:#26312c;">二维码适合包装、说明书、设备机身和门店物料，保留下载/保存能力。</section></section></section></section>`;

const INSTALLATION_HERO = `<section data-visual="visual-assembly-workbench" class="custom-page-preset-section cp-theme-block" style="position:relative;padding:22px;border-radius:22px;background-color:#1f2522;${marketHeroBackground('tutorial-bg-02.png', 'linear-gradient(90deg,rgba(31,37,34,.98) 0%,rgba(31,37,34,.9) 48%,rgba(31,37,34,.38) 100%)')}color:#fff7df;overflow:hidden;box-shadow:0 22px 46px rgba(31,37,34,.25);"><section style="position:absolute;right:-34px;top:20px;width:160px;height:160px;border-radius:50%;border:24px solid rgba(247,184,62,.16);"></section><section style="position:relative;display:grid;grid-template-columns:1fr 86px;gap:16px;align-items:end;"><section><section data-name="btn1" class="btn-edit btn1" style="display:inline-flex;padding:7px 11px;border-radius:999px;background:#f7b83e;color:#1f2522;font-size:11px;font-weight:900;letter-spacing:1px;">ASSEMBLY BENCH</section><section data-name="title1" class="title-edit title1" style="margin-top:18px;font-size:36px;line-height:42px;font-weight:900;letter-spacing:-1px;color:#fff7df;">3 分钟学会安装</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(255,247,223,.76);">像工作台工单一样组织准备工具、耗时、步骤视频和失败排查。</section></section><section style="height:148px;border-radius:16px;background:repeating-linear-gradient(45deg,#f7b83e 0 10px,#2d3430 10px 20px);display:flex;align-items:center;justify-content:center;color:#1f2522;font-size:28px;font-weight:900;box-shadow:inset 0 0 0 10px rgba(255,255,255,.1);">03</section></section><section style="position:relative;margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 20px;border-radius:12px;background:#fff7df;color:#1f2522;font-size:14px;font-weight:900;"><section>开始第一步</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:12px;background:rgba(255,247,223,.1);color:#fff7df;border:1px solid rgba(255,247,223,.2);font-size:14px;font-weight:800;"><section>查看准备工具</section></section></section></section>`;
const INSTALLATION_STEPS = `<section class="custom-page-preset-section cp-theme-block just-list" style="padding:18px;border-radius:20px;background:#fff7df;border:1px solid rgba(31,37,34,.12);"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:#1f2522;">安装工单</section><section style="margin-top:14px;display:grid;gap:10px;"><section class="nav-list no-link" style="display:grid;grid-template-columns:56px 1fr;gap:12px;padding:13px;border-radius:14px;background:#1f2522;color:#fff7df;"><section style="font-size:22px;font-weight:900;color:#f7b83e;">第 1 步</section><section><section data-name="title2" class="title-edit title2" style="font-size:15px;font-weight:900;">准备工具</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:3px;font-size:12px;line-height:19px;color:rgba(255,247,223,.72);">核对配件、工具、环境与安全注意事项。</section></section></section><section class="nav-list no-link" style="display:grid;grid-template-columns:56px 1fr;gap:12px;padding:13px;border-radius:14px;background:rgba(31,37,34,.08);"><section style="font-size:22px;font-weight:900;color:#1f2522;">02</section><section><section data-name="title3" class="title-edit title3" style="font-size:15px;font-weight:900;color:#1f2522;">对准安装位</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:3px;font-size:12px;line-height:19px;color:rgba(31,37,34,.66);">跟随视频完成固定、卡扣、连接动作。</section></section></section><section class="nav-list no-link" style="display:grid;grid-template-columns:56px 1fr;gap:12px;padding:13px;border-radius:14px;background:rgba(31,37,34,.08);"><section style="font-size:22px;font-weight:900;color:#1f2522;">ERR</section><section><section data-name="title4" class="title-edit title4" style="font-size:15px;font-weight:900;color:#1f2522;">失败排查</section><section data-name="desc4" class="desc-edit desc4" style="margin-top:3px;font-size:12px;line-height:19px;color:rgba(31,37,34,.66);">装不上、松动、无法启动时给出对应处理办法。</section></section></section></section></section>`;

const TRIAL_COURSE_HERO = `<section data-visual="visual-open-class-ticket" class="custom-page-preset-section cp-theme-block" style="position:relative;padding:24px 18px;border-radius:26px;background-color:#f7fbff;${marketHeroBackground('course-bg-03.png', 'linear-gradient(90deg,rgba(247,251,255,.98) 0%,rgba(247,251,255,.9) 52%,rgba(247,251,255,.36) 100%)')}color:#162033;overflow:hidden;box-shadow:0 18px 44px rgba(22,32,51,.12);border:1px solid rgba(22,32,51,.08);"><section style="position:absolute;left:-20px;top:86px;width:40px;height:40px;border-radius:50%;background:var(--cp-theme-canvas-bg,#f4f7fb);"></section><section style="position:absolute;right:-20px;top:86px;width:40px;height:40px;border-radius:50%;background:var(--cp-theme-canvas-bg,#f4f7fb);"></section><section style="display:flex;justify-content:space-between;gap:16px;align-items:start;"><section><section data-name="btn1" class="btn-edit btn1" style="display:inline-flex;padding:5px 12px;border-radius:999px;background:#162033;color:#f7fbff;font-size:11px;font-weight:900;letter-spacing:1px;">OPEN CLASS</section><section data-name="title1" class="title-edit title1" style="margin-top:18px;font-size:35px;line-height:42px;font-weight:900;letter-spacing:-1px;">课程试看报名页</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(22,32,51,.68);">先让用户试听一节，再用讲师、课程亮点和报名表完成转化。</section></section><section style="flex-shrink:0;width:74px;padding:10px 8px;border-radius:16px;background:#fff;border:1px dashed rgba(22,32,51,.24);text-align:center;"><section style="font-size:10px;letter-spacing:2px;color:rgba(22,32,51,.46);">SEAT</section><section data-name="title2" class="title-edit title2" style="margin-top:8px;font-size:30px;font-weight:900;color:var(--cp-theme-primary);">18</section><section style="font-size:11px;color:rgba(22,32,51,.62);">试听名额</section></section></section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="flex:1;padding:14px 18px;border-radius:999px;background:var(--cp-theme-primary);color:#fff;font-size:14px;font-weight:900;text-align:center;"><section>先试听一节</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:14px 18px;border-radius:999px;background:#162033;color:#f7fbff;font-size:14px;font-weight:900;"><section>立即报名</section></section></section></section>`;
const TRIAL_AUDIENCE = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:22px;background:#162033;color:#f7fbff;box-shadow:0 14px 34px rgba(22,32,51,.14);"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:#f7fbff;">适合人群</section><section style="margin-top:14px;display:grid;gap:8px;"><section class="nav-list" style="padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.08);"><section data-name="title2" class="title-edit title2" style="font-size:15px;font-weight:900;color:#f7fbff;">想先判断课程质量</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(247,251,255,.68);">试看课、讲师介绍、学员反馈一起建立信任。</section></section><section class="nav-list" style="padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.08);"><section data-name="title3" class="title-edit title3" style="font-size:15px;font-weight:900;color:#f7fbff;">需要报名咨询</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(247,251,255,.68);">姓名、手机号、意向课程，表单字段保持克制。</section></section></section></section>`;

const TRAINING_CATALOG_HERO = `<section data-visual="visual-learning-console" class="custom-page-preset-section cp-theme-block" style="padding:22px;border-radius:20px;background-color:#111827;${marketHeroBackground('training-bg-04.png', 'linear-gradient(90deg,rgba(17,24,39,.98) 0%,rgba(17,24,39,.88) 50%,rgba(17,24,39,.38) 100%)')}color:#e5f0ff;box-shadow:0 18px 48px rgba(17,24,39,.24);overflow:hidden;"><section style="display:flex;justify-content:space-between;align-items:start;gap:16px;"><section><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:2px;color:color-mix(in srgb,var(--cp-theme-primary) 80%,white);font-weight:900;">LEARNING CONSOLE</section><section data-name="title1" class="title-edit title1" style="margin-top:16px;font-size:34px;line-height:40px;font-weight:900;color:#fff;">培训课程目录</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(229,240,255,.72);">章节目录、授权观看、学习进度、资料下载和咨询入口统一在一个学习控制台里。</section></section><section style="width:94px;border-radius:18px;background:rgba(255,255,255,.06);padding:10px;"><section style="height:78px;border-radius:12px;background:conic-gradient(var(--cp-theme-primary) 0 66%,rgba(255,255,255,.14) 66% 100%);display:flex;align-items:center;justify-content:center;"><section style="width:52px;height:52px;border-radius:50%;background:#111827;display:flex;align-items:center;justify-content:center;font-weight:900;">66%</section></section><section style="margin-top:8px;font-size:11px;text-align:center;color:rgba(229,240,255,.64);">学习进度</section></section></section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:12px;background:var(--cp-theme-primary);color:#fff;font-size:14px;font-weight:900;"><section>申请学习权限</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:12px;background:rgba(255,255,255,.08);color:#e5f0ff;font-size:14px;font-weight:800;"><section>查看章节目录</section></section></section></section>`;
const TRAINING_AUTH_NOTICE = `<section class="custom-page-preset-section cp-theme-block just-list" style="padding:18px;border-radius:18px;background:#f8fbff;border:1px solid rgba(17,24,39,.08);"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:#111827;">授权观看说明</section><section style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:10px;"><section class="nav-list no-link" style="padding:14px;border-radius:14px;background:#111827;color:#fff;"><section data-name="title2" class="title-edit title2" style="font-size:14px;font-weight:900;">密码/指定用户</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:5px;font-size:12px;line-height:18px;color:rgba(255,255,255,.68);">未授权时给申请入口，不只展示错误。</section></section><section class="nav-list no-link" style="padding:14px;border-radius:14px;background:color-mix(in srgb,var(--cp-theme-primary) 10%,white);"><section data-name="title3" class="title-edit title3" style="font-size:14px;font-weight:900;color:#111827;">资料下载</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:5px;font-size:12px;line-height:18px;color:rgba(17,24,39,.64);">讲义、附件、回放和章节目录集中管理。</section></section></section></section>`;

const RESTAURANT_TRAINING_HERO = `<section data-visual="visual-kitchen-sop" class="custom-page-preset-section cp-theme-block" style="position:relative;padding:22px;border-radius:22px;background-color:#3a120b;${marketHeroBackground('food-bg-05.png', 'linear-gradient(90deg,rgba(58,18,11,.98) 0%,rgba(58,18,11,.88) 50%,rgba(58,18,11,.35) 100%)')}color:#fff3df;overflow:hidden;box-shadow:0 22px 50px rgba(58,18,11,.26);"><section style="position:absolute;right:-42px;top:-42px;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,#ffb457,transparent 68%);opacity:.35;"></section><section data-name="btn1" class="btn-edit btn1" style="display:inline-flex;padding:6px 12px;border-radius:999px;background:#ffb457;color:#3a120b;font-size:11px;font-weight:900;letter-spacing:1px;">KITCHEN SOP</section><section data-name="title1" class="title-edit title1" style="position:relative;margin-top:18px;font-size:34px;line-height:42px;font-weight:900;color:#fff3df;">从备料到出餐，按标准流程学会菜品</section><section data-name="desc1" class="desc-edit desc1" style="position:relative;margin-top:10px;font-size:14px;line-height:24px;color:rgba(255,243,223,.76);">给厨师、加盟商、摆摊创业者和餐饮老板看的实操模板，强调可复制、可考核、可咨询。</section><section style="position:relative;margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:14px 18px;border-radius:14px;background:#fff3df;color:#3a120b;font-size:14px;font-weight:900;text-align:center;"><section>开始学习</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:14px 18px;border-radius:14px;background:rgba(255,255,255,.1);color:#fff3df;border:1px solid rgba(255,243,223,.24);font-size:14px;font-weight:900;text-align:center;"><section>领取配方资料</section></section></section></section>`;
const RESTAURANT_SOP = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:20px;background:#fff3df;color:#3a120b;"><section style="display:flex;align-items:center;justify-content:space-between;gap:12px;"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;">菜品 SOP</section><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:2px;font-weight:900;color:#a13a1f;">出餐标准</section></section><section style="margin-top:14px;display:grid;gap:10px;"><section class="nav-list" style="display:grid;grid-template-columns:68px 1fr;gap:12px;padding:12px;border-radius:14px;background:#3a120b;color:#fff3df;"><section style="font-size:13px;font-weight:900;color:#ffb457;">备料</section><section data-name="desc1" class="desc-edit desc1" style="font-size:13px;line-height:20px;">食材、克重、调料、保存方式和采购清单。</section></section><section class="nav-list" style="display:grid;grid-template-columns:68px 1fr;gap:12px;padding:12px;border-radius:14px;background:rgba(58,18,11,.08);"><section style="font-size:13px;font-weight:900;">加工</section><section data-name="desc2" class="desc-edit desc2" style="font-size:13px;line-height:20px;">腌制、火候、时长、摆盘和损耗控制。</section></section></section></section>`;

const INTERNAL_TRAINING_HERO = `<section data-visual="visual-internal-briefcase" class="custom-page-preset-section cp-theme-block" style="padding:22px;border-radius:18px;background-color:#f3f4f0;${marketHeroBackground('training-bg-06.png', 'linear-gradient(90deg,rgba(243,244,240,.98) 0%,rgba(243,244,240,.9) 50%,rgba(243,244,240,.36) 100%)')}color:#18201c;border:1px solid rgba(24,32,28,.12);box-shadow:0 18px 42px rgba(24,32,28,.12);"><section style="display:flex;gap:14px;align-items:center;"><section style="width:58px;height:58px;border-radius:14px;background:#18201c;color:#f3f4f0;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;">B</section><section><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:2px;font-weight:900;color:rgba(24,32,28,.52);">INTERNAL BRIEFCASE</section><section data-name="title1" class="title-edit title1" style="margin-top:6px;font-size:32px;line-height:38px;font-weight:900;">企业内训资料包</section></section></section><section data-name="desc1" class="desc-edit desc1" style="margin-top:16px;font-size:14px;line-height:24px;color:rgba(24,32,28,.68);">员工学习、渠道培训、制度宣贯和安全教育都放进一个资料包，默认强调授权说明和管理员入口。</section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:10px;background:#18201c;color:#f3f4f0;font-size:14px;font-weight:900;"><section>开始学习</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:10px;background:#fff;color:#18201c;border:1px solid rgba(24,32,28,.16);font-size:14px;font-weight:900;"><section>联系管理员</section></section></section></section>`;
const INTERNAL_TRAINING_RESOURCES = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:18px;background:#fff;border:1px solid rgba(24,32,28,.1);"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:#18201c;">资料下载与授权说明</section><section style="margin-top:14px;display:grid;gap:9px;"><section class="nav-list" style="padding:12px 14px;border-radius:12px;background:#f3f4f0;"><section data-name="title2" class="title-edit title2" style="font-size:14px;font-weight:900;color:#18201c;">必学内容</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(24,32,28,.64);">岗位 SOP、制度文件、检查清单和考核材料。</section></section><section class="nav-list" style="padding:12px 14px;border-radius:12px;background:#f3f4f0;"><section data-name="title3" class="title-edit title3" style="font-size:14px;font-weight:900;color:#18201c;">管理员联系方式</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(24,32,28,.64);">内部资料默认说明访问范围、授权方式和管理员。</section></section></section></section>`;

const BENEFIT_HERO = `<section data-visual="visual-benefit-card" class="custom-page-preset-section cp-theme-block" style="padding:24px;border-radius:26px;background-color:#eaf7ef;${marketHeroBackground('healthcare-bg-07.png', 'linear-gradient(90deg,rgba(234,247,239,.98) 0%,rgba(234,247,239,.9) 50%,rgba(234,247,239,.38) 100%)')}color:#123126;box-shadow:0 18px 42px rgba(18,49,38,.12);border:1px solid rgba(18,49,38,.1);"><section style="height:86px;border-radius:18px;background:#123126;color:#eaf7ef;padding:14px;display:flex;flex-direction:column;justify-content:space-between;"><section data-name="btn1" class="btn-edit btn1" style="font-size:10px;letter-spacing:3px;font-weight:900;opacity:.72;">BENEFIT CARD</section><section data-name="title1" class="title-edit title1" style="font-size:22px;font-weight:900;">权益说明登记页</section></section><section data-name="desc1" class="desc-edit desc1" style="margin-top:16px;font-size:14px;line-height:24px;color:rgba(18,49,38,.68);">先讲清服务对象、使用条件和服务流程，再让客户或业务经理提交少量信息后观看。</section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:999px;background:#123126;color:#eaf7ef;font-size:14px;font-weight:900;"><section>登记后观看</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:999px;background:#fff;color:#123126;border:1px solid rgba(18,49,38,.18);font-size:14px;font-weight:900;"><section>咨询业务经理</section></section></section></section>`;
const BENEFIT_FLOW = `<section class="custom-page-preset-section cp-theme-block just-list" style="padding:18px;border-radius:20px;background:#123126;color:#eaf7ef;"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;">服务流程</section><section style="margin-top:14px;display:grid;gap:10px;"><section class="nav-list no-link" style="padding:13px;border-radius:14px;background:rgba(234,247,239,.1);"><section data-name="title2" class="title-edit title2" style="font-size:15px;font-weight:900;color:#eaf7ef;">确认权益与使用条件</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(234,247,239,.68);">服务对象、有效期、服务范围一次说清。</section></section><section class="nav-list no-link" style="padding:13px;border-radius:14px;background:rgba(234,247,239,.1);"><section data-name="title3" class="title-edit title3" style="font-size:15px;font-weight:900;color:#eaf7ef;">业务经理/客户登记</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(234,247,239,.68);">字段不超过 5 个，降低提交阻力。</section></section></section></section>`;

const AFTER_SALES_HERO = `<section data-visual="visual-service-triage" class="custom-page-preset-section cp-theme-block" style="padding:22px;border-radius:20px;background-color:#0f172a;${marketHeroBackground('service-bg-08.png', 'linear-gradient(90deg,rgba(15,23,42,.98) 0%,rgba(15,23,42,.88) 50%,rgba(15,23,42,.36) 100%)')}color:#e2e8f0;box-shadow:0 18px 46px rgba(15,23,42,.24);"><section style="display:grid;grid-template-columns:1fr 90px;gap:16px;"><section><section data-name="btn1" class="btn-edit btn1" style="display:inline-flex;padding:6px 11px;border-radius:8px;background:#38bdf8;color:#0f172a;font-size:11px;font-weight:900;letter-spacing:1px;">TRIAGE DESK</section><section data-name="title1" class="title-edit title1" style="margin-top:18px;font-size:34px;line-height:40px;font-weight:900;color:#fff;">售后服务中心</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(226,232,240,.72);">用户先自助排查，再提交售后信息或联系客服，减少重复解释。</section></section><section style="display:grid;gap:6px;"><section style="border-radius:10px;background:#16a34a;height:34px;"></section><section style="border-radius:10px;background:#f59e0b;height:34px;"></section><section style="border-radius:10px;background:#ef4444;height:34px;"></section></section></section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:12px;background:#38bdf8;color:#0f172a;font-size:14px;font-weight:900;"><section>开始自助排查</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:12px;background:rgba(255,255,255,.08);color:#e2e8f0;font-size:14px;font-weight:900;"><section>联系客服</section></section></section></section>`;
const AFTER_SALES_HELP = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:18px;background:#f8fafc;border:1px solid rgba(15,23,42,.08);"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:#0f172a;">自助排查</section><section style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:10px;"><section class="nav-list" style="padding:14px;border-radius:14px;background:#e0f2fe;"><section data-name="title2" class="title-edit title2" style="font-size:14px;font-weight:900;color:#0f172a;">问题分类</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:5px;font-size:12px;line-height:18px;color:rgba(15,23,42,.64);">安装、使用、清洁、故障码分流。</section></section><section class="nav-list" style="padding:14px;border-radius:14px;background:#fee2e2;"><section data-name="title3" class="title-edit title3" style="font-size:14px;font-weight:900;color:#0f172a;">保修政策</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:5px;font-size:12px;line-height:18px;color:rgba(15,23,42,.64);">保修范围、凭证要求和服务时间。</section></section></section></section>`;

const EVENT_PACK_HERO = `<section data-visual="visual-event-pass" class="custom-page-preset-section cp-theme-block" style="position:relative;padding:24px 20px;border-radius:24px;background-color:#17130c;${marketHeroBackground('invite-bg-09.png', 'linear-gradient(90deg,rgba(23,19,12,.98) 0%,rgba(23,19,12,.88) 50%,rgba(23,19,12,.35) 100%)')}color:#fff8e8;overflow:hidden;box-shadow:0 20px 48px rgba(23,19,12,.24);"><section style="position:absolute;inset:16px;border:1px solid rgba(255,216,138,.28);border-radius:18px;pointer-events:none;"></section><section data-name="btn1" class="btn-edit btn1" style="position:relative;font-size:11px;letter-spacing:4px;color:#ffd88a;font-weight:900;">EVENT PASS</section><section data-name="title1" class="title-edit title1" style="position:relative;margin-top:18px;font-size:35px;line-height:42px;font-weight:900;color:#fff8e8;">活动报名资料包</section><section data-name="desc1" class="desc-edit desc1" style="position:relative;margin-top:10px;font-size:14px;line-height:24px;color:rgba(255,248,232,.72);">活动前报名，活动中看议程嘉宾，活动后继续下载资料和观看会后回放。</section><section style="position:relative;margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 20px;border-radius:999px;background:#ffd88a;color:#17130c;font-size:14px;font-weight:900;"><section>立即报名</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:999px;background:rgba(255,248,232,.1);color:#fff8e8;font-size:14px;font-weight:900;"><section>下载资料</section></section></section></section>`;
const EVENT_PACK_INFO = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:20px;background:#fff8e8;color:#17130c;"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;">活动议程</section><section style="margin-top:14px;display:grid;gap:8px;"><section class="nav-list" style="display:grid;grid-template-columns:70px 1fr;gap:12px;padding:12px;border-radius:14px;background:rgba(23,19,12,.08);"><section style="font-weight:900;color:#9a6200;">09:30</section><section data-name="title2" class="title-edit title2" style="font-size:14px;font-weight:900;">报名签到与资料领取</section></section><section class="nav-list" style="display:grid;grid-template-columns:70px 1fr;gap:12px;padding:12px;border-radius:14px;background:rgba(23,19,12,.08);"><section style="font-weight:900;color:#9a6200;">LIVE</section><section data-name="title3" class="title-edit title3" style="font-size:14px;font-weight:900;">嘉宾分享 · 会后回放</section></section></section></section>`;

const DEALER_TRAINING_HERO = `<section data-visual="visual-retail-playbook" class="custom-page-preset-section cp-theme-block" style="padding:22px;border-radius:18px;background-color:#fff;${marketHeroBackground('stores-bg-10.png', 'linear-gradient(90deg,rgba(255,255,255,.98) 0%,rgba(255,255,255,.88) 50%,rgba(255,255,255,.34) 100%)')}color:#1e1b18;box-shadow:0 18px 42px rgba(30,27,24,.12);border:1px solid rgba(30,27,24,.12);"><section style="display:grid;grid-template-columns:1fr 84px;gap:16px;align-items:center;"><section><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:2px;font-weight:900;color:#b42318;">RETAIL PLAYBOOK</section><section data-name="title1" class="title-edit title1" style="margin-top:14px;font-size:32px;line-height:39px;font-weight:900;">让每家门店都讲同一套卖点</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(30,27,24,.66);">统一产品卖点、销售话术、陈列标准、安装视频和考核资料。</section></section><section style="display:grid;grid-template-columns:1fr 1fr;gap:4px;"><section style="height:42px;background:#b42318;"></section><section style="height:42px;background:#1e1b18;"></section><section style="height:42px;background:#f2b84b;"></section><section style="height:42px;background:#e7e2d8;"></section></section></section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:8px;background:#b42318;color:#fff;font-size:14px;font-weight:900;"><section>开始门店培训</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:8px;background:#1e1b18;color:#fff;font-size:14px;font-weight:900;"><section>查看考核资料</section></section></section></section>`;
const DEALER_TRAINING_MODULES = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:18px;background:#1e1b18;color:#fff;"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;">销售话术与陈列标准</section><section style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:10px;"><section class="nav-list" style="padding:14px;border-radius:12px;background:rgba(255,255,255,.08);"><section data-name="title2" class="title-edit title2" style="font-size:14px;font-weight:900;color:#fff;">产品卖点</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:5px;font-size:12px;line-height:18px;color:rgba(255,255,255,.66);">优势、适用人群和对比话术。</section></section><section class="nav-list" style="padding:14px;border-radius:12px;background:rgba(255,255,255,.08);"><section data-name="title3" class="title-edit title3" style="font-size:14px;font-weight:900;color:#fff;">陈列标准</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:5px;font-size:12px;line-height:18px;color:rgba(255,255,255,.66);">物料摆放、安装视频和检查表。</section></section></section></section>`;

const SERVICE_MATRIX_HERO = `<section data-visual="visual-solution-map" class="custom-page-preset-section cp-theme-block" style="padding:22px;border-radius:22px;background-color:#eef7ff;${marketHeroBackground('matrix-bg-11.png', 'linear-gradient(90deg,rgba(238,247,255,.98) 0%,rgba(238,247,255,.88) 50%,rgba(238,247,255,.36) 100%)')}color:#102235;border:1px solid rgba(16,34,53,.1);box-shadow:0 18px 44px rgba(16,34,53,.12);"><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:2px;color:var(--cp-theme-primary);font-weight:900;">SOLUTION MAP</section><section data-name="title1" class="title-edit title1" style="margin-top:14px;font-size:34px;line-height:40px;font-weight:900;">一页讲清服务矩阵</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(16,34,53,.68);">服务分类、适用客户、客户案例、合作流程和商务咨询都用地图式结构串起来。</section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:999px;background:var(--cp-theme-primary);color:#fff;font-size:14px;font-weight:900;"><section>预约商务咨询</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:999px;background:#102235;color:#fff;font-size:14px;font-weight:900;"><section>查看客户案例</section></section></section></section>`;
const SERVICE_MATRIX_BLOCK = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:20px;background:#102235;color:#fff;"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;">服务矩阵</section><section style="margin-top:14px;display:grid;gap:10px;"><section class="nav-list" style="padding:14px;border-radius:14px;background:rgba(255,255,255,.08);"><section data-name="title2" class="title-edit title2" style="font-size:15px;font-weight:900;color:#fff;">诊断咨询 → 方案落地</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:5px;font-size:12px;line-height:19px;color:rgba(255,255,255,.68);">识别问题，匹配服务组合，进入交付实施。</section></section><section class="nav-list" style="padding:14px;border-radius:14px;background:rgba(255,255,255,.08);"><section data-name="title3" class="title-edit title3" style="font-size:15px;font-weight:900;color:#fff;">客户案例 → 合作流程</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:5px;font-size:12px;line-height:19px;color:rgba(255,255,255,.68);">用案例建立信任，再承接商务咨询。</section></section></section></section>`;

const PERSONAL_PORTFOLIO = `<section data-visual="visual-gallery-studio" class="custom-page-preset-section cp-theme-block" style="position:relative;padding:0;border-radius:0;background-color:#09090b;${marketHeroBackground('work-bg-12.png', 'linear-gradient(90deg,rgba(9,9,11,.98) 0%,rgba(9,9,11,.82) 52%,rgba(9,9,11,.34) 100%)')}color:#f7f7f2;overflow:hidden;"><section style="position:absolute;right:-80px;top:80px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--cp-theme-primary) 70%,transparent),transparent 68%);filter:blur(32px);"></section><section style="position:relative;padding:74px 24px 44px;"><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:6px;color:color-mix(in srgb,var(--cp-theme-primary) 88%,white);font-weight:900;">GALLERY STUDIO</section><section data-name="title1" class="title-edit title1" style="margin-top:20px;font-size:60px;line-height:62px;font-weight:900;letter-spacing:-4px;color:#f7f7f2;">个人<br/>作品集</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:18px;font-size:14px;line-height:26px;color:rgba(247,247,242,.72);">适合学生、设计师、视频创作者和个人主页，突出代表作品、视频作品、经历和联系我入口。</section><section style="margin-top:28px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:14px 22px;border-radius:999px;background:#f7f7f2;color:#09090b;font-size:14px;font-weight:900;"><section>查看代表作品</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:14px 20px;border-radius:999px;background:rgba(255,255,255,.09);color:#f7f7f2;font-size:14px;font-weight:900;"><section>联系我</section></section></section></section></section>`;
const PERSONAL_WORKS = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:0;background:#09090b;color:#f7f7f2;"><section data-name="title1" class="title-edit title1" style="font-size:22px;font-weight:900;">代表作品</section><section style="margin-top:14px;display:grid;grid-template-columns:1.3fr .7fr;gap:10px;"><section class="nav-list" style="min-height:142px;padding:14px;border-radius:18px;background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.04));"><section data-name="title2" class="title-edit title2" style="font-size:16px;font-weight:900;color:#f7f7f2;">视频作品</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:6px;font-size:12px;line-height:19px;color:rgba(247,247,242,.64);">短片、剪辑、商业项目和幕后拆解。</section></section><section class="nav-list" style="padding:14px;border-radius:18px;background:color-mix(in srgb,var(--cp-theme-primary) 38%,#18181b);"><section data-name="title3" class="title-edit title3" style="font-size:16px;font-weight:900;color:#f7f7f2;">经历</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:6px;font-size:12px;line-height:19px;color:rgba(247,247,242,.7);">奖项、教育、合作与联系方式。</section></section></section></section>`;

const BRAND_CASE_HERO = `<section data-visual="visual-case-theater" class="custom-page-preset-section cp-theme-block" style="padding:24px 20px;border-radius:24px;background-color:#11100e;${marketHeroBackground('brand-bg-13.png', 'linear-gradient(90deg,rgba(17,16,14,.98) 0%,rgba(17,16,14,.88) 50%,rgba(17,16,14,.34) 100%)')}color:#fff9ec;box-shadow:0 22px 50px rgba(17,16,14,.25);overflow:hidden;"><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:4px;color:#d6b46c;font-weight:900;">CASE THEATER</section><section data-name="title1" class="title-edit title1" style="margin-top:18px;font-size:35px;line-height:42px;font-weight:900;color:#fff9ec;">品牌案例展示</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:10px;font-size:14px;line-height:24px;color:rgba(255,249,236,.72);">把项目背景、执行过程、成果数据和商务联系做成可转化的案例剧场，而不是泛品牌官网。</section><section style="margin-top:18px;display:flex;gap:10px;"><section data-name="btn2" class="btn-edit btn2 nav-list" style="padding:13px 18px;border-radius:12px;background:#d6b46c;color:#11100e;font-size:14px;font-weight:900;"><section>预约案例沟通</section></section><section data-name="btn3" class="btn-edit btn3 nav-list" style="padding:13px 18px;border-radius:12px;background:rgba(255,255,255,.08);color:#fff9ec;font-size:14px;font-weight:900;"><section>查看项目过程</section></section></section></section>`;
const BRAND_CASE_FLOW = `<section class="custom-page-preset-section cp-theme-block" style="padding:18px;border-radius:20px;background:#fff9ec;color:#11100e;"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;">项目过程</section><section style="margin-top:14px;display:grid;gap:10px;"><section class="nav-list" style="display:grid;grid-template-columns:72px 1fr;gap:12px;padding:13px;border-radius:14px;background:rgba(17,16,14,.08);"><section style="font-size:12px;font-weight:900;color:#8b692e;">BRIEF</section><section><section data-name="title2" class="title-edit title2" style="font-size:14px;font-weight:900;">项目背景</section><section data-name="desc2" class="desc-edit desc2" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(17,16,14,.64);">客户问题、目标和约束。</section></section></section><section class="nav-list" style="display:grid;grid-template-columns:72px 1fr;gap:12px;padding:13px;border-radius:14px;background:rgba(17,16,14,.08);"><section style="font-size:12px;font-weight:900;color:#8b692e;">RESULT</section><section><section data-name="title3" class="title-edit title3" style="font-size:14px;font-weight:900;">成果数据</section><section data-name="desc3" class="desc-edit desc3" style="margin-top:4px;font-size:12px;line-height:19px;color:rgba(17,16,14,.64);">曝光、线索、转化和商务联系。</section></section></section></section></section>`;

function getMarketTone(tone = 'light') {
  const tones = {
    dossier: {
      surface: '#f7f3ea',
      panel: '#fffaf0',
      text: '#26312c',
      muted: 'rgba(38,49,44,.68)',
      subtle: 'rgba(38,49,44,.07)',
      border: 'rgba(38,49,44,.14)',
      accent: '#26312c',
      accentText: '#f7f3ea',
      videoEnd: '#26312c',
      shadow: 'rgba(63,55,43,.12)'
    },
    workbench: {
      surface: '#fff7df',
      panel: '#1f2522',
      text: '#1f2522',
      muted: 'rgba(31,37,34,.66)',
      subtle: 'rgba(31,37,34,.08)',
      border: 'rgba(31,37,34,.14)',
      accent: '#f7b83e',
      accentText: '#1f2522',
      videoEnd: '#1f2522',
      shadow: 'rgba(31,37,34,.18)'
    },
    ticket: {
      surface: '#f7fbff',
      panel: '#162033',
      text: '#162033',
      muted: 'rgba(22,32,51,.66)',
      subtle: 'rgba(22,32,51,.08)',
      border: 'rgba(22,32,51,.14)',
      accent: 'var(--cp-theme-primary)',
      accentText: '#fff',
      videoEnd: '#162033',
      shadow: 'rgba(22,32,51,.12)'
    },
    console: {
      surface: '#f8fbff',
      panel: '#111827',
      text: '#111827',
      muted: 'rgba(17,24,39,.66)',
      subtle: 'rgba(17,24,39,.08)',
      border: 'rgba(17,24,39,.12)',
      accent: 'var(--cp-theme-primary)',
      accentText: '#fff',
      videoEnd: '#111827',
      shadow: 'rgba(17,24,39,.14)'
    },
    kitchen: {
      surface: '#fff3df',
      panel: '#3a120b',
      text: '#3a120b',
      muted: 'rgba(58,18,11,.68)',
      subtle: 'rgba(58,18,11,.08)',
      border: 'rgba(58,18,11,.14)',
      accent: '#ffb457',
      accentText: '#3a120b',
      videoEnd: '#3a120b',
      shadow: 'rgba(58,18,11,.16)'
    },
    briefcase: {
      surface: '#f3f4f0',
      panel: '#18201c',
      text: '#18201c',
      muted: 'rgba(24,32,28,.66)',
      subtle: 'rgba(24,32,28,.08)',
      border: 'rgba(24,32,28,.14)',
      accent: '#18201c',
      accentText: '#f3f4f0',
      videoEnd: '#18201c',
      shadow: 'rgba(24,32,28,.12)'
    },
    benefit: {
      surface: '#eaf7ef',
      panel: '#123126',
      text: '#123126',
      muted: 'rgba(18,49,38,.68)',
      subtle: 'rgba(18,49,38,.08)',
      border: 'rgba(18,49,38,.14)',
      accent: '#123126',
      accentText: '#eaf7ef',
      videoEnd: '#123126',
      shadow: 'rgba(18,49,38,.12)'
    },
    triage: {
      surface: '#f8fafc',
      panel: '#0f172a',
      text: '#0f172a',
      muted: 'rgba(15,23,42,.66)',
      subtle: 'rgba(15,23,42,.08)',
      border: 'rgba(15,23,42,.14)',
      accent: '#38bdf8',
      accentText: '#0f172a',
      videoEnd: '#0f172a',
      shadow: 'rgba(15,23,42,.14)'
    },
    event: {
      surface: '#fff8e8',
      panel: '#17130c',
      text: '#17130c',
      muted: 'rgba(23,19,12,.66)',
      subtle: 'rgba(23,19,12,.08)',
      border: 'rgba(23,19,12,.14)',
      accent: '#ffd88a',
      accentText: '#17130c',
      videoEnd: '#17130c',
      shadow: 'rgba(23,19,12,.14)'
    },
    retail: {
      surface: '#f7f1e8',
      panel: '#1e1b18',
      text: '#1e1b18',
      muted: 'rgba(30,27,24,.66)',
      subtle: 'rgba(30,27,24,.08)',
      border: 'rgba(30,27,24,.14)',
      accent: '#b42318',
      accentText: '#fff',
      videoEnd: '#1e1b18',
      shadow: 'rgba(30,27,24,.12)'
    },
    solution: {
      surface: '#eef7ff',
      panel: '#102235',
      text: '#102235',
      muted: 'rgba(16,34,53,.68)',
      subtle: 'rgba(16,34,53,.08)',
      border: 'rgba(16,34,53,.14)',
      accent: 'var(--cp-theme-primary)',
      accentText: '#fff',
      videoEnd: '#102235',
      shadow: 'rgba(16,34,53,.12)'
    },
    gallery: {
      surface: '#09090b',
      panel: '#18181b',
      text: '#f7f7f2',
      muted: 'rgba(247,247,242,.68)',
      subtle: 'rgba(255,255,255,.08)',
      border: 'rgba(255,255,255,.12)',
      accent: 'color-mix(in srgb,var(--cp-theme-primary) 88%,white)',
      accentText: '#09090b',
      videoEnd: '#09090b',
      shadow: 'rgba(0,0,0,.22)'
    },
    case: {
      surface: '#fff9ec',
      panel: '#11100e',
      text: '#11100e',
      muted: 'rgba(17,16,14,.66)',
      subtle: 'rgba(17,16,14,.08)',
      border: 'rgba(17,16,14,.14)',
      accent: '#d6b46c',
      accentText: '#11100e',
      videoEnd: '#11100e',
      shadow: 'rgba(17,16,14,.14)'
    }
  };
  if (tone === 'dark') return tones.console;
  if (tone === 'light') return tones.dossier;
  return tones[tone] || tones.dossier;
}

function rawVideo(title, desc, label = 'VIDEO', tone = 'dossier') {
  const t = getMarketTone(tone);
  return `<section class="custom-page-preset-section cp-theme-block" data-raw-only="video" style="padding:18px;border-radius:20px;background:${t.surface};color:${t.text};box-shadow:0 14px 34px ${t.shadow};border:1px solid ${t.border};"><section style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;"><section data-name="title1" class="title-edit title1" style="font-size:19px;font-weight:900;color:${t.text};">${title}</section><section data-name="btn1" class="btn-edit btn1" style="font-size:11px;letter-spacing:2px;font-weight:900;color:${t.accent};">${label}</section></section><div class="polyv-video-wrapper nav-list not-link" data-gjs-type="polyv-video" data-resolution="1920x1080" style="width:100%;border-radius:16px;overflow:hidden;"><div style="position:relative;width:100%;padding-top:56.25%;background:linear-gradient(135deg,${t.accent},${t.videoEnd});"><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:${t.accentText};font-size:15px;font-weight:900;" data-gjs-editable="false">${label}</div></div></div><section data-name="desc1" class="desc-edit desc1" style="margin-top:12px;font-size:13px;line-height:22px;color:${t.muted};">${desc}</section></section>`;
}

function rawForm(title, desc, variant = 'card', tone = 'dossier') {
  const dashed = variant === 'dashed';
  const t = getMarketTone(tone);
  return `<section class="custom-page-preset-section cp-theme-block cp-viewer-form ${dashed ? 'cp-viewer-form--dashed' : 'cp-viewer-form--card'}" data-gjs-type="polyv-viewer-form" data-form-template-id="" data-form-template-name="" data-form-schema="" data-raw-only="form" style="padding:22px 18px;border-radius:18px;background:${t.surface};box-shadow:0 12px 32px ${t.shadow};border:${dashed ? `1.5px dashed ${t.accent}` : `1px solid ${t.border}`};"><div class="cp-viewer-form__editor-hint"><strong>${title}</strong>${desc}</div></section>`;
}

const MARKET_QR_PLACEHOLDER_SRC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='white'/><g fill='%23111'><path d='M8 8h22v22H8zM70 8h22v22H70zM8 70h22v22H8z'/><path fill='white' d='M12 12h14v14H12zM74 12h14v14H74zM12 74h14v14H12z'/><path d='M15 15h8v8H15zM77 15h8v8H77zM15 77h8v8H15z'/><path d='M38 12h4v4H38zM48 12h4v4H48zM58 12h4v4H58zM38 20h4v4H38zM50 20h4v4H50zM62 20h4v4H62zM12 38h4v4H12zM24 38h4v4H24zM34 38h4v4H34zM44 38h4V38zM54 38h4v4H54zM66 38h4v4H66zM78 38h4v4H78zM16 46h4v4H16zM28 46h4v4H28zM40 46h4v4H40zM50 46h4v4H50zM62 46h4v4H62zM74 46h4v4H74zM82 46h4v4H82zM12 54h4v4H12zM24 54h4v4H24zM36 54h4v4H36zM46 54h4v4H46zM58 54h4v4H58zM68 54h4v4H68zM80 54h4v4H80zM18 62h4v4H18zM30 62h4v4H30zM42 62h4v4H42zM52 62h4v4H52zM64 62h4v4H64zM76 62h4v4H76zM86 62h4v4H86zM38 74h4v4H38zM48 74h4v4H48zM60 74h4v4H60zM72 74h4v4H72zM84 74h4v4H84zM40 82h4v4H40zM52 82h4v4H52zM64 82h4v4H64zM76 82h4v4H76z'/></g></svg>";

function rawQr(title, desc, tone = 'dossier') {
  const t = getMarketTone(tone);
  return `<section class="custom-page-preset-section cp-theme-block" data-raw-only="qrcode" style="display:flex;align-items:center;gap:16px;padding:18px;border-radius:20px;background:${t.surface};color:${t.text};box-shadow:0 14px 34px ${t.shadow};border:1px solid ${t.border};"><section style="flex:1;min-width:0;"><section data-name="title1" class="title-edit title1" style="font-size:18px;line-height:24px;font-weight:900;color:${t.text};">${title}</section><section data-name="desc1" class="desc-edit desc1" style="margin-top:8px;font-size:13px;line-height:22px;color:${t.muted};">${desc}</section></section><section style="flex-shrink:0;padding:10px;border-radius:14px;background:#fff;border:1px solid ${t.border};"><img src="${MARKET_QR_PLACEHOLDER_SRC}" alt="二维码" data-cp-qrcode-img="1" style="width:96px;height:96px;min-width:96px;min-height:96px;max-width:96px;max-height:96px;aspect-ratio:1;object-fit:contain;display:block;"/></section></section>`;
}

function rawResource(title, items, tone = 'dossier') {
  const t = getMarketTone(tone);
  return `<section class="custom-page-preset-section cp-theme-block" data-raw-only="resource" style="padding:18px;border-radius:20px;background:${t.surface};color:${t.text};border:1px solid ${t.border};box-shadow:0 12px 30px ${t.shadow};"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:${t.text};">${title}</section><section style="margin-top:14px;display:grid;gap:9px;">${items
    .map(
      (item, index) =>
        `<section class="nav-list" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 14px;border-radius:14px;background:${t.subtle};"><section><section data-name="title${index + 2}" class="title-edit title${index + 2}" style="font-size:14px;font-weight:900;color:${t.text};">${item}</section><section data-name="desc${index + 2}" class="desc-edit desc${index + 2}" style="margin-top:3px;font-size:12px;color:${t.muted};">可替换为文件、链接、视频或专栏资料</section></section><section data-name="btn${index + 1}" class="btn-edit btn${index + 1}" style="font-size:12px;font-weight:900;color:${t.accent};">领取</section></section>`
    )
    .join('')}</section></section>`;
}

function rawFaq(title, items, tone = 'dossier') {
  const t = getMarketTone(tone);
  return `<section class="custom-page-preset-section cp-theme-block just-list" data-raw-only="faq" style="padding:18px;border-radius:20px;background:${t.surface};color:${t.text};box-shadow:0 12px 30px ${t.shadow};border:1px solid ${t.border};"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:${t.text};">${title}</section>${items
    .map(
      (item, index) =>
        `<section class="nav-list no-link" style="margin-top:12px;padding:13px 0;border-top:1px solid ${t.border};"><section data-name="title${index + 2}" class="title-edit title${index + 2}" style="font-size:15px;font-weight:900;color:${t.text};">${item.q}</section><section data-name="desc${index + 2}" class="desc-edit desc${index + 2}" style="margin-top:5px;font-size:12px;line-height:20px;color:${t.muted};">${item.a}</section></section>`
    )
    .join('')}</section>`;
}

function rawStats(title, stats, tone = 'dossier') {
  const t = getMarketTone(tone);
  return `<section class="custom-page-preset-section cp-theme-block" data-raw-only="stats" style="padding:18px;border-radius:20px;background:${t.surface};color:${t.text};box-shadow:0 12px 30px ${t.shadow};border:1px solid ${t.border};"><section data-name="title1" class="title-edit title1" style="font-size:20px;font-weight:900;color:${t.text};">${title}</section><section style="margin-top:14px;display:grid;grid-template-columns:repeat(${stats.length},1fr);gap:10px;">${stats
    .map(
      (stat, index) =>
        `<section style="padding:14px 10px;border-radius:14px;background:${t.subtle};text-align:center;"><section data-name="title${index + 2}" class="title-edit title${index + 2}" style="font-size:24px;font-weight:900;color:${t.accent};">${stat.value}</section><section data-name="desc${index + 2}" class="desc-edit desc${index + 2}" style="margin-top:4px;font-size:12px;line-height:18px;color:${t.muted};">${stat.label}</section></section>`
    )
    .join('')}</section></section>`;
}

function marketBottomNav() {
  return `<nav class="cp-bottom-nav" data-gjs-type="bottom-nav" data-pages="page-home,page-content,page-resource,page-contact" data-raw-only="bottom-nav" style="position:fixed;bottom:0;left:0;right:0;height:78px;background:rgba(255,255,255,.96);border-top:1px solid color-mix(in srgb,var(--cp-theme-primary,#3f76fc) 12%,#e8e8e8);display:flex;z-index:100;box-shadow:0 -10px 28px rgba(15,23,42,.08);padding-bottom:18px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);"><div class="cp-nav-item active nav-list not-link" data-target-page="page-home" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:var(--cp-theme-primary,#3f76fc);padding-top:8px;"><span style="font-size:20px;line-height:1;">⌂</span><span style="font-size:11px;margin-top:4px;font-weight:800;">首页</span></div><div class="cp-nav-item nav-list not-link" data-target-page="page-content" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:#8a8f98;padding-top:8px;"><span style="font-size:20px;line-height:1;">▶</span><span style="font-size:11px;margin-top:4px;font-weight:700;">内容</span></div><div class="cp-nav-item nav-list not-link" data-target-page="page-resource" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:#8a8f98;padding-top:8px;"><span style="font-size:20px;line-height:1;">▣</span><span style="font-size:11px;margin-top:4px;font-weight:700;">资料</span></div><div class="cp-nav-item nav-list not-link" data-target-page="page-contact" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:#8a8f98;padding-top:8px;"><span style="font-size:20px;line-height:1;">✆</span><span style="font-size:11px;margin-top:4px;font-weight:700;">咨询</span></div></nav>`;
}

function applyMarketRawOnlyOverrides(templates) {
  const rawBottomNav = marketBottomNav();
  const overrides = new Map([
    [
      'util-product-manual',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: PRODUCT_MANUAL_HERO },
              { type: 'raw', html: PRODUCT_MANUAL_PARAMS },
              {
                type: 'raw',
                html: rawVideo(
                  '步骤视频',
                  '安装、使用、维护、故障排查按顺序观看，适合贴包装和设备机身。',
                  'MANUAL VIDEO'
                )
              },
              {
                type: 'raw',
                html: rawFaq('常见问题', [
                  {
                    q: '型号不一致怎么办？',
                    a: '先核对设备铭牌和批次，再选择对应教程。'
                  },
                  {
                    q: '售后需要哪些信息？',
                    a: '准备型号、购买凭证、故障现象和联系方式。'
                  }
                ])
              },
              {
                type: 'raw',
                html: rawQr(
                  '售后咨询二维码',
                  '长按识别二维码，联系售后或保存到说明书物料。'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'topic-installation-guide',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: INSTALLATION_HERO },
              { type: 'raw', html: INSTALLATION_STEPS },
              {
                type: 'raw',
                html: rawVideo(
                  '步骤视频导览',
                  '每一步可以替换为视频或图文说明，用户按工单顺序完成。',
                  'STEP VIDEO',
                  'workbench'
                )
              },
              {
                type: 'raw',
                html: rawFaq(
                  '注意事项',
                  [
                    { q: '安装前', a: '确认工具、配件、环境和安全边界。' },
                    { q: '安装后', a: '复查牢固度、运行状态和常见错误。' }
                  ],
                  'workbench'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '扫码保存步骤',
                  '适合贴在包装、门店、设备旁，方便再次查看。',
                  'workbench'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'lp-trial-course-signup',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: TRIAL_COURSE_HERO },
              { type: 'raw', html: TRIAL_AUDIENCE },
              {
                type: 'raw',
                html: rawVideo(
                  '试看课程',
                  '默认放 1 到 3 节试看，让用户先判断课程质量。',
                  'TRIAL',
                  'ticket'
                )
              },
              {
                type: 'raw',
                html: rawStats(
                  '讲师与课程背书',
                  [
                    { value: '12', label: '章节' },
                    { value: '48h', label: '课时' },
                    { value: '4.9', label: '评分' }
                  ],
                  'ticket'
                )
              },
              {
                type: 'raw',
                html: rawResource(
                  '讲师介绍',
                  ['讲师资历', '代表课程', '试看答疑'],
                  'ticket'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '报名表单',
                  '姓名、手机号、意向课程，字段保持克制。',
                  'card',
                  'ticket'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '保存课程入口 QR',
                  '适合海报、社群和招生物料投放。',
                  'ticket'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'portal-training-catalog',
      {
        bottomNavId: null,
        bottomNavHtml: rawBottomNav,
        pages: [
          {
            chunks: [
              { type: 'raw', html: TRAINING_CATALOG_HERO },
              { type: 'raw', html: TRAINING_AUTH_NOTICE },
              {
                type: 'raw',
                html: rawVideo(
                  '章节目录',
                  '选择专栏后承接系统课程、授权课程和学习进度。',
                  'CATALOG',
                  'console'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawVideo(
                  '课程内容',
                  '课程按章节、阶段或分类组织，支持试看与授权状态表达。',
                  'LESSON',
                  'console'
                )
              },
              {
                type: 'raw',
                html: rawFaq(
                  '学习提醒',
                  [
                    {
                      q: '未授权怎么办？',
                      a: '提交申请后管理员会开通课程权限。'
                    },
                    { q: '如何继续学习？', a: '回到学习进度，进入下一课。' }
                  ],
                  'gallery'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawResource(
                  '课程资料下载',
                  ['讲义资料', '练习附件', '回放入口'],
                  'console'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '保存学习入口 QR',
                  '用于海报、社群和纸质资料投放。',
                  'console'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: createCTA(
                  '需要开通课程权限？',
                  '留下姓名、手机号和课程需求，管理员会尽快联系你。',
                  '提交申请'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '权限申请表单',
                  '用于申请学习权限和订阅更新提醒。',
                  'dashed',
                  'triage'
                )
              },
              {
                type: 'raw',
                html: rawQr('咨询顾问二维码', '扫码联系课程管理员。', 'console')
              }
            ]
          }
        ]
      }
    ],
    [
      'topic-restaurant-training',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: RESTAURANT_TRAINING_HERO },
              { type: 'raw', html: RESTAURANT_SOP },
              {
                type: 'raw',
                html: rawVideo(
                  '步骤视频',
                  '备料、腌制、烹饪、出餐，每一步都能替换为真实视频。',
                  'COOKING',
                  'kitchen'
                )
              },
              {
                type: 'raw',
                html: rawResource(
                  '配方资料分组',
                  ['标准配方', '采购清单', '开店资料'],
                  'gallery'
                )
              },
              {
                type: 'raw',
                html: rawResource(
                  '门店运营',
                  ['流量策略', '收银系统', '设备清洗维护'],
                  'gallery'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '咨询入口',
                  '领取配方资料、咨询培训或加盟开店。',
                  'card',
                  'kitchen'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '保存门店培训 QR',
                  '适合贴在后厨、门店培训墙和加盟资料包。'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'topic-internal-training-pack',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: INTERNAL_TRAINING_HERO },
              { type: 'raw', html: INTERNAL_TRAINING_RESOURCES },
              {
                type: 'raw',
                html: rawVideo(
                  '企业内训专栏',
                  '制度宣贯、岗位 SOP、安全教育和渠道培训集中学习。',
                  'INTERNAL',
                  'briefcase'
                )
              },
              {
                type: 'raw',
                html: rawResource(
                  '资料下载',
                  ['制度文件', '检查清单', '考核材料'],
                  'briefcase'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '管理员联系方式',
                  '扫码联系管理员，处理授权和资料更新。',
                  'briefcase'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'form-benefit-registration',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: BENEFIT_HERO },
              { type: 'raw', html: BENEFIT_FLOW },
              {
                type: 'raw',
                html: rawVideo(
                  '权益视频讲解',
                  '登记后观看权益说明、服务流程和注意事项。',
                  'BENEFIT',
                  'benefit'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '登记表单',
                  '客户填姓名、手机号、服务需求；业务经理填姓名、工号、机构。',
                  'card',
                  'benefit'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '业务经理咨询',
                  '扫码咨询业务经理或客服。',
                  'benefit'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'util-after-sales-center',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: AFTER_SALES_HERO },
              { type: 'raw', html: AFTER_SALES_HELP },
              {
                type: 'raw',
                html: rawVideo(
                  '解决视频',
                  '常见售后问题配短视频，用户按步骤完成处理。',
                  'FIX VIDEO',
                  'triage'
                )
              },
              {
                type: 'raw',
                html: rawFaq(
                  '常见售后 FAQ',
                  [
                    {
                      q: '什么时候提交售后信息？',
                      a: '自助排查无效时再提交，客服可更快定位问题。'
                    },
                    {
                      q: '保修政策怎么看？',
                      a: '先看保修范围、凭证要求和服务时间。'
                    }
                  ],
                  'triage'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '提交售后信息',
                  '提交型号、故障现象、购买凭证和联系方式。',
                  'dashed',
                  'triage'
                )
              },
              {
                type: 'raw',
                html: rawQr('联系客服', '在线客服 9:00-22:00。', 'triage')
              }
            ]
          }
        ]
      }
    ],
    [
      'form-event-resource-pack',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: EVENT_PACK_HERO },
              { type: 'raw', html: EVENT_PACK_INFO },
              {
                type: 'raw',
                html: rawStats(
                  '嘉宾介绍 / 活动亮点',
                  [
                    { value: '3', label: '主题分享' },
                    { value: '6', label: '资料包' },
                    { value: '1', label: '会后回放' }
                  ],
                  'event'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '立即报名表单',
                  '姓名、手机号、公司、参会人数，字段不超过 5 个。',
                  'dashed',
                  'triage'
                )
              },
              {
                type: 'raw',
                html: rawResource(
                  '资料下载',
                  ['会议课件', '白皮书', '回放链接'],
                  'event'
                )
              },
              {
                type: 'raw',
                html: rawVideo(
                  '会后回放',
                  '活动结束后继续承接回看和资料留存。',
                  'REPLAY',
                  'event'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '保存活动入口 QR',
                  '用于邀请海报、签到台、会后资料包和回放投放。'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'portal-dealer-store-training',
      {
        bottomNavId: null,
        bottomNavHtml: rawBottomNav,
        pages: [
          {
            chunks: [
              { type: 'raw', html: DEALER_TRAINING_HERO },
              { type: 'raw', html: DEALER_TRAINING_MODULES },
              {
                type: 'raw',
                html: rawVideo(
                  '门店培训专栏',
                  '产品卖点、话术、陈列和安装视频统一培训。',
                  'PLAYBOOK',
                  'retail'
                )
              },
              {
                type: 'raw',
                html: rawResource(
                  '考核资料',
                  ['销售话术卡', '陈列检查表', '培训题库'],
                  'gallery'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawVideo(
                  '内容训练',
                  '适合导购、经销商和销售团队按岗位学习。',
                  'TRAINING',
                  'retail'
                )
              },
              { type: 'raw', html: DEALER_TRAINING_MODULES }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawResource(
                  '考核资料下载',
                  ['题库', '打卡表', '门店物料'],
                  'retail'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '保存培训入口 QR',
                  '用于门店海报、培训群和经销商资料。',
                  'retail'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: createCTA(
                  '需要门店培训支持？',
                  '提交门店城市、培训人数和咨询方向，品牌培训顾问会跟进。',
                  '预约培训顾问'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '培训咨询表单',
                  '收集城市、人数、岗位和咨询方向。',
                  'card',
                  'retail'
                )
              },
              {
                type: 'raw',
                html: rawQr('培训顾问二维码', '扫码联系培训顾问。', 'retail')
              }
            ]
          }
        ]
      }
    ],
    [
      'portal-service-matrix',
      {
        bottomNavId: null,
        bottomNavHtml: rawBottomNav,
        pages: [
          {
            chunks: [
              { type: 'raw', html: SERVICE_MATRIX_HERO },
              { type: 'raw', html: SERVICE_MATRIX_BLOCK },
              {
                type: 'raw',
                html: createCTA(
                  '需要组合方案？',
                  '留下需求，顾问会按行业和阶段给出服务组合建议。',
                  '商务咨询'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawResource(
                  '服务分类',
                  ['诊断咨询', '方案落地', '持续运营'],
                  'solution'
                )
              },
              {
                type: 'raw',
                html: rawFaq('合作流程', [
                  { q: '第一步', a: '需求沟通和现状诊断。' },
                  { q: '第二步', a: '方案确认、交付实施和复盘。' }
                ])
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawStats(
                  '客户案例',
                  [
                    { value: '12', label: '行业案例' },
                    { value: '86%', label: '复购客户' },
                    { value: '4w+', label: '线索沉淀' }
                  ],
                  'solution'
                )
              },
              {
                type: 'raw',
                html: rawVideo(
                  '案例讲解',
                  '展示行业背景、执行过程和成果数据。',
                  'CASE',
                  'solution'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: createCTA(
                  '获取服务组合建议',
                  '告诉我们行业、规模和当前目标，顾问会给出适合的服务路径。',
                  '商务咨询'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '商务咨询表单',
                  '收集行业、规模、目标和联系方式。',
                  'card',
                  'solution'
                )
              },
              {
                type: 'raw',
                html: rawQr('商务顾问二维码', '扫码联系商务顾问。', 'solution')
              }
            ]
          }
        ]
      }
    ],
    [
      'portfolio-personal',
      {
        bottomNavId: null,
        pages: [
          {
            chunks: [
              { type: 'raw', html: PERSONAL_PORTFOLIO },
              { type: 'raw', html: PERSONAL_WORKS },
              {
                type: 'raw',
                html: rawVideo(
                  '视频作品',
                  '短片、剪辑、商业项目和幕后拆解。',
                  'SHOWREEL',
                  'gallery'
                )
              },
              {
                type: 'raw',
                html: rawFaq(
                  '经历时间线',
                  [
                    { q: '2026', a: '完成作品集更新，开放合作联系。' },
                    { q: '2025', a: '参与商业项目、课程作业和展览。' }
                  ],
                  'gallery'
                )
              },
              {
                type: 'raw',
                html: rawQr(
                  '联系我二维码',
                  '邮箱、微信、社媒主页和合作说明。',
                  'gallery'
                )
              }
            ]
          }
        ]
      }
    ],
    [
      'portfolio-brand-cases',
      {
        bottomNavId: null,
        bottomNavHtml: rawBottomNav,
        pages: [
          {
            chunks: [
              { type: 'raw', html: BRAND_CASE_HERO },
              { type: 'raw', html: BRAND_CASE_FLOW },
              {
                type: 'raw',
                html: rawStats(
                  '成果数据',
                  [
                    { value: '320%', label: '线索增长' },
                    { value: '18', label: '项目节点' },
                    { value: '7', label: '复用方法' }
                  ],
                  'gallery'
                )
              },
              {
                type: 'raw',
                html: createCTA(
                  '想做类似项目？',
                  '发送行业、目标和预算范围，我们会给你一份案例拆解建议。',
                  '商务联系'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawVideo(
                  '案例内容列表',
                  '按客户、行业、阶段组织案例内容。',
                  'CASE LIST',
                  'case'
                )
              },
              {
                type: 'raw',
                html: rawFaq(
                  '复盘结论',
                  [
                    { q: '策略', a: '先确定业务目标，再设计内容路径。' },
                    { q: '执行', a: '把过程、成果和商务入口放在同一链路。' }
                  ],
                  'gallery'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: rawResource(
                  '项目资料下载',
                  ['项目过程拆解', '案例资料包', '商务介绍 PDF'],
                  'case'
                )
              },
              { type: 'raw', html: BRAND_CASE_FLOW },
              {
                type: 'raw',
                html: rawQr(
                  '保存案例入口 QR',
                  '用于招商、展会和商务物料。',
                  'case'
                )
              }
            ]
          },
          {
            chunks: [
              {
                type: 'raw',
                html: createCTA(
                  '想做类似项目？',
                  '发送行业、目标和预算范围，我们会给你一份案例拆解建议。',
                  '商务联系'
                )
              },
              {
                type: 'raw',
                html: rawForm(
                  '商务联系表单',
                  '收集行业、目标、预算范围和联系方式。',
                  'card',
                  'case'
                )
              },
              {
                type: 'raw',
                html: rawQr('商务联系二维码', '扫码联系商务顾问。', 'case')
              }
            ]
          }
        ]
      }
    ]
  ]);

  for (const template of templates) {
    const override = overrides.get(template.id);
    if (override) {
      Object.assign(template, override);
    }
  }
}

// ─── Template definitions ──────────────────────────────────────────────────

const TEMPLATES = [
  //
  // 1. 教育培训门户
  //
  {
    id: 'portal-edu',
    name: '教育培训门户',
    category: '多页门户',
    themeId: 'ocean',
    tags: ['教育', '培训', '课程', '讲师', '学员'],
    description:
      '适合在线课程平台、培训机构首页。覆盖课程展示、讲师背书、学员反馈与报名引导，开箱即是一套可上线的招生门户。',
    pageCount: 3,
    bottomNavId: 'bottom-nav-02',
    pages: [
      // Page 1: 首页
      {
        chunks: [
          { type: 'raw', html: HERO_EDU },
          { type: 'preset', id: 'image-11', note: '三列学习模块入口' },
          { type: 'preset', id: 'title-10', note: '课程分区标题' },
          { type: 'preset', id: 'image-07', note: '大师课主视觉' },
          { type: 'preset', id: 'video-12', note: '讲师权威视频' },
          { type: 'preset', id: 'content-22', note: '课程亮点编号卡' },
          { type: 'preset', id: 'image-24', note: '学员反馈三列' },
          { type: 'preset', id: 'content-06', note: '适合谁学' },
          { type: 'preset', id: 'content-16', note: '常见问题折叠' },
          { type: 'preset', id: 'route-48', note: '报名咨询双卡 CTA' }
        ]
      },
      // Page 2: 内容（分类视频列表）
      {
        chunks: [{ type: 'preset', id: 'category-video-list-tabs' }]
      },
      // Page 3: 咨询
      {
        chunks: [
          {
            type: 'raw',
            html: createCTA(
              '想了解课程方案？',
              '留下学习目标和联系方式，课程顾问会帮你匹配合适内容。',
              '咨询课程顾问'
            ),
            note: '课程咨询 CTA'
          },
          { type: 'preset', id: 'viewer-form-ribbon', note: '课程咨询表单' },
          { type: 'preset', id: 'qrcode-05', note: '课程顾问二维码' }
        ]
      }
    ]
  },

  //
  // 2. 企业品牌官网
  //
  {
    id: 'portal-enterprise',
    name: '企业品牌官网',
    category: '多页门户',
    themeId: 'cyan',
    tags: ['企业', '品牌', '官网', 'B2B'],
    description:
      '适合企业官网、品牌主页、B2B 形象站。首页/产品/服务/咨询四页结构，自带企业 Hero、核心数据、客户案例与商务入口。',
    pageCount: 4,
    bottomNavId: 'bottom-nav-01',
    pages: [
      // Page 1: 首页
      {
        chunks: [
          { type: 'raw', html: HERO_ENTERPRISE },
          { type: 'preset', id: 'title-10', note: '企业介绍中英' },
          { type: 'preset', id: 'content-05', note: '公司简介' },
          { type: 'preset', id: 'profile-stats-grid', note: '核心数据' },
          { type: 'preset', id: 'route-10', note: '核心服务四宫格' },
          { type: 'preset', id: 'video-01', note: '企业宣传片' },
          { type: 'preset', id: 'image-10', note: '典型案例' },
          { type: 'preset', id: 'route-48', note: '商务合作入口' }
        ]
      },
      // Page 2: 产品
      {
        chunks: [
          { type: 'preset', id: 'title-04', note: '产品中心胶囊标题' },
          { type: 'preset', id: 'route-08', note: '场景应用导航' },
          { type: 'preset', id: 'route-11', note: '六宫格图标导航' },
          { type: 'preset', id: 'route-23', note: '主推产品组合' }
        ]
      },
      // Page 3: 服务
      {
        chunks: [
          { type: 'preset', id: 'title-55', note: '服务分区标题' },
          { type: 'preset', id: 'content-66', note: '三步服务流程' },
          { type: 'preset', id: 'route-11', note: '服务亮点六宫格' },
          { type: 'preset', id: 'content-28', note: '联系方式' }
        ]
      },
      // Page 4: 咨询
      {
        chunks: [
          {
            type: 'raw',
            html: createCTA(
              '需要商务合作？',
              '提交公司、需求和联系方式，团队会给出合作建议。',
              '商务咨询'
            ),
            note: '商务合作 CTA'
          },
          { type: 'preset', id: 'viewer-form-accent', note: '商务咨询表单' },
          { type: 'preset', id: 'qrcode-10', note: '商务顾问二维码' },
          { type: 'preset', id: 'content-28', note: '联系方式' }
        ]
      }
    ]
  },

  //
  // 3. 电商带货商城
  //
  {
    id: 'portal-ecommerce',
    name: '电商带货商城',
    category: '多页门户',
    themeId: 'red',
    tags: ['电商', '商城', '带货', '直播', '促销'],
    description:
      '适合商品主页、电商活动、直播带货。自带限时倒计时条、八宫格品类、双列商品卡与购买咨询页，突出购买转化。',
    pageCount: 3,
    bottomNavId: 'bottom-nav-03',
    pages: [
      // Page 1: 首页
      {
        chunks: [
          { type: 'raw', html: HERO_ECOM_COUNTDOWN },
          { type: 'preset', id: 'route-21', note: '活动大横幅' },
          { type: 'preset', id: 'route-12', note: '八宫格品类导航' },
          { type: 'preset', id: 'title-41', note: '新品推荐标题' },
          { type: 'preset', id: 'video-02', note: '图文导购视频' },
          { type: 'preset', id: 'route-16', note: '双列图文商品' },
          { type: 'preset', id: 'image-03', note: '双列专题卡' },
          { type: 'preset', id: 'route-22', note: '主推大图跳转' }
        ]
      },
      // Page 2: 商品
      {
        chunks: [{ type: 'preset', id: 'category-video-list-tabs' }]
      },
      // Page 3: 咨询
      {
        chunks: [
          { type: 'raw', html: PRODUCT_PRICE_WHITE, note: '价格与购买利益点' },
          {
            type: 'raw',
            html: createCTA(
              '还有购买疑问？',
              '咨询库存、优惠、发货和售后政策，顾问会尽快回复。',
              '咨询购买顾问'
            ),
            note: '购买咨询 CTA'
          },
          { type: 'preset', id: 'viewer-form-card', note: '购买咨询表单' },
          { type: 'preset', id: 'qrcode-10', note: '购买顾问二维码' }
        ]
      }
    ]
  },

  //
  // 4. 个人大V微站
  //
  {
    id: 'portal-kol',
    name: '个人大V微站',
    category: '多页门户',
    themeId: 'violet',
    tags: ['KOL', '个人', '创作者', '博主', '付费'],
    description:
      '适合知识博主、行业 KOL、创作者个人主页。首页突出个人数据、代表作品、付费专栏与粉丝社群引导。',
    pageCount: 3,
    bottomNavId: 'bottom-nav-02',
    pages: [
      // Page 1: 首页
      {
        chunks: [
          { type: 'preset', id: 'profile-header-basic', note: '个人头像登录' },
          { type: 'preset', id: 'profile-stats-grid', note: '粉丝/作品/点赞' },
          { type: 'preset', id: 'content-04', note: '欢迎寄语' },
          { type: 'preset', id: 'image-18', note: '瀑布流代表作品' },
          { type: 'preset', id: 'column-3', note: 'VIP 付费专栏' },
          { type: 'preset', id: 'route-47', note: '内容分类宫格' },
          { type: 'preset', id: 'video-12', note: '权威背书视频' },
          { type: 'raw', html: CTA_KOL_COMMUNITY }
        ]
      },
      // Page 2: 内容
      {
        chunks: [{ type: 'preset', id: 'category-video-list' }]
      },
      // Page 3: 咨询
      {
        chunks: [
          { type: 'raw', html: CTA_KOL_COMMUNITY, note: '社群与合作 CTA' },
          { type: 'preset', id: 'viewer-form-card', note: '合作咨询表单' },
          { type: 'preset', id: 'qrcode-05', note: '联系主理人二维码' }
        ]
      }
    ]
  },

  //
  // 5. 知识课程售卖页
  //
  {
    id: 'lp-course',
    name: '知识课程售卖页',
    category: '单页转化',
    themeId: 'ocean',
    tags: ['课程', '知识付费', '单页', '转化'],
    description:
      '单页课程详情转化页。从课程 Hero、亮点、大纲、讲师、学员见证到定价 CTA，一条完整的学习者决策链路。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'image-20', note: '课程主图 Hero' },
          { type: 'preset', id: 'content-17', note: '编号课程亮点' },
          { type: 'preset', id: 'content-67', note: '四步学习路径' },
          { type: 'preset', id: 'image-21', note: '讲师介绍卡' },
          { type: 'preset', id: 'content-06', note: '适合谁学' },
          { type: 'preset', id: 'image-24', note: '学员口碑三列' },
          { type: 'preset', id: 'content-62', note: '课前准备承诺' },
          { type: 'preset', id: 'video-15', note: '定价转化黑卡' },
          { type: 'raw', html: CTA_COURSE_BOTTOM }
        ]
      }
    ]
  },

  //
  // 6. 训练营招募页
  //
  {
    id: 'lp-camp',
    name: '训练营招募页',
    category: '单页转化',
    themeId: 'forest',
    tags: ['训练营', '招募', '集训', '报名'],
    description:
      '单页训练营招募落地页。三步路径 + 周次时间轴 + 开营信息 + 福利说明，强化报名紧迫感。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'image-35', note: '训练营 Hero 头图' },
          { type: 'preset', id: 'content-66', note: '三步学习路径' },
          { type: 'preset', id: 'content-69', note: '周次里程碑时间轴' },
          { type: 'preset', id: 'content-25', note: '模块课程安排' },
          { type: 'preset', id: 'image-21', note: '讲师介绍' },
          { type: 'preset', id: 'video-14', note: '学员成果见证' },
          { type: 'preset', id: 'route-55', note: '三列开营信息卡' },
          { type: 'preset', id: 'route-56', note: '编号福利说明' },
          { type: 'raw', html: CTA_CAMP_SIGNUP }
        ]
      }
    ]
  },

  //
  // 7. 单品发售页
  //
  {
    id: 'lp-product',
    name: '单品发售页',
    category: '单页转化',
    themeId: 'white',
    tags: ['单品', '3C', '发售', '新品', '极简'],
    description:
      '发布会风格的单品发售单页。大屏视频、极简主副标、参数、卖点打勾与价格卡，适合 3C、消费电子、新品上市。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'video-01', note: '大屏主视觉视频' },
          { type: 'preset', id: 'title-22', note: '极简主副标' },
          { type: 'preset', id: 'route-20', note: '产品组合陈列' },
          { type: 'preset', id: 'title-58', note: '商品参数标题' },
          { type: 'preset', id: 'content-19', note: '卖点勾点列表' },
          { type: 'preset', id: 'image-24', note: '用户评价' },
          { type: 'raw', html: PRODUCT_PRICE_WHITE }
        ]
      }
    ]
  },

  //
  // 8. 年度工作汇报
  //
  {
    id: 'topic-report',
    name: '年度工作汇报',
    category: '专题聚合',
    themeId: 'ocean',
    tags: ['年报', '汇报', '总结', '简报', '数据'],
    description:
      '正式的年度汇报专题单页。含数据总览、部门摘要、图集、核心结论与明年规划，适合公司年报、项目复盘。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-09', note: '会议记录式主标题' },
          { type: 'preset', id: 'profile-stats-grid', note: '年度关键数据' },
          { type: 'preset', id: 'content-11', note: '核心结论观点' },
          { type: 'preset', id: 'route-35', note: '部门摘要卡' },
          { type: 'preset', id: 'image-19', note: '四图工作图集' },
          { type: 'preset', id: 'image-34', note: '成果展示组合' },
          { type: 'preset', id: 'content-66', note: '明年三步规划' },
          { type: 'preset', id: 'content-45', note: '汇报总结收尾' }
        ]
      }
    ]
  },

  //
  // 9. 品牌故事馆
  //
  {
    id: 'topic-brand',
    name: '品牌故事馆',
    category: '专题聚合',
    themeId: 'rose',
    tags: ['品牌', '故事', '历程', '匠心', '视觉'],
    description:
      '品牌沉浸式叙事专题页。Hero + 理念 + 匠心 + 历程时间轴 + 创始人访谈，适合品牌宣传、重要产品故事。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-74', note: '品牌故事 Hero' },
          { type: 'preset', id: 'title-40', note: '品牌理念双语' },
          { type: 'preset', id: 'content-29', note: '引号装饰品牌观点' },
          { type: 'preset', id: 'title-21', note: '匠心工艺标题' },
          { type: 'preset', id: 'content-69', note: '品牌成长里程碑' },
          { type: 'preset', id: 'video-06', note: '创始人访谈视频' },
          { type: 'preset', id: 'route-20', note: '产品陈列卡' },
          { type: 'preset', id: 'route-52', note: '关注品牌 CTA' }
        ]
      }
    ]
  },

  //
  // 10. 客户服务中心 (FAQ)
  //
  {
    id: 'util-faq',
    name: '客户服务中心',
    category: '工具服务',
    themeId: 'cyan',
    tags: ['FAQ', '客服', '帮助中心', '服务支持'],
    description:
      '客户服务与帮助中心单页。FAQ 折叠、常见问题分类、资料下载与在线客服联系，适合客服支持、帮助文档首页。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-14', note: '帮助中心主标题' },
          { type: 'preset', id: 'content-16', note: 'FAQ 折叠列表' },
          { type: 'preset', id: 'route-50', note: '常见问题快捷导航' },
          { type: 'preset', id: 'content-63', note: '温馨提醒' },
          { type: 'preset', id: 'route-59', note: '资料下载卡' },
          { type: 'preset', id: 'video-08', note: '悬浮视频教学' },
          { type: 'raw', html: FAQ_CONTACT_BAR }
        ]
      }
    ]
  },

  //
  // 11. 信息采集 · 盛典邀请函（衬线 + 深色金箔）
  //
  {
    id: 'form-invite-gala',
    name: '盛典邀请函报名',
    category: '信息采集',
    themeId: 'gold',
    tags: ['邀请函', '盛典', '活动报名', '年会', '晚宴'],
    description:
      '深色衬线风格的年度盛典邀请函单页。金色线描装饰 + 时间地点着装三行信息 + 票据虚线边框表单，适合品牌晚宴、颁奖典礼、尊享活动邀请。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-71', note: '盛典邀请函主视觉' },
          { type: 'raw', html: INFO_GALA_DETAILS, note: '时间地点着装信息条' },
          { type: 'preset', id: 'viewer-form-dashed', note: '虚线票据风表单' }
        ]
      }
    ]
  },

  //
  // 12. 信息采集 · 新品发布预约（深空科技感）
  //
  {
    id: 'form-launch-event',
    name: '新品发布预约',
    category: '信息采集',
    themeId: 'violet',
    tags: ['新品', '发布会', '预约', '直播', '科技'],
    description:
      '深空科技感的新品发布预约单页。超大数字视觉 + 胶囊信息标签 + 三项权益亮点 + 顶部色带表单，适合新品发布、产品直播、线上见面会预约。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-72', note: '深空科技主视觉' },
          { type: 'raw', html: INFO_LAUNCH_HIGHLIGHTS, note: '三项权益亮点' },
          { type: 'preset', id: 'viewer-form-ribbon', note: '顶部色带预约表单' }
        ]
      }
    ]
  },

  //
  // 13. 信息采集 · 社群招募（暖阳自然摄影）
  //
  {
    id: 'form-community-join',
    name: '社群招募报名',
    category: '信息采集',
    themeId: 'gold',
    tags: ['社群', '招募', '社区', '共创', '加入'],
    description:
      '暖阳自然摄影底图的社群招募单页。全屏背景图 + 大标题 + 社群权益 01 02 03 + 光晕聚焦表单，适合学习社群、共创社区、训练营招募。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-73', note: '社群招募主视觉' },
          { type: 'raw', html: INFO_COMMUNITY_BENEFITS, note: '社群权益' },
          { type: 'preset', id: 'viewer-form-halo', note: '光晕表单' }
        ]
      }
    ]
  },

  //
  // 14. 专题聚合 · 文旅目的地（衬线迷雾风）
  //
  {
    id: 'topic-travel-destination',
    name: '文旅目的地介绍',
    category: '专题聚合',
    themeId: 'forest',
    tags: ['文旅', '旅游', '攻略', '路线', '目的地'],
    description:
      '衬线迷雾风格的文旅目的地专题单页。深绿金线英文标识 + 超大宋体中文主题 + 空心圆点小节标题 + 三时段行程时间线，适合旅游路线介绍、城市特辑、文化探访。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-75', note: '迷雾衬线 Hero' },
          { type: 'preset', id: 'content-72', note: '空心圆点小节' },
          { type: 'raw', html: TRAVEL_INTRO_PARAGRAPH, note: '衬线正文段落' },
          { type: 'preset', id: 'image-19', note: '风景图集四格' },
          { type: 'preset', id: 'content-75', note: '三时段行程时间线' },
          { type: 'preset', id: 'content-66', note: '必看亮点三步' },
          { type: 'preset', id: 'qrcode-07', note: '邀请函式关注 QR' }
        ]
      }
    ]
  },

  //
  // 15. 工具服务 · 产品防伪溯源（深棕金 · 警示状态）
  //
  {
    id: 'util-anti-counterfeit',
    name: '产品防伪溯源',
    category: '工具服务',
    themeId: 'gold',
    tags: ['溯源', '防伪', '扫码', '质检', '品牌'],
    description:
      '深棕金质感的商品溯源结果页。暗色品牌 Hero + 溯源码 + 橙色异常告警条 + 扫码次数/地点统计 + 防伪说明，适合酒水、食品、奢品、保健品扫码落地页。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-76', note: '深棕金品牌 Hero' },
          { type: 'preset', id: 'content-73', note: '橙色异常告警条' },
          { type: 'preset', id: 'content-74', note: '扫码统计三行' },
          { type: 'preset', id: 'content-05', note: '品牌与产地简介' },
          { type: 'preset', id: 'content-76', note: '防伪说明卡' },
          { type: 'preset', id: 'qrcode-10', note: '官方客服咨询 QR' }
        ]
      }
    ]
  },

  //
  // 16. 单页转化 · 老字号店铺（中国红喜庆）
  //
  {
    id: 'lp-heritage-store',
    name: '老字号店铺',
    category: '单页转化',
    themeId: 'red',
    tags: ['餐饮', '老字号', '开业', '活动', '到店'],
    description:
      '中国红喜庆风格的老字号/老店单页。双色波纹店招条 + 超大宋体描边标题 + 深色招牌菜品大卡 + 到店优惠横条，适合餐饮老店、节日开业、会员活动宣传。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-77', note: '十年口碑大字 Hero' },
          { type: 'preset', id: 'route-60', note: '招牌菜品大卡' },
          { type: 'preset', id: 'route-16', note: '双列今日特惠' },
          { type: 'preset', id: 'image-24', note: '顾客好评三列' },
          { type: 'preset', id: 'content-28', note: '门店联系方式' },
          { type: 'preset', id: 'route-61', note: '到店 CTA 横条' }
        ]
      }
    ]
  },

  //
  // 17. 工具服务 · 公众号关注引导（清新使用指南）
  //
  {
    id: 'util-follow-public',
    name: '公众号关注引导',
    category: '工具服务',
    themeId: 'cyan',
    tags: ['公众号', '关注', '二维码', '指南', '引流'],
    description:
      '清新薄荷色的使用指南/公众号关注单页。斜向箭头装饰 Hero + 四角取景二维码卡 + 三步操作流程，适合产品说明页、公众号引流、官方指南、扫码关注落地页。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-78', note: '薄荷箭头 Hero' },
          { type: 'preset', id: 'content-04', note: '产品简介欢迎语' },
          { type: 'preset', id: 'content-77', note: '使用三步流程' },
          { type: 'preset', id: 'qrcode-11', note: '公众号关注四角取景 QR' },
          { type: 'preset', id: 'content-28', note: '官方联系方式' }
        ]
      }
    ]
  },

  //
  // 19. 沉浸背景 · 健身训练营（暗色能量 / 冲击字）
  //
  {
    id: 'immersive-fitness',
    name: '健身训练营沉浸页',
    category: '沉浸背景',
    themeId: 'red',
    tags: ['健身', '训练营', '全屏背景', '沉浸', '课程'],
    description:
      '通栏人像深色照片 × 超大衬线冲击字，无边框 Hero + 核心课程 / 本周训练表 / 立即加入 CTA。工具栏「背景图」按钮一键换图。适合健身工作室、训练营招募、私教课程主页。',
    pageCount: 1,
    bottomNavId: null,
    bodyBackgroundUrl: IMMERSIVE_BG_FITNESS_URL,
    pages: [
      {
        chunks: [
          { type: 'raw', html: IMMERSIVE_FITNESS, note: '整屏背景 · 健身主题' }
        ]
      }
    ]
  },

  //
  // 20. 沉浸背景 · 民宿精品客栈（暖金衬线）
  //
  {
    id: 'immersive-homestay',
    name: '民宿沉浸预订页',
    category: '沉浸背景',
    themeId: 'gold',
    tags: ['民宿', '精品住宿', '全屏背景', '沉浸', '预订'],
    description:
      '黄昏暖光通栏背景 × 衬线编辑体，无边框"把日子 住成风景"意境主视觉 + 六间房型 / 步行 5 分钟圈 / 查看空房 CTA。工具栏「背景图」按钮一键换图。适合民宿、精品酒店、茶馆、度假村品牌站。',
    pageCount: 1,
    bottomNavId: null,
    bodyBackgroundUrl: IMMERSIVE_BG_FITNESS_URL,
    pages: [
      {
        chunks: [
          { type: 'raw', html: IMMERSIVE_HOMESTAY, note: '整屏背景 · 民宿主题' }
        ]
      }
    ]
  },

  //
  // 21. 沉浸背景 · 婚礼邀请函（柔粉古典衬线 + RSVP）
  //
  {
    id: 'immersive-wedding-invite',
    name: '婚礼邀请函沉浸页',
    category: '沉浸背景',
    themeId: 'rose',
    tags: ['婚礼', '邀请函', 'RSVP', '全屏背景', '沉浸'],
    description:
      '柔粉通栏花卉背景 × 古典衬线斜体新人姓名 + 日月年三柱大字，流程时间线 / 场地交通 / 出席 RSVP 双按钮。工具栏「背景图」按钮一键换图。适合婚礼邀请、嘉宾回函、纪念日活动。',
    pageCount: 1,
    bottomNavId: null,
    bodyBackgroundUrl: IMMERSIVE_BG_FITNESS_URL,
    pages: [
      {
        chunks: [
          { type: 'raw', html: IMMERSIVE_WEDDING, note: '整屏背景 · 婚礼主题' }
        ]
      }
    ]
  },

  //
  // 22. 沉浸背景 · 潮牌限量发售（紫夜霓虹 / 单色冲击字）
  //
  {
    id: 'immersive-fashion-drop',
    name: '潮牌发售沉浸页',
    category: '沉浸背景',
    themeId: 'violet',
    tags: ['潮牌', '发售', '限量', '全屏背景', '倒计时'],
    description:
      '紫夜通栏照片 × 92px 极粗无衬线冲击字 + 四段倒计时 + 四宫格新品 + 三城门店 + 优先购 CTA。工具栏「背景图」按钮一键换图。适合潮牌 Drop 发售、限量胶囊、球鞋登记、艺术联名活动。',
    pageCount: 1,
    bottomNavId: null,
    bodyBackgroundUrl: IMMERSIVE_BG_FITNESS_URL,
    pages: [
      {
        chunks: [
          { type: 'raw', html: IMMERSIVE_FASHION, note: '整屏背景 · 潮牌主题' }
        ]
      }
    ]
  },

  //
  // 18. 单页转化 · 餐厅今日菜单（深黑金分组）
  //
  {
    id: 'lp-restaurant-menu',
    name: '餐厅今日菜单',
    category: '单页转化',
    themeId: 'gold',
    tags: ['餐厅', '菜单', '点单', '西餐', '堂食'],
    description:
      '深黑金质感的餐厅今日菜单单页。衬线中英双语 Hero + 小食 / 主菜 / 饮品三个分组卡 + 每道菜三栏布局（缩略 · 名称英文 · 价格）+ 提前预定 CTA，适合西餐厅、精致小馆、酒吧主题菜单。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'preset', id: 'title-79', note: '深黑金菜单 Hero' },
          {
            type: 'preset',
            id: 'route-62',
            note: '小食分组 · 可复制改为其他分类'
          },
          {
            type: 'raw',
            html: MENU_CATEGORY_MAINS,
            note: '主菜分组（示例内容）'
          },
          {
            type: 'raw',
            html: MENU_CATEGORY_DRINKS,
            note: '饮品分组（示例内容）'
          },
          { type: 'raw', html: MENU_CTA_RESERVE, note: '预定优惠条' }
        ]
      }
    ]
  },

  //
  // 23. 工具服务 · 产品说明书二维码
  //
  {
    id: 'util-product-manual',
    name: '产品说明书二维码',
    category: '工具服务',
    themeId: 'cyan',
    tags: ['产品说明', '说明书', '售后', '步骤视频', 'FAQ'],
    description:
      '适合产品包装、设备机身和纸质说明书扫码查看。内置产品参数、步骤视频、常见问题和售后入口，让用户先自助解决问题。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: PRODUCT_MANUAL_HERO, note: '说明书 Hero' },
          { type: 'raw', html: PRODUCT_MANUAL_PARAMS, note: '产品参数' },
          { type: 'preset', id: 'content-77', note: '产品使用三步' },
          { type: 'preset', id: 'video-08', note: '步骤视频说明' },
          { type: 'preset', id: 'content-16', note: '常见问题' },
          { type: 'preset', id: 'qrcode-10', note: '售后咨询二维码' }
        ]
      }
    ]
  },

  //
  // 24. 专题聚合 · 安装步骤教程
  //
  {
    id: 'topic-installation-guide',
    name: '安装步骤教程',
    category: '专题聚合',
    themeId: 'gold',
    tags: ['安装教程', '操作流程', '步骤视频', '工具准备', '排查'],
    description:
      '适合雨刷、设备、菜品制作和各类操作流程。用时间轴组织准备工具、步骤视频、注意事项和失败排查，比普通说明书更强调顺序和完成感。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: INSTALLATION_HERO, note: '安装步骤 Hero' },
          { type: 'raw', html: INSTALLATION_STEPS, note: '步骤时间轴' },
          { type: 'preset', id: 'video-05', note: '步骤视频导览' },
          { type: 'preset', id: 'content-63', note: '注意事项' },
          { type: 'preset', id: 'qrcode-08', note: '扫码保存步骤' }
        ]
      }
    ]
  },

  //
  // 25. 单页转化 · 课程试看报名页
  //
  {
    id: 'lp-trial-course-signup',
    name: '课程试看报名页',
    category: '单页转化',
    themeId: 'ocean',
    tags: ['课程报名', '试看', '招生', '职业培训', '信息采集'],
    description:
      '适合公开课、职业培训、餐饮技术课和学科复习。首屏讲清课程收益，承接试看视频、讲师背书和报名表单。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: TRIAL_COURSE_HERO, note: '试看报名 Hero' },
          { type: 'raw', html: TRIAL_AUDIENCE, note: '适合人群' },
          { type: 'preset', id: 'video-11', note: '课程大纲导学' },
          { type: 'preset', id: 'video-12', note: '讲师介绍与试看' },
          { type: 'preset', id: 'image-24', note: '学员反馈' },
          { type: 'preset', id: 'viewer-form-ribbon', note: '报名表单' }
        ]
      }
    ]
  },

  //
  // 26. 多页门户 · 培训课程目录
  //
  {
    id: 'portal-training-catalog',
    name: '培训课程目录',
    category: '多页门户',
    themeId: 'violet',
    tags: ['课程目录', '授权观看', '系统课程', '学习进度', '资料下载'],
    description:
      '适合系统课程、内部培训和付费授权课程。四页结构覆盖课程介绍、章节内容、资料下载和咨询入口，默认表达密码/指定用户/订阅等授权状态。',
    pageCount: 4,
    bottomNavId: 'bottom-nav-06',
    pages: [
      {
        chunks: [
          { type: 'raw', html: TRAINING_CATALOG_HERO, note: '课程目录 Hero' },
          { type: 'raw', html: TRAINING_AUTH_NOTICE, note: '授权观看说明' },
          { type: 'preset', id: 'column-2', note: '章节目录' },
          { type: 'preset', id: 'route-59', note: '课程资料下载' },
          {
            type: 'raw',
            html: createCTA(
              '需要授权观看？',
              '提交申请后管理员会为你开通课程权限。',
              '申请学习权限'
            ),
            note: '授权 CTA'
          }
        ]
      },
      {
        chunks: [{ type: 'preset', id: 'category-video-list-tabs' }]
      },
      {
        chunks: [
          { type: 'preset', id: 'title-55', note: '资料中心标题' },
          { type: 'preset', id: 'route-59', note: '课程资料下载' },
          { type: 'raw', html: TRAINING_AUTH_NOTICE, note: '授权与学习说明' },
          { type: 'preset', id: 'qrcode-08', note: '保存学习入口 QR' }
        ]
      },
      {
        chunks: [
          {
            type: 'raw',
            html: createCTA(
              '需要开通课程权限？',
              '留下姓名、手机号和课程需求，管理员会尽快联系你。',
              '提交申请'
            ),
            note: '咨询申请 CTA'
          },
          { type: 'preset', id: 'viewer-form-accent', note: '权限申请表单' },
          { type: 'preset', id: 'qrcode-05', note: '咨询顾问二维码' }
        ]
      }
    ]
  },

  //
  // 27. 专题聚合 · 餐饮门店教学
  //
  {
    id: 'topic-restaurant-training',
    name: '餐饮门店教学',
    category: '专题聚合',
    themeId: 'red',
    tags: ['餐饮', '菜品SOP', '配方资料', '门店培训', '加盟咨询'],
    description:
      '适合菜品制作、门店培训、餐饮老板课程和开店资料领取。强调可复制落地：菜品 SOP、标准配方、出餐标准、开店清单和咨询入口。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          {
            type: 'raw',
            html: RESTAURANT_TRAINING_HERO,
            note: '餐饮教学 Hero'
          },
          { type: 'raw', html: RESTAURANT_SOP, note: '菜品 SOP' },
          { type: 'preset', id: 'video-05', note: '步骤视频' },
          { type: 'preset', id: 'route-62', note: '配方资料分组' },
          {
            type: 'raw',
            html: createCTA(
              '领取开店与配方资料',
              '采购清单、成本测算、设备清单和门店运营资料一次领取。',
              '领取配方资料'
            ),
            note: '资料领取 CTA'
          },
          { type: 'preset', id: 'viewer-form-accent', note: '咨询入口' }
        ]
      }
    ]
  },

  //
  // 28. 专题聚合 · 企业内训资料包
  //
  {
    id: 'topic-internal-training-pack',
    name: '企业内训资料包',
    category: '专题聚合',
    themeId: 'white',
    tags: ['企业内训', '内部资料', '资料下载', '员工学习', '授权'],
    description:
      '适合员工学习、门店培训、渠道资料和制度宣贯。统一放置视频、文件、学习说明、授权说明和管理员联系方式。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: INTERNAL_TRAINING_HERO, note: '内训资料 Hero' },
          {
            type: 'raw',
            html: INTERNAL_TRAINING_RESOURCES,
            note: '资料下载与授权说明'
          },
          { type: 'preset', id: 'column-4', note: '企业内训专栏' },
          { type: 'preset', id: 'route-59', note: '资料下载' },
          { type: 'preset', id: 'content-28', note: '管理员联系方式' }
        ]
      }
    ]
  },

  //
  // 29. 信息采集 · 权益说明登记页
  //
  {
    id: 'form-benefit-registration',
    name: '权益说明登记页',
    category: '信息采集',
    themeId: 'forest',
    tags: ['权益登记', '保险', '医疗健康', '会员权益', '信息采集'],
    description:
      '适合保险、医疗健康、会员权益和客户服务包。先讲清权益价值、服务流程和使用条件，再让客户或业务经理登记后观看。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: BENEFIT_HERO, note: '权益登记 Hero' },
          { type: 'raw', html: BENEFIT_FLOW, note: '服务流程' },
          { type: 'preset', id: 'video-08', note: '权益视频讲解' },
          { type: 'preset', id: 'viewer-form-card', note: '登记表单' },
          { type: 'preset', id: 'qrcode-05', note: '业务经理咨询' }
        ]
      }
    ]
  },

  //
  // 30. 工具服务 · 售后服务中心
  //
  {
    id: 'util-after-sales-center',
    name: '售后服务中心',
    category: '工具服务',
    themeId: 'cyan',
    tags: ['售后服务', '自助排查', '保修政策', '客服', '维修'],
    description:
      '适合产品售后、维修保养和客服自助。整合问题分类、解决视频、保修政策、提交售后信息和联系客服入口。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: AFTER_SALES_HERO, note: '售后中心 Hero' },
          { type: 'raw', html: AFTER_SALES_HELP, note: '自助排查' },
          { type: 'preset', id: 'route-50', note: '问题分类' },
          { type: 'preset', id: 'content-16', note: '常见售后 FAQ' },
          { type: 'preset', id: 'viewer-form-dashed', note: '提交售后信息' },
          { type: 'raw', html: FAQ_CONTACT_BAR, note: '联系客服' }
        ]
      }
    ]
  },

  //
  // 31. 信息采集 · 活动报名资料包
  //
  {
    id: 'form-event-resource-pack',
    name: '活动报名资料包',
    category: '信息采集',
    themeId: 'gold',
    tags: ['活动报名', '会议资料', '资料下载', '回放', '信息采集'],
    description:
      '适合活动报名、会议资料和会后回放。报名、议程、嘉宾介绍、资料下载和会后回放一页承接。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: EVENT_PACK_HERO, note: '活动资料包 Hero' },
          { type: 'raw', html: EVENT_PACK_INFO, note: '活动议程' },
          { type: 'preset', id: 'image-24', note: '嘉宾介绍 / 活动亮点' },
          { type: 'preset', id: 'viewer-form-ribbon', note: '立即报名表单' },
          { type: 'preset', id: 'route-59', note: '资料下载' },
          { type: 'preset', id: 'video-10', note: '会后回放' }
        ]
      }
    ]
  },

  //
  // 32. 多页门户 · 经销商/门店培训
  //
  {
    id: 'portal-dealer-store-training',
    name: '经销商/门店培训',
    category: '多页门户',
    themeId: 'red',
    tags: ['经销商', '门店培训', '销售话术', '陈列标准', '考核资料'],
    description:
      '适合品牌方向门店、经销商和销售人员培训。四页结构覆盖卖点、话术、陈列/安装视频、考核资料和咨询入口。',
    pageCount: 4,
    bottomNavId: 'bottom-nav-06',
    pages: [
      {
        chunks: [
          { type: 'raw', html: DEALER_TRAINING_HERO, note: '门店培训 Hero' },
          {
            type: 'raw',
            html: DEALER_TRAINING_MODULES,
            note: '销售话术与陈列标准'
          },
          { type: 'preset', id: 'column-4', note: '门店培训专栏' },
          { type: 'preset', id: 'route-59', note: '考核资料' }
        ]
      },
      {
        chunks: [{ type: 'preset', id: 'category-video-list-tabs' }]
      },
      {
        chunks: [
          { type: 'preset', id: 'title-55', note: '资料中心标题' },
          { type: 'preset', id: 'route-59', note: '考核资料下载' },
          { type: 'raw', html: DEALER_TRAINING_MODULES, note: '卖点话术复盘' },
          { type: 'preset', id: 'qrcode-08', note: '保存培训入口 QR' }
        ]
      },
      {
        chunks: [
          {
            type: 'raw',
            html: createCTA(
              '需要门店培训支持？',
              '提交门店城市、培训人数和咨询方向，品牌培训顾问会跟进。',
              '预约培训顾问'
            ),
            note: '培训咨询 CTA'
          },
          { type: 'preset', id: 'viewer-form-ribbon', note: '培训咨询表单' },
          { type: 'preset', id: 'qrcode-10', note: '培训顾问二维码' }
        ]
      }
    ]
  },

  //
  // 33. 多页门户 · 服务矩阵介绍页
  //
  {
    id: 'portal-service-matrix',
    name: '服务矩阵介绍页',
    category: '多页门户',
    themeId: 'ocean',
    tags: ['服务矩阵', 'B2B', '解决方案', '客户案例', '商务咨询'],
    description:
      '适合 B2B 服务、软件服务、咨询服务和解决方案集合。用多页结构讲清服务矩阵、客户案例、合作流程和商务咨询。',
    pageCount: 4,
    bottomNavId: 'bottom-nav-06',
    pages: [
      {
        chunks: [
          { type: 'raw', html: SERVICE_MATRIX_HERO, note: '服务矩阵 Hero' },
          { type: 'raw', html: SERVICE_MATRIX_BLOCK, note: '服务矩阵' },
          { type: 'preset', id: 'route-10', note: '服务模块入口' },
          {
            type: 'raw',
            html: createCTA(
              '需要组合方案？',
              '留下需求，顾问会按行业和阶段给出服务组合建议。',
              '商务咨询'
            ),
            note: '商务咨询 CTA'
          }
        ]
      },
      {
        chunks: [
          { type: 'preset', id: 'title-55', note: '服务分类标题' },
          { type: 'preset', id: 'content-66', note: '合作流程' },
          { type: 'preset', id: 'route-11', note: '服务分流' }
        ]
      },
      {
        chunks: [
          { type: 'preset', id: 'title-10', note: '客户案例标题' },
          { type: 'preset', id: 'image-10', note: '客户案例' },
          { type: 'preset', id: 'content-11', note: '案例结论' }
        ]
      },
      {
        chunks: [
          {
            type: 'raw',
            html: createCTA(
              '获取服务组合建议',
              '告诉我们行业、规模和当前目标，顾问会给出适合的服务路径。',
              '商务咨询'
            ),
            note: '商务咨询 CTA'
          },
          { type: 'preset', id: 'viewer-form-accent', note: '商务咨询表单' },
          { type: 'preset', id: 'qrcode-10', note: '商务顾问二维码' }
        ]
      }
    ]
  },

  //
  // 34. 沉浸背景 · 个人作品集
  //
  {
    id: 'portfolio-personal',
    name: '个人作品集',
    category: '沉浸背景',
    themeId: 'violet',
    tags: ['个人作品集', '作品展示', '视频作品', '个人主页', '联系方式'],
    description:
      '适合个人主页、学生作品、设计师和视频作品展示。暗色沉浸主视觉突出个人介绍、代表作品、经历奖项和联系方式。',
    pageCount: 1,
    bottomNavId: null,
    pages: [
      {
        chunks: [
          { type: 'raw', html: PERSONAL_PORTFOLIO, note: '个人作品集 Hero' },
          { type: 'raw', html: PERSONAL_WORKS, note: '代表作品' },
          { type: 'preset', id: 'image-18', note: '瀑布流作品集' },
          { type: 'preset', id: 'video-09', note: '视频作品' },
          { type: 'preset', id: 'content-69', note: '经历时间线' },
          { type: 'preset', id: 'qrcode-09', note: '联系我二维码' }
        ]
      }
    ]
  },

  //
  // 35. 多页门户 · 品牌案例展示
  //
  {
    id: 'portfolio-brand-cases',
    name: '品牌案例展示',
    category: '多页门户',
    themeId: 'forest',
    tags: ['品牌案例', '项目展示', '客户背书', '成果数据', '商务联系'],
    description:
      '适合企业案例、项目展示、客户背书和招商介绍。展示项目背景、执行过程、成果数据和商务联系，偏转化而不是泛品牌官网。',
    pageCount: 4,
    bottomNavId: 'bottom-nav-06',
    pages: [
      {
        chunks: [
          { type: 'raw', html: BRAND_CASE_HERO, note: '品牌案例 Hero' },
          { type: 'raw', html: BRAND_CASE_FLOW, note: '项目过程' },
          { type: 'preset', id: 'profile-stats-grid', note: '成果数据' },
          { type: 'preset', id: 'image-10', note: '品牌案例列表' },
          {
            type: 'raw',
            html: createCTA(
              '想做类似项目？',
              '发送行业、目标和预算范围，我们会给你一份案例拆解建议。',
              '商务联系'
            ),
            note: '商务联系 CTA'
          }
        ]
      },
      {
        chunks: [
          { type: 'preset', id: 'category-video-list', note: '案例内容列表' },
          { type: 'preset', id: 'content-11', note: '复盘结论' }
        ]
      },
      {
        chunks: [
          { type: 'preset', id: 'title-55', note: '案例资料标题' },
          { type: 'preset', id: 'route-59', note: '项目资料下载' },
          { type: 'raw', html: BRAND_CASE_FLOW, note: '项目过程拆解' },
          { type: 'preset', id: 'qrcode-08', note: '保存案例入口 QR' }
        ]
      },
      {
        chunks: [
          {
            type: 'raw',
            html: createCTA(
              '想做类似项目？',
              '发送行业、目标和预算范围，我们会给你一份案例拆解建议。',
              '商务联系'
            ),
            note: '商务联系 CTA'
          },
          { type: 'preset', id: 'viewer-form-card', note: '商务联系表单' },
          { type: 'preset', id: 'qrcode-05', note: '商务联系二维码' }
        ]
      }
    ]
  }
];

// ─── Build & write ─────────────────────────────────────────────────────────

applyMarketRawOnlyOverrides(TEMPLATES);
assertReferencesExist(TEMPLATES);

const MARKET_RESEARCH_TEMPLATE_IDS = [
  'util-product-manual',
  'topic-installation-guide',
  'lp-trial-course-signup',
  'portal-training-catalog',
  'topic-restaurant-training',
  'topic-internal-training-pack',
  'form-benefit-registration',
  'util-after-sales-center',
  'form-event-resource-pack',
  'portal-dealer-store-training',
  'portal-service-matrix',
  'portfolio-personal',
  'portfolio-brand-cases'
];

const priorityById = new Map(
  MARKET_RESEARCH_TEMPLATE_IDS.map((id, index) => [id, index])
);

const built = TEMPLATES.map((t, sourceIndex) => ({
  id: t.id,
  name: t.name,
  category: t.category,
  themeId: t.themeId,
  tags: t.tags,
  description: t.description,
  pageCount: t.pageCount,
  bodyBackgroundUrl: t.bodyBackgroundUrl || '',
  html: buildMultiPageHtml(t),
  sourceIndex
})).sort((a, b) => {
  const aPriority = priorityById.get(a.id);
  const bPriority = priorityById.get(b.id);
  if (aPriority != null && bPriority != null) return aPriority - bPriority;
  if (aPriority != null) return -1;
  if (bPriority != null) return 1;
  return a.sourceIndex - b.sourceIndex;
});

const OUT = 'src/pages/custom-page/page-templates.ts';

let ts = `// Auto-generated by generate-templates.mjs.
//
// Curated template catalogue. Each template carries industry metadata so the
// picker dialog can group/filter/search, and the canvas can auto-switch to
// the matching preset theme on apply.
//
// DO NOT edit this file by hand. Adjust generate-templates.mjs instead and
// re-run: node generate-templates.mjs
export interface PageTemplate {
  /** Stable identifier. */
  id: string;
  /** Display name (sidebar / card title). */
  name: string;
  /** Picker group (\`多页门户\` / \`单页转化\` / \`专题聚合\` / \`工具服务\` / \`信息采集\` / \`沉浸背景\`). */
  category: string;
  /** Preset theme id to apply automatically on confirm. */
  themeId: string;
  /** Free-text tags used by the search box. */
  tags: string[];
  /** Short description shown on each card and in detail preview. */
  description: string;
  /** 1 for single-page templates, 2+ for multi-page with bottom nav. */
  pageCount: number;
  /**
   * 可选：通栏画布背景图 URL。应用模版时 editor 会把它写入画布 body 的
   * \`background-image\`（cover · 居中 · 不重复），用户可通过工具栏"背景图"
   * 按钮从素材库替换。未声明时表示该模版不强制背景图，应用时会清除遗留背景。
   */
  bodyBackgroundUrl?: string;
  /** Ready-to-paste HTML (all preset ids resolved). */
  html: string;
}

export const TEMPLATE_CATEGORIES = [
  '多页门户',
  '单页转化',
  '专题聚合',
  '工具服务',
  '信息采集',
  '沉浸背景'
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const PAGE_TEMPLATES: PageTemplate[] = [
`;

built.forEach((t, i) => {
  const escapedHtml = t.html.replace(/\\/g, '\\\\').replace(/`/g, '\\`');
  const bodyBgLine = t.bodyBackgroundUrl
    ? `    bodyBackgroundUrl: '${t.bodyBackgroundUrl}',\n`
    : '';
  ts += `  {
    id: '${t.id}',
    name: '${t.name}',
    category: '${t.category}',
    themeId: '${t.themeId}',
    tags: [${t.tags.map((tag) => `'${tag}'`).join(', ')}],
    description: '${t.description.replace(/'/g, "\\'")}',
    pageCount: ${t.pageCount},
${bodyBgLine}    html: \`${escapedHtml}\`
  }${i === built.length - 1 ? '' : ','}\n`;
});

ts += `];\n`;

fs.writeFileSync(OUT, ts);
console.log(`✓ Generated ${built.length} templates → ${OUT}`);
console.log(
  '  ' + built.map((t) => `${t.id}(${t.category},${t.themeId})`).join('  ')
);
