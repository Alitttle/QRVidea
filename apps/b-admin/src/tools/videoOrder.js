/**
 * Calculate the absolute index of a row in a paginated list.
 * @param {number} page - Current page, starting at 1.
 * @param {number} pageSize - Items per page.
 * @param {number} pageRowIndex - Zero-based index inside current page.
 * @returns {number} Absolute index starting at 1.
 */
export const calculateCurrentIndex = (page, pageSize, pageRowIndex) => {
  if (pageRowIndex < 0) return -1;
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.max(1, Number(pageSize) || 1);
  return safePageRowIndex(pageRowIndex) + (safePage - 1) * safePageSize;
};

function safePageRowIndex(pageRowIndex) {
  return Number(pageRowIndex) + 1;
}
