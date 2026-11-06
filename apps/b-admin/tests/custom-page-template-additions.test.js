/**
 * Requires Node.js 22+ for TypeScript import (strip types).
 * Run: node --experimental-strip-types --test tests/custom-page-template-additions.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { PAGE_TEMPLATES } from '../src/pages/custom-page/page-templates.ts';

const expectedTemplates = [
  {
    id: 'util-product-manual',
    name: '产品说明书二维码',
    category: '工具服务',
    markers: ['查看使用步骤', '联系售后', '产品参数', '常见问题'],
    visualSignature: 'visual-product-dossier',
    backgroundImage: 'product-bg-01.png'
  },
  {
    id: 'topic-installation-guide',
    name: '安装步骤教程',
    category: '专题聚合',
    markers: ['开始第一步', '准备工具', '失败排查', '第 1 步'],
    visualSignature: 'visual-assembly-workbench',
    backgroundImage: 'tutorial-bg-02.png'
  },
  {
    id: 'lp-trial-course-signup',
    name: '课程试看报名页',
    category: '单页转化',
    markers: ['先试听一节', '立即报名', '适合人群', 'viewer-form'],
    visualSignature: 'visual-open-class-ticket',
    backgroundImage: 'course-bg-03.png'
  },
  {
    id: 'portal-training-catalog',
    name: '培训课程目录',
    category: '多页门户',
    markers: ['授权观看', '章节目录', '申请学习权限', 'page-contact'],
    visualSignature: 'visual-learning-console',
    backgroundImage: 'training-bg-04.png'
  },
  {
    id: 'topic-restaurant-training',
    name: '餐饮门店教学',
    category: '专题聚合',
    markers: ['开始学习', '领取配方资料', '菜品 SOP', '出餐标准'],
    visualSignature: 'visual-kitchen-sop',
    backgroundImage: 'food-bg-05.png'
  },
  {
    id: 'topic-internal-training-pack',
    name: '企业内训资料包',
    category: '专题聚合',
    markers: ['开始学习', '资料下载', '授权说明', '管理员'],
    visualSignature: 'visual-internal-briefcase',
    backgroundImage: 'training-bg-06.png'
  },
  {
    id: 'form-benefit-registration',
    name: '权益说明登记页',
    category: '信息采集',
    markers: ['登记后观看', '服务流程', 'viewer-form', '业务经理'],
    visualSignature: 'visual-benefit-card',
    backgroundImage: 'healthcare-bg-07.png'
  },
  {
    id: 'util-after-sales-center',
    name: '售后服务中心',
    category: '工具服务',
    markers: ['自助排查', '保修政策', '提交售后信息', '联系客服'],
    visualSignature: 'visual-service-triage',
    backgroundImage: 'service-bg-08.png'
  },
  {
    id: 'form-event-resource-pack',
    name: '活动报名资料包',
    category: '信息采集',
    markers: ['立即报名', '活动议程', '资料下载', '会后回放'],
    visualSignature: 'visual-event-pass',
    backgroundImage: 'invite-bg-09.png'
  },
  {
    id: 'portal-dealer-store-training',
    name: '经销商/门店培训',
    category: '多页门户',
    markers: ['销售话术', '陈列标准', '考核资料', 'page-contact'],
    visualSignature: 'visual-retail-playbook',
    backgroundImage: 'stores-bg-10.png'
  },
  {
    id: 'portal-service-matrix',
    name: '服务矩阵介绍页',
    category: '多页门户',
    markers: ['服务矩阵', '客户案例', '合作流程', '商务咨询'],
    visualSignature: 'visual-solution-map',
    backgroundImage: 'matrix-bg-11.png'
  },
  {
    id: 'portfolio-personal',
    name: '个人作品集',
    category: '沉浸背景',
    markers: ['代表作品', '联系我', '作品集', '经历'],
    visualSignature: 'visual-gallery-studio',
    backgroundImage: 'work-bg-12.png'
  },
  {
    id: 'portfolio-brand-cases',
    name: '品牌案例展示',
    category: '多页门户',
    markers: ['品牌案例', '项目过程', '成果数据', '商务联系'],
    visualSignature: 'visual-case-theater',
    backgroundImage: 'brand-bg-13.png'
  }
];

test('market research template additions are available in the template catalogue', () => {
  const byId = new Map(
    PAGE_TEMPLATES.map((template) => [template.id, template])
  );

  assert.ok(PAGE_TEMPLATES.length >= 35);
  assert.deepEqual(
    PAGE_TEMPLATES.slice(0, expectedTemplates.length).map(
      (template) => template.id
    ),
    expectedTemplates.map((template) => template.id)
  );

  for (const expected of expectedTemplates) {
    const template = byId.get(expected.id);

    assert.ok(template, `${expected.id} should exist`);
    assert.equal(template.name, expected.name);
    assert.equal(template.category, expected.category);
    assert.ok(template.description.length > 20);
    assert.ok(template.tags.length >= 4);
    assert.ok(template.pageCount >= 1);

    for (const marker of expected.markers) {
      assert.match(template.html, new RegExp(marker));
    }
  }
});

test('market research templates use distinct visual systems', () => {
  const byId = new Map(
    PAGE_TEMPLATES.map((template) => [template.id, template])
  );
  const signatures = new Set();

  for (const expected of expectedTemplates) {
    const template = byId.get(expected.id);

    assert.ok(template, `${expected.id} should exist`);
    assert.match(template.html, new RegExp(expected.visualSignature));
    assert.ok(
      !signatures.has(expected.visualSignature),
      `${expected.visualSignature} should be unique`
    );
    signatures.add(expected.visualSignature);
  }
});

test('market research templates use generated background images in first module', () => {
  const byId = new Map(
    PAGE_TEMPLATES.map((template) => [template.id, template])
  );

  for (const expected of expectedTemplates) {
    const template = byId.get(expected.id);

    assert.ok(template, `${expected.id} should exist`);
    assert.match(template.html, new RegExp(expected.backgroundImage));
    assert.match(template.html, /background-size:cover/);
  }
});

test('market research templates do not reuse preset component filler', () => {
  const byId = new Map(
    PAGE_TEMPLATES.map((template) => [template.id, template])
  );
  const presetFillerMarkers = [
    '没有设计基础',
    'Python 数据分析实战课',
    '张教授',
    '双击选择',
    '推荐模块',
    'STEP 1 · 长按识别',
    '企鹅牌红酒',
    '口碑商家',
    '企业培训',
    '培训视频第一集'
  ];

  for (const expected of expectedTemplates) {
    const template = byId.get(expected.id);

    assert.ok(template, `${expected.id} should exist`);
    for (const marker of presetFillerMarkers) {
      assert.doesNotMatch(
        template.html,
        new RegExp(marker),
        `${expected.id} should not contain preset filler: ${marker}`
      );
    }
  }
});

test('market research templates keep QR save capability', () => {
  const byId = new Map(
    PAGE_TEMPLATES.map((template) => [template.id, template])
  );

  for (const expected of expectedTemplates) {
    const template = byId.get(expected.id);

    assert.ok(template, `${expected.id} should exist`);
    assert.match(
      template.html,
      /data-cp-qrcode-img="1"/,
      `${expected.id} should include a QR save/download block`
    );
  }
});

test('new multi-page market templates use business navigation instead of profile pages', () => {
  const multiPageIds = [
    'portal-training-catalog',
    'portal-dealer-store-training',
    'portal-service-matrix',
    'portfolio-brand-cases'
  ];
  const byId = new Map(
    PAGE_TEMPLATES.map((template) => [template.id, template])
  );

  for (const id of multiPageIds) {
    const template = byId.get(id);

    assert.ok(template, `${id} should exist`);
    assert.equal(template.pageCount, 4);
    assert.match(
      template.html,
      /data-pages="page-home,page-content,page-resource,page-contact"/
    );
    assert.match(template.html, />资料</);
    assert.match(template.html, />咨询</);
    assert.doesNotMatch(template.html, /data-page-id="page-profile"/);
    assert.doesNotMatch(template.html, />我的</);
  }
});

test('generated page templates do not use profile-style bottom navigation', () => {
  for (const template of PAGE_TEMPLATES) {
    assert.doesNotMatch(template.html, /data-page-id="page-profile"/);
    assert.doesNotMatch(template.html, /data-target-page="page-profile"/);
    assert.doesNotMatch(template.html, />我的</);
  }
});

test('market research template additions are defined in the generator source', () => {
  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'generate-templates.mjs'),
    'utf8'
  );

  for (const expected of expectedTemplates) {
    assert.match(source, new RegExp(`id: '${expected.id}'`));
    assert.match(source, new RegExp(`name: '${expected.name}'`));
  }
});
