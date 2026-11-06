/**
 * 图文编辑器：去掉 GrapesJS comment 节点，避免进入编辑页 classList.add 崩溃。
 * Run: timeout 20s node --experimental-strip-types --test tests/custom-page-sanitize-gjs-project-data.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const editorSrc = fs.readFileSync(
  path.join(root, 'src/pages/custom-page/editor.vue'),
  'utf8'
);

const { isGjsProjectData, sanitizeGjsProjectData } = await import(
  '../src/pages/custom-page/tools/sanitize-gjs-project-data.ts'
);

test('isGjsProjectData requires pages array', () => {
  assert.equal(isGjsProjectData(null), false);
  assert.equal(isGjsProjectData('<div></div>'), false);
  assert.equal(isGjsProjectData({ styles: [] }), false);
  assert.equal(isGjsProjectData({ pages: [] }), true);
});

test('sanitizeGjsProjectData strips nested type:comment from frames', () => {
  const project = {
    styles: [{ selectors: [], selectorsAdd: 'body', style: { color: 'red' } }],
    pages: [
      {
        frames: [
          {
            component: {
              type: 'wrapper',
              components: [
                { type: 'text', content: 'keep' },
                { type: 'comment', content: ' 中心大按钮 ' },
                {
                  type: 'bottom-nav',
                  components: [
                    { type: 'comment', content: 'skip' },
                    { type: 'text', content: '首页' }
                  ]
                }
              ]
            }
          }
        ]
      }
    ]
  };

  const cleaned = sanitizeGjsProjectData(project);
  const root = cleaned.pages[0].frames[0].component;
  assert.equal(root.components.length, 2);
  assert.equal(root.components[0].type, 'text');
  assert.equal(root.components[1].type, 'bottom-nav');
  assert.equal(root.components[1].components.length, 1);
  assert.equal(root.components[1].components[0].content, '首页');
  assert.equal(JSON.stringify(cleaned).includes('"type":"comment"'), false);
});

test('sanitizeGjsProjectData leaves non-project payloads unchanged', () => {
  const html = '<section><!-- note --></section>';
  assert.equal(sanitizeGjsProjectData(html), html);
});

test('editor loads sanitized project JSON and does not treat parse success as HTML', () => {
  assert.match(editorSrc, /sanitizeGjsProjectData/);
  assert.match(editorSrc, /isGjsProjectData/);
  assert.match(
    editorSrc,
    /addType\('comment'[\s\S]{0,240}isComponent:\s*\(\)\s*=>\s*false/
  );
});
