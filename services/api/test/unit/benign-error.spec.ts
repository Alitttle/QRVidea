import {
  isBenignNetworkError,
  isBenignStderrMessage,
} from '../../src/common/benign-error';

describe('isBenignNetworkError', () => {
  it('should treat fetch terminated as benign', () => {
    expect(isBenignNetworkError(new Error('terminated'))).toBe(true);
    expect(
      isBenignNetworkError(
        new TypeError(
          'terminated\n    at Fetch.onAborted (node:internal/deps/undici/undici:11132:53)',
        ),
      ),
    ).toBe(true);
  });

  it('should treat request aborted as benign', () => {
    expect(isBenignNetworkError(new Error('request aborted'))).toBe(true);
    expect(
      isBenignNetworkError({ code: 'ECONNABORTED', message: 'aborted' }),
    ).toBe(true);
  });
});

describe('isBenignStderrMessage', () => {
  it('should ignore ali-oss refreshSTSToken recommendation', () => {
    expect(
      isBenignStderrMessage(
        "It's recommended to set 'refreshSTSToken' and 'refreshSTSTokenInterval' to refresh stsToken、accessKeyId、accessKeySecret automatically when sts token has expired\n",
      ),
    ).toBe(true);
  });
});
