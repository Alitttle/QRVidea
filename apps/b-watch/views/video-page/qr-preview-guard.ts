/** 与 polyv-cuplayer-node `QR_PREVIEW_CLOSED_STATUS` 对齐 */
export const QR_PREVIEW_CLOSED_STATUS = 403;

export function shouldRedirectClosedQrPreview(statusCode?: number) {
  return statusCode === QR_PREVIEW_CLOSED_STATUS;
}
