import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const componentPath = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/components/base-components/cuplayer-button.vue'
);

const customDomainPath = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/pages/account/custom-domain.vue'
);

test('cuplayer-button renders plv-loading when loading is true', () => {
  const source = readFileSync(componentPath, 'utf8');

  assert.match(source, /loading\?: boolean/);
  assert.match(source, /plv-loading v-if="loading"/);
  assert.match(
    source,
    /const isDisabled = computed\(\(\) => props\.disabled \|\| props\.loading\)/
  );
  assert.match(source, /if \(props\.loading \|\| props\.disabled\)/);
});

test('custom-domain sets submitting before validation in handleSubmit', () => {
  const source = readFileSync(customDomainPath, 'utf8');

  const handleSubmitStart = source.indexOf(
    'const handleSubmit = async () => {'
  );
  assert.ok(handleSubmitStart >= 0);

  const handleSubmitBody = source.slice(handleSubmitStart);
  const submittingIndex = handleSubmitBody.indexOf('submitting.value = true');
  const domainValidationIndex = handleSubmitBody.indexOf(
    'if (!form.aliasName.trim())'
  );

  assert.ok(submittingIndex >= 0);
  assert.ok(domainValidationIndex >= 0);
  assert.ok(
    submittingIndex < domainValidationIndex,
    'submitting should be set before domain validation'
  );
});

test('custom-domain next button binds submitting to loading', () => {
  const source = readFileSync(customDomainPath, 'utf8');

  assert.match(source, /:loading="submitting"/);
  assert.match(source, /@click="handleNextFromDomain"/);
});
