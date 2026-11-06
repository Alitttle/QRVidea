import {
  isQrPreviewClosedFromExt,
  qrPreviewClosedResult,
  QR_PREVIEW_CLOSED_STATUS,
} from './play-profile-ext';

describe('isQrPreviewClosedFromExt', () => {
  it('returns false for empty ext', () => {
    expect(isQrPreviewClosedFromExt(null)).toBe(false);
    expect(isQrPreviewClosedFromExt(undefined)).toBe(false);
    expect(isQrPreviewClosedFromExt('')).toBe(false);
  });

  it('returns true when closeview is 1', () => {
    expect(isQrPreviewClosedFromExt(JSON.stringify({ closeview: '1' }))).toBe(
      true,
    );
  });

  it('returns true when closeView is 1', () => {
    expect(isQrPreviewClosedFromExt(JSON.stringify({ closeView: '1' }))).toBe(
      true,
    );
  });

  it('returns false when closeview is 0 or empty', () => {
    expect(isQrPreviewClosedFromExt(JSON.stringify({ closeview: '0' }))).toBe(
      false,
    );
    expect(isQrPreviewClosedFromExt(JSON.stringify({ closeview: '' }))).toBe(
      false,
    );
    expect(isQrPreviewClosedFromExt(JSON.stringify({}))).toBe(false);
  });

  it('returns false for invalid JSON', () => {
    expect(isQrPreviewClosedFromExt('{')).toBe(false);
  });
});

describe('qrPreviewClosedResult', () => {
  it('returns 403 business status', () => {
    expect(qrPreviewClosedResult()).toEqual({
      status: 'error',
      message: 'QR preview page is closed',
      statusCode: QR_PREVIEW_CLOSED_STATUS,
      success: false,
    });
  });
});
