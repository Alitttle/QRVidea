export const isValidViewerPhone = (phone) => {
  const normalized = String(phone || '').replace(/[\s\-()]/g, '');
  return /^\+?[1-9]\d{6,14}$/.test(normalized);
};

export const getPageAfterViewerRemoval = (currentPage, currentPageSize) => {
  if (currentPage > 1 && currentPageSize <= 1) {
    return currentPage - 1;
  }

  return currentPage;
};
