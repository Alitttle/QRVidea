import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPaymentDocumentUrl,
  normalizePaymentDocOrigin,
  resolveCuplayerPaymentDocOrigin,
  webDomainToPaymentDocOrigin
} from '../src/utils/payment-doc-url.ts';

test('webDomainToPaymentDocOrigin strips /v4 suffix', () => {
  assert.equal(
    webDomainToPaymentDocOrigin('https://develop-3-v.cuplayer.com/v4'),
    'https://develop-3-v.cuplayer.com'
  );
  assert.equal(
    webDomainToPaymentDocOrigin('https://v.cuplayer.com/v4/'),
    'https://v.cuplayer.com'
  );
});

test('non-dev test admin uses develop-3-v.cuplayer.com', () => {
  assert.equal(
    resolveCuplayerPaymentDocOrigin({
      webDomain: 'https://develop-3-v.cuplayer.com/v4',
      isDev: false,
      windowOrigin: 'https://develop-3-v.cuplayer.com'
    }),
    'https://develop-3-v.cuplayer.com'
  );
});

test('non-dev prod admin uses v.cuplayer.com', () => {
  assert.equal(
    resolveCuplayerPaymentDocOrigin({
      webDomain: 'https://v.cuplayer.com/v4',
      isDev: false
    }),
    'https://v.cuplayer.com'
  );
});

test('non-dev pre admin uses pre-v.cuplayer.com', () => {
  assert.equal(
    resolveCuplayerPaymentDocOrigin({
      webDomain: 'https://pre-v.cuplayer.com/v4',
      isDev: false,
      windowOrigin: 'https://pre-v.cuplayer.com'
    }),
    'https://pre-v.cuplayer.com'
  );
});

test('normalizePaymentDocOrigin preserves known vod-console hosts', () => {
  assert.equal(
    normalizePaymentDocOrigin('https://develop-3-v.cuplayer.com'),
    'https://develop-3-v.cuplayer.com'
  );
  assert.equal(
    normalizePaymentDocOrigin('https://pre-v.cuplayer.com'),
    'https://pre-v.cuplayer.com'
  );
  assert.equal(
    normalizePaymentDocOrigin('https://v.cuplayer.com'),
    'https://v.cuplayer.com'
  );
});

test('dev on 127.0.0.1 uses develop-3-v.cuplayer.com', () => {
  assert.equal(
    resolveCuplayerPaymentDocOrigin({
      webDomain: 'http://127.0.0.1:8080',
      isDev: true,
      windowOrigin: 'http://127.0.0.1:8080'
    }),
    'https://develop-3-v.cuplayer.com'
  );
});

test('dev on localhost uses develop-3-v.cuplayer.com', () => {
  assert.equal(
    resolveCuplayerPaymentDocOrigin({
      webDomain: 'http://127.0.0.1:8080',
      isDev: true,
      windowOrigin: 'http://localhost:3000'
    }),
    'https://develop-3-v.cuplayer.com'
  );
});

test('dev without windowOrigin falls back to develop-3-v when WEB_DOMAIN is local', () => {
  assert.equal(
    resolveCuplayerPaymentDocOrigin({
      webDomain: 'http://127.0.0.1:8080',
      isDev: true
    }),
    'https://develop-3-v.cuplayer.com'
  );
});

test('buildPaymentDocumentUrl uses explicit origin', () => {
  assert.equal(
    buildPaymentDocumentUrl(
      {
        productId: '42',
        hiddenHeader: 'Y',
        locale: 'zh_CN'
      },
      'https://develop-3-v.cuplayer.com'
    ),
    'https://develop-3-v.cuplayer.com/front/cuplayer/payment/document?productId=42&hiddenHeader=Y&locale=zh_CN'
  );
});

test('buildPaymentDocumentUrl on pre admin uses pre-v host', () => {
  assert.equal(
    buildPaymentDocumentUrl(
      {
        type: 'package',
        productId: '3',
        quantity: '1',
        hiddenHeader: 'Y',
        hiddenBackHome: 'Y',
        locale: 'zh_CN'
      },
      resolveCuplayerPaymentDocOrigin({
        webDomain: 'https://pre-v.cuplayer.com/v4',
        isDev: false
      })
    ),
    'https://pre-v.cuplayer.com/front/cuplayer/payment/document?type=package&productId=3&quantity=1&hiddenHeader=Y&hiddenBackHome=Y&locale=zh_CN'
  );
});
