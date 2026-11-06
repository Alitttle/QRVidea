import { resolveMaterialPreviewPageRedirect } from './material-preview-page-redirect';

const ID = '436c86cb-cfaf-48f6-aeb9-3145e686b3cb';
const ORIGIN = 'http://127.0.0.1:10400';

describe('resolveMaterialPreviewPageRedirect', () => {
  it('sends a browser navigation to the watch preview page', () => {
    expect(
      resolveMaterialPreviewPageRedirect({
        method: 'GET',
        path: `/material/${ID}`,
        accept: 'text/html,application/xhtml+xml',
        hasAuthToken: false,
        watchOrigin: `${ORIGIN}/`,
      }),
    ).toBe(`${ORIGIN}/material/${ID}`);
  });

  it('leaves authenticated and JSON requests on the material detail API', () => {
    expect(
      resolveMaterialPreviewPageRedirect({
        method: 'GET',
        path: `/material/${ID}`,
        accept: 'text/html',
        hasAuthToken: true,
        watchOrigin: ORIGIN,
      }),
    ).toBeNull();
    expect(
      resolveMaterialPreviewPageRedirect({
        method: 'GET',
        path: `/material/${ID}`,
        accept: 'application/json',
        hasAuthToken: false,
        watchOrigin: ORIGIN,
      }),
    ).toBeNull();
  });

  it('does not redirect list, preview JSON, or non-uuid paths', () => {
    for (const path of [
      '/material/list',
      `/material/preview/${ID}`,
      '/material/not-a-uuid',
    ]) {
      expect(
        resolveMaterialPreviewPageRedirect({
          method: 'GET',
          path,
          accept: 'text/html',
          hasAuthToken: false,
          watchOrigin: ORIGIN,
        }),
      ).toBeNull();
    }
  });
});
