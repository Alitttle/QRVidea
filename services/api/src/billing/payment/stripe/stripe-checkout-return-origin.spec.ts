import { resolveCheckoutFrontEndBase } from './stripe-checkout-return-origin';

describe('resolveCheckoutFrontEndBase', () => {
  const allowReferer = [
    'https://console.qrveo.com',
    'http://127.0.0.1:8081',
  ];
  const fallback = 'http://127.0.0.1:8081';

  it('uses allowReferer origin when it matches', () => {
    expect(
      resolveCheckoutFrontEndBase({
        returnOrigin: 'https://console.qrveo.com/',
        allowReferer,
        fallback,
      }),
    ).toBe('https://console.qrveo.com');
  });

  it('uses local loopback origin on any port when enabled', () => {
    expect(
      resolveCheckoutFrontEndBase({
        returnOrigin: 'http://localhost:8080',
        allowReferer,
        fallback,
        allowLocalLoopbackPorts: true,
      }),
    ).toBe('http://localhost:8080');
  });

  it('falls back when origin is not allowed', () => {
    expect(
      resolveCheckoutFrontEndBase({
        returnOrigin: 'https://evil.example',
        allowReferer,
        fallback,
        allowLocalLoopbackPorts: true,
      }),
    ).toBe(fallback);
  });

  it('falls back when returnOrigin is missing', () => {
    expect(
      resolveCheckoutFrontEndBase({
        allowReferer,
        fallback,
        allowLocalLoopbackPorts: true,
      }),
    ).toBe(fallback);
  });
});
