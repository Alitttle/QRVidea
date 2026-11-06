import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accountFormToUserPatch,
  userInfoToAccountForm
} from '../src/pages/account/map-account-info.ts';

test(
  'userInfoToAccountForm maps get-user fields onto the account form',
  { timeout: 5000 },
  () => {
    assert.deepEqual(
      userInfoToAccountForm({
        company: 'Acme',
        name: 'Ada',
        telephone: '+52 1',
        business: '互联网和相关服务',
        teamScale: '1-50人',
        webDomain: 'https://acme.example'
      }),
      {
        orgName: 'Acme',
        contactName: 'Ada',
        contactPhone: '+52 1',
        industry: '互联网和相关服务',
        scale: '1-50人',
        website: 'https://acme.example'
      }
    );
  }
);

test(
  'accountFormToUserPatch writes back the same get-user fields',
  { timeout: 5000 },
  () => {
    assert.deepEqual(
      accountFormToUserPatch({
        orgName: 'Acme',
        contactName: 'Ada',
        contactPhone: '+52 1',
        industry: '互联网和相关服务',
        scale: '1-50人',
        website: 'https://acme.example'
      }),
      {
        company: 'Acme',
        name: 'Ada',
        telephone: '+52 1',
        business: '互联网和相关服务',
        teamScale: '1-50人',
        webDomain: 'https://acme.example'
      }
    );
  }
);
