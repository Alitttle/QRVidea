import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const vue = readFileSync(
  join(__dirname, '../src/pages/account/account-info.vue'),
  'utf8'
);

function formItemBlock(src: string, prop: string, nextProp: string): string {
  const start = src.indexOf(`prop="${prop}"`);
  const end = src.indexOf(`prop="${nextProp}"`);
  assert.notEqual(start, -1, `missing prop=${prop}`);
  assert.notEqual(end, -1, `missing prop=${nextProp}`);
  assert.ok(end > start, `${prop} should appear before ${nextProp}`);
  return src.slice(start, end);
}

test(
  'company name and phone inputs are editable on account info',
  { timeout: 5000 },
  () => {
    const orgBlock = formItemBlock(vue, 'orgName', 'contactName');
    assert.equal(/\breadonly\b/.test(orgBlock), false);
    assert.equal(/\bdisabled\b/.test(orgBlock), false);

    const phoneBlock = formItemBlock(vue, 'contactPhone', 'industry');
    assert.equal(/\breadonly\b/.test(phoneBlock), false);
    assert.equal(/\bdisabled\b/.test(phoneBlock), false);
  }
);

test(
  'account info reloads user from API after save and on enter',
  { timeout: 5000 },
  () => {
    assert.match(vue, /getUserInfo\(true\)/);
    assert.match(vue, /patchUserInfo\(accountFormToUserPatch\(form\.value\)\)/);
  }
);
