import assert from 'node:assert/strict';
import test from 'node:test';
import { getAccountInfoSaveErrorKey } from '../src/pages/account/validate-account-info.ts';

test(
  'empty company name does not block save when contact name is filled',
  { timeout: 5000 },
  () => {
    assert.equal(
      getAccountInfoSaveErrorKey({
        orgName: '',
        contactName: '杨锡贵'
      }),
      null
    );
  }
);

test(
  'empty contact name returns i18n key instead of silent toast',
  { timeout: 5000 },
  () => {
    assert.equal(
      getAccountInfoSaveErrorKey({
        orgName: '',
        contactName: '  '
      }),
      'account_info.toast_contact_required'
    );
  }
);
