export function hasWatchMoreBody(options: {
  description?: string | null;
  pdfUrl?: string | null;
  isOpenSummary?: boolean;
  isOpenTranscription?: boolean;
}) {
  return Boolean(
    options.description?.trim() ||
      options.pdfUrl?.trim() ||
      options.isOpenSummary ||
      options.isOpenTranscription,
  );
}
