/**
 * 主文档滚动时，是否应在 PDF 区块展示「回到顶部」按钮。
 * @param scrollY 视口纵向滚动量（通常 window.scrollY）
 * @param pdfSectionTopDocumentY PDF 区块顶边在文档中的 Y（getBoundingClientRect().top + scrollY）
 * @param thresholdPx 进入 PDF 后需再向下滚动超过该像素才显示按钮
 */
export function shouldShowPdfBackToTop(
  scrollY: number,
  pdfSectionTopDocumentY: number,
  thresholdPx: number
): boolean {
  return scrollY >= pdfSectionTopDocumentY + thresholdPx
}
