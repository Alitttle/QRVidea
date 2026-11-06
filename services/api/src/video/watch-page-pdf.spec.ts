import {
  EMPTY_WATCH_PAGE_PDF,
  resolveWatchPagePdf,
} from './watch-page-pdf';

describe('resolveWatchPagePdf', () => {
  it('returns empty fields when material id is missing', () => {
    expect(resolveWatchPagePdf({})).toEqual(EMPTY_WATCH_PAGE_PDF);
    expect(resolveWatchPagePdf({ pdfMaterialId: '  ' })).toEqual(
      EMPTY_WATCH_PAGE_PDF,
    );
  });

  it('keeps material id even when the pdf file is missing', () => {
    expect(resolveWatchPagePdf({ pdfMaterialId: 'pdf-1' })).toEqual({
      pdfMaterialId: 'pdf-1',
      pdfUrl: '',
      pdfTitle: '',
    });
  });

  it('prefers title over original filename', () => {
    expect(
      resolveWatchPagePdf({
        pdfMaterialId: 'pdf-1',
        material: {
          fileUrl: 'https://cdn.example/doc.pdf',
          title: '手册',
          originalFilename: 'doc.pdf',
        },
      }),
    ).toEqual({
      pdfMaterialId: 'pdf-1',
      pdfUrl: 'https://cdn.example/doc.pdf',
      pdfTitle: '手册',
    });
  });

  it('falls back to original filename when title is empty', () => {
    expect(
      resolveWatchPagePdf({
        pdfMaterialId: 'pdf-1',
        material: {
          fileUrl: 'https://cdn.example/doc.pdf',
          originalFilename: 'doc.pdf',
        },
      }),
    ).toEqual({
      pdfMaterialId: 'pdf-1',
      pdfUrl: 'https://cdn.example/doc.pdf',
      pdfTitle: 'doc.pdf',
    });
  });
});
