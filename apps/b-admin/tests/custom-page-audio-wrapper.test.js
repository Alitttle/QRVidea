/**
 * 图文编辑器音频用包装器承接选中/删除，避免原生 controls 抢点击。
 * Run: node --test --test-timeout=15000 tests/custom-page-audio-wrapper.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const audioSrc = fs.readFileSync(
  path.join(root, 'src/pages/custom-page/plugins/audio.ts'),
  'utf8'
);
const editorSrc = fs.readFileSync(
  path.join(root, 'src/pages/custom-page/editor.vue'),
  'utf8'
);
const handlerSrc = fs.readFileSync(
  path.join(root, 'src/pages/custom-page/plugins/material-select-handler.ts'),
  'utf8'
);
const rteSrc = fs.readFileSync(
  path.join(root, 'src/pages/custom-page/plugins/rich-text-editor.ts'),
  'utf8'
);

test('audio plugin registers polyv-audio wrapper, not a raw audio tag', () => {
  assert.match(audioSrc, /addType\('polyv-audio'/);
  assert.match(audioSrc, /polyv-audio-wrapper/);
  assert.match(audioSrc, /data-gjs-type': 'polyv-audio'/);
  assert.match(audioSrc, /pointer-events:\s*none/);
  assert.match(audioSrc, /wrapBareAudioInEditor/);
  assert.match(audioSrc, /polyv-audio-delete/);
});

test('canvas audio pointer-events CSS is editor-only, not published richTextCanvasStyles', () => {
  assert.match(rteSrc, /canvasAudioSelectCss/);
  const canvasStylesStart = rteSrc.indexOf('export const richTextCanvasStyles');
  const canvasStylesEnd = rteSrc.indexOf(
    'export const presetNavGridUndoGjsFixedHeight'
  );
  assert.ok(canvasStylesStart >= 0 && canvasStylesEnd > canvasStylesStart);
  const publishedCss = rteSrc.slice(canvasStylesStart, canvasStylesEnd);
  assert.doesNotMatch(publishedCss, /polyv-audio/);
});

test('editor registers audio plugin and block content type polyv-audio', () => {
  assert.match(editorSrc, /polyvAudioPlugin/);
  assert.match(editorSrc, /bm\.add\('audio-material'/);
  assert.match(editorSrc, /content: \{ type: 'polyv-audio' \}/);
  assert.doesNotMatch(
    editorSrc,
    /bm\.add\('audio-material'[\s\S]{0,220}tagName: 'audio'/
  );
});

test('material select writes polyv-audio instead of raw audio HTML', () => {
  assert.match(handlerSrc, /type: 'polyv-audio'/);
  assert.match(handlerSrc, /setPolyvAudioSrc/);
  assert.match(handlerSrc, /isPolyvAudioComponent/);
  assert.doesNotMatch(handlerSrc, /<audio controls src="\$\{m\.fileUrl\}"/);
});

test('isPolyvAudioComponent / wrapBareAudio helpers recognise wrapper vs bare audio', async () => {
  const mod = await import('../src/pages/custom-page/plugins/audio.ts');
  const {
    isPolyvAudioComponent,
    isBareAudioComponent,
    setPolyvAudioSrc,
    wrapBareAudioComponent
  } = mod;

  const wrapper = {
    is: (type) => type === 'polyv-audio',
    get: () => 'div',
    getAttributes: () => ({ 'data-gjs-type': 'polyv-audio' }),
    getClasses: () => ['polyv-audio-wrapper']
  };
  assert.equal(isPolyvAudioComponent(wrapper), true);
  assert.equal(isBareAudioComponent(wrapper), false);

  const kids = [];
  const parent = {
    is: () => false,
    components() {
      return {
        models: kids,
        indexOf(c) {
          return kids.indexOf(c);
        },
        add(def, opts) {
          const created = {
            is: (t) => t === 'polyv-audio',
            get: () => 'div',
            def,
            at: opts?.at
          };
          kids.splice(opts?.at ?? kids.length, 0, created);
          return created;
        }
      };
    }
  };
  const bare = {
    is: () => false,
    get: (key) => (key === 'tagName' ? 'audio' : undefined),
    getAttributes: () => ({ src: 'https://cdn.example/a.mp3' }),
    getEl() {
      throw new TypeError("Cannot read properties of undefined (reading 'filter')");
    },
    parent: () => parent,
    remove() {
      const i = kids.indexOf(bare);
      if (i >= 0) kids.splice(i, 1);
    }
  };
  kids.push(bare);
  assert.doesNotThrow(() => isPolyvAudioComponent(bare));
  assert.equal(isBareAudioComponent(bare), true);
  const wrapped = wrapBareAudioComponent(bare);
  assert.equal(isPolyvAudioComponent(wrapped), true);
  assert.equal(kids.includes(bare), false);
  assert.equal(kids.length, 1);

  const inner = {
    tagName: 'audio',
    attrs: { src: '' },
    get: (key) => (key === 'tagName' ? 'audio' : undefined),
    addAttributes(next) {
      Object.assign(this.attrs, next);
    },
    getEl: () => null
  };
  const audioWrapper = {
    is: (t) => t === 'polyv-audio',
    components: () => ({ models: [inner] })
  };
  setPolyvAudioSrc(audioWrapper, 'https://cdn.example/b.mp3');
  assert.equal(inner.attrs.src, 'https://cdn.example/b.mp3');
});
