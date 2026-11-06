export type WatchPagePdf = {
  pdfMaterialId: string;
  pdfUrl: string;
  pdfTitle: string;
};

export const EMPTY_WATCH_PAGE_PDF: WatchPagePdf = {
  pdfMaterialId: '',
  pdfUrl: '',
  pdfTitle: '',
};

export function resolveWatchPagePdf(options: {
  pdfMaterialId?: string | null;
  material?: {
    fileUrl?: string;
    title?: string;
    originalFilename?: string;
  };
}): WatchPagePdf {
  const pdfMaterialId = options.pdfMaterialId?.trim() || '';
  if (!pdfMaterialId) {
    return { ...EMPTY_WATCH_PAGE_PDF };
  }
  return {
    pdfMaterialId,
    pdfUrl: options.material?.fileUrl || '',
    pdfTitle:
      options.material?.title || options.material?.originalFilename || '',
  };
}
