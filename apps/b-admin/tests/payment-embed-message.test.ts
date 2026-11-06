import assert from 'node:assert/strict';
import test from 'node:test';

test(
  'postPaymentIframeSetLocale posts expected payload and targetOrigin',
  { timeout: 5000 },
  async () => {
    const {
      postPaymentIframeSetLocale,
      CUPLAYER_PAYMENT_SET_LOCALE_MESSAGE_TYPE
    } = await import('../src/constants/payment-embed.ts');

    let posted: unknown;
    let target: string | undefined;
    const iframe = {
      contentWindow: {
        postMessage: (msg: unknown, origin: string) => {
          posted = msg;
          target = origin;
        }
      }
    } as unknown as HTMLIFrameElement;

    postPaymentIframeSetLocale(
      iframe,
      'ja_JP',
      'https://develop-3-v.cuplayer.com',
      true
    );

    assert.deepEqual(posted, {
      type: CUPLAYER_PAYMENT_SET_LOCALE_MESSAGE_TYPE,
      locale: 'ja_JP'
    });
    assert.equal(target, 'https://develop-3-v.cuplayer.com');
  }
);

test(
  'postPaymentIframeSetLocale no-ops when billingEnabled=false',
  { timeout: 5000 },
  async () => {
    const { postPaymentIframeSetLocale } = await import(
      '../src/constants/payment-embed.ts'
    );

    let called = false;
    const iframe = {
      contentWindow: {
        postMessage: () => {
          called = true;
        }
      }
    } as unknown as HTMLIFrameElement;

    postPaymentIframeSetLocale(iframe, 'zh_CN', undefined, false);
    assert.equal(called, false);
  }
);
