/** QR 预览页关闭时返回给观看页的业务码（HTTP 仍可能是 200，看 body.statusCode）。 */
export const QR_PREVIEW_CLOSED_STATUS = 403;

export function isQrPreviewClosedFromExt(extJson?: string | null): boolean {
  if (!extJson) {
    return false;
  }
  try {
    const ext = JSON.parse(extJson) as Record<string, unknown>;
    const raw = ext.closeview ?? ext.closeView;
    if (typeof raw !== 'string' && typeof raw !== 'number') {
      return false;
    }
    return String(raw) === '1';
  } catch {
    return false;
  }
}

export function qrPreviewClosedResult() {
  return {
    status: 'error' as const,
    message: 'QR preview page is closed',
    statusCode: QR_PREVIEW_CLOSED_STATUS,
    success: false,
  };
}
