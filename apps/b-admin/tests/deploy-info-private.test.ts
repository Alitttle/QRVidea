/**
 * Phase 4 private-deploy: payment embed gate, m3u8 link helper, i18n keys.
 * Run: timeout 60s node --experimental-strip-types --test tests/deploy-info-private.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  shouldShowPaymentEmbed,
  postPaymentIframeSetLocale
} from '../src/constants/payment-embed.ts';
import { getVideoM3u8Link } from '../src/tools/video-m3u8-link.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

test(
  'shouldShowPaymentEmbed respects explicit billing flag',
  { timeout: 5000 },
  () => {
    assert.equal(shouldShowPaymentEmbed(true), true);
    assert.equal(shouldShowPaymentEmbed(false), false);
    assert.equal(shouldShowPaymentEmbed(undefined), true);

    let posted = false;
    const iframe = {
      contentWindow: {
        postMessage: () => {
          posted = true;
        }
      }
    } as unknown as HTMLIFrameElement;

    postPaymentIframeSetLocale(iframe, 'en_US', undefined, false);
    assert.equal(posted, false);

    postPaymentIframeSetLocale(iframe, 'en_US', undefined, true);
    assert.equal(posted, true);
  }
);

test(
  'getVideoM3u8Link prefers default_hls_videolink then m3u8_link1',
  { timeout: 5000 },
  () => {
    assert.equal(getVideoM3u8Link(null), '');
    assert.equal(
      getVideoM3u8Link({
        ext: {
          default_hls_videolink: 'https://cdn.example/a.m3u8',
          m3u8_link1: 'https://cdn.example/b.m3u8'
        }
      }),
      'https://cdn.example/a.m3u8'
    );
    assert.equal(
      getVideoM3u8Link({
        ext: { m3u8_link1: 'https://cdn.example/b.m3u8' }
      }),
      'https://cdn.example/b.m3u8'
    );
    assert.equal(getVideoM3u8Link({ ext: {} }), '');
  }
);

test(
  'video_list m3u8 i18n keys exist in zh_CN and en_US',
  { timeout: 5000 },
  () => {
    for (const loc of ['zh_CN', 'en_US']) {
      const messages = JSON.parse(
        readFileSync(join(__dirname, `../src/intl/locales/${loc}.json`), 'utf8')
      );
      assert.ok(messages.video_list.menu_copy_m3u8);
      assert.ok(messages.video_list.toast_m3u8_copied);
      assert.ok(messages.video_list.toast_m3u8_empty);
    }
  }
);

test(
  'deploy-info api and store files exist with expected symbols',
  { timeout: 5000 },
  () => {
    const apiSrc = readFileSync(
      join(__dirname, '../src/apis/deploy-info.ts'),
      'utf8'
    );
    const storeSrc = readFileSync(
      join(__dirname, '../src/store/deploy-info.ts'),
      'utf8'
    );
    const indexSrc = readFileSync(join(__dirname, '../src/index.ts'), 'utf8');
    assert.match(apiSrc, /\/deploy-info/);
    assert.match(storeSrc, /billingEnabled/);
    assert.match(storeSrc, /emailVerificationRequired/);
    assert.match(indexSrc, /fetchDeployInfo/);
  }
);
