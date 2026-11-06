import test from 'node:test';
import assert from 'node:assert/strict';

import { buildViewerFormRuntimeScript } from '../src/pages/custom-page/plugins/viewer-form.ts';

test('viewer-form runtime: use existing token before guest creation', () => {
  const script = buildViewerFormRuntimeScript({
    apiHost: 'http://127.0.0.1:3010'
  });

  assert.match(
    script,
    /function submitForm\(templateId, formData\)\s*\{\s*var existing = getViewerToken\(\);\s*if \(existing\) \{/s
  );
  assert.match(script, /'x-auth-token': existing/);
});

test('viewer-form runtime: guest creation is silent xhr request', () => {
  const script = buildViewerFormRuntimeScript({
    apiHost: 'http://127.0.0.1:3010'
  });

  assert.match(script, /function fetchJsonSilent\(path, init\)/);
  assert.match(script, /new XMLHttpRequest\(\)/);
  assert.match(
    script,
    /return fetchJsonSilent\('\/auth\/web\/standalone-guest'/
  );
  assert.doesNotMatch(
    script,
    /return fetchJson\('\/auth\/web\/standalone-guest'/
  );
});

test('viewer-form runtime: token probing covers shared storage keys', () => {
  const script = buildViewerFormRuntimeScript({
    apiHost: 'http://127.0.0.1:3010'
  });

  assert.match(
    script,
    /readTokenFromStorage\(sessionStorage, 'x-auth-token'\)/
  );
  assert.match(script, /readTokenFromStorage\(localStorage, 'x-auth-token'\)/);
  assert.match(
    script,
    /readTokenFromStorage\(sessionStorage, 'viewer-token'\)/
  );
  assert.match(script, /readTokenFromStorage\(localStorage, 'viewer-token'\)/);
});

test('viewer-form runtime: image upload goes through OSS credential and sdk', () => {
  const script = buildViewerFormRuntimeScript({
    apiHost: 'http://127.0.0.1:3010'
  });

  assert.match(script, /function loadCosSdk\(\)/);
  assert.match(script, /aliyun-oss-sdk\.min\.js/);
  assert.match(script, /\/cos\/get-form-template-credential\?formTemplateId=/);
  assert.match(script, /getFormTemplateIdFromNode/);
  assert.match(script, /client\.put\(objectKey, file\)/);
});

test('viewer-form runtime: sheet mode builds bottom overlay shell', () => {
  const script = buildViewerFormRuntimeScript({ apiHost: '' });

  assert.match(script, /cp-viewer-form__sheet-shell/);
  assert.match(script, /getAttribute\('data-form-display'\)/);
  assert.match(script, /display === 'sheet'/);
});
