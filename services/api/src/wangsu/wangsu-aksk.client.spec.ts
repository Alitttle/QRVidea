import {
  buildAuthorization,
  getQueryStringForSign,
  getReportLogDownloadLinks,
} from './wangsu-aksk.client';

jest.mock('../config', () => ({
  __esModule: true,
  default: { wangsuConfig: { accessKey: 'unit-access-key', secretKey: 'unit-secret-key' } },
}));

describe('wangsu-aksk.client', () => {
  describe('getQueryStringForSign', () => {
    it('returns empty string for POST even when URI has query params (official SDK rule)', () => {
      const uri =
        '/api/report/log/downloadLink?dateFrom=2026-07-29T00%3A00%3A00%2B08%3A00&dateTo=2026-07-30T00%3A00%3A00%2B08%3A00';
      expect(getQueryStringForSign('POST', uri)).toBe('');
    });

    it('returns empty string when URI has no query', () => {
      expect(
        getQueryStringForSign('POST', '/api/report/flow-bandwidth/dir/info'),
      ).toBe('');
      expect(
        getQueryStringForSign('GET', '/api/report/flow-bandwidth/dir/info'),
      ).toBe('');
    });

    it('decodes query string for GET requests', () => {
      const uri =
        '/api/report/log/downloadLink?dateFrom=2026-07-29T00%3A00%3A00%2B08%3A00';
      expect(getQueryStringForSign('GET', uri)).toBe(
        'dateFrom=2026-07-29T00:00:00+08:00',
      );
    });
  });

  describe('buildAuthorization', () => {
    const accessKey = 'test-access-key';
    const secretKey = 'test-secret-key';
    const timestamp = '1719792000';
    const body = JSON.stringify({
      'domain-list': { 'domain-name': ['video.example.com'] },
    });

    it('POST with query params produces same Signature as POST without query', () => {
      const withQuery = buildAuthorization({
        method: 'POST',
        uri: '/api/report/log/downloadLink?dateFrom=2026-07-29T00%3A00%3A00%2B08%3A00&dateTo=2026-07-30T00%3A00%3A00%2B08%3A00',
        body,
        accessKey,
        secretKey,
        timestamp,
      });
      const withoutQuery = buildAuthorization({
        method: 'POST',
        uri: '/api/report/log/downloadLink',
        body,
        accessKey,
        secretKey,
        timestamp,
      });
      expect(withQuery.authorization).toBe(withoutQuery.authorization);
      expect(withQuery.authorization).toMatch(
        /^CNC-HMAC-SHA256 Credential=test-access-key, SignedHeaders=content-type;host, Signature=[a-f0-9]+$/,
      );
    });
  });

  describe('getReportLogDownloadLinks', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('sends Accept: application/json so Wangsu returns JSON instead of XML', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => 'application/json;charset=UTF-8' },
        text: async () =>
          JSON.stringify({
            logs: [{ domainName: 'video.example.com', files: [] }],
          }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      await getReportLogDownloadLinks('video.example.com');

      expect(fetchMock).toHaveBeenCalled();
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect((init.headers as Record<string, string>).Accept).toBe(
        'application/json',
      );
    });

    it('throws a clear error when response body is XML', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => 'application/xml;charset=UTF-8' },
        text: async () =>
          '<?xml version="1.0" encoding="UTF-8"?>\n<result></result>',
      }) as unknown as typeof fetch;

      await expect(
        getReportLogDownloadLinks('video.example.com'),
      ).rejects.toThrow(/returned non-JSON/);
    });
  });
});
