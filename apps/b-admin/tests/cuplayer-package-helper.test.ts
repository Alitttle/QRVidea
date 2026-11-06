import assert from 'node:assert/strict';
import test from 'node:test';

import {
  findPackageById,
  normalizeCuplayerPackageList,
  resolveLegacyProductIdFromPackageType,
  resolvePackageIdFromLegacyProductId
} from '../src/utils/cuplayer-package-helper.ts';
import { resolveCuplayerGatewayOrigin } from '../src/utils/cuplayer-gateway.ts';

const apiPackages = [
  { id: 1, name: '企业版', inner_package_id: '118' },
  { id: 2, name: '专业版', inner_package_id: '117' },
  { id: 3, name: '经典版', inner_package_id: '123' },
  { id: 12, name: '卓越版', inner_package_id: '125' }
];

test('resolveCuplayerGatewayOrigin maps develop vod host to my gateway', () => {
  assert.equal(
    resolveCuplayerGatewayOrigin('https://develop-3-v.cuplayer.com'),
    'https://develop-3-my.cuplayer.com'
  );
  assert.equal(
    resolveCuplayerGatewayOrigin('https://v.cuplayer.com'),
    'https://my.cuplayer.com'
  );
});

test('normalizeCuplayerPackageList supports paginated gateway payload', () => {
  assert.deepEqual(
    normalizeCuplayerPackageList({ results: apiPackages }),
    apiPackages
  );
  assert.deepEqual(
    normalizeCuplayerPackageList({ data: { results: apiPackages } }),
    apiPackages
  );
});

test('resolvePackageIdFromLegacyProductId maps admin productId to package id', () => {
  assert.equal(resolvePackageIdFromLegacyProductId(apiPackages, 1), 2);
  assert.equal(resolvePackageIdFromLegacyProductId(apiPackages, 2), 3);
  assert.equal(resolvePackageIdFromLegacyProductId(apiPackages, 4), 12);
  assert.equal(resolvePackageIdFromLegacyProductId(apiPackages, 5), 1);
});

test('resolveLegacyProductIdFromPackageType maps paid package names', () => {
  assert.equal(
    resolveLegacyProductIdFromPackageType({
      id: 125,
      name: '酷播云卓越版'
    }),
    4
  );
  assert.equal(
    resolveLegacyProductIdFromPackageType({
      id: 117,
      name: '专业版'
    }),
    1
  );
});

test('resolveLegacyProductIdFromPackageType maps free package', () => {
  assert.equal(resolveLegacyProductIdFromPackageType(null), 'free');
  assert.equal(
    resolveLegacyProductIdFromPackageType({ id: 49, name: '免费版' }),
    'free'
  );
  assert.equal(
    resolveLegacyProductIdFromPackageType({
      id: '49',
      name: '酷播云免费版'
    }),
    'free'
  );
});

test('findPackageById matches cuplayerPackageList id', () => {
  assert.equal(findPackageById(apiPackages, 12)?.name, '卓越版');
});

test('buildPaymentDocumentUrl passes cuplayerPackageList id as productId', async () => {
  const { buildPaymentDocumentUrl } = await import(
    '../src/utils/payment-doc-url.ts'
  );
  assert.equal(
    buildPaymentDocumentUrl(
      {
        type: 'package',
        productId: 3,
        hiddenHeader: 'Y'
      },
      'https://develop-3-v.cuplayer.com'
    ),
    'https://develop-3-v.cuplayer.com/front/cuplayer/payment/document?type=package&productId=3&hiddenHeader=Y'
  );
});
