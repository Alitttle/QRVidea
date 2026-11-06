export interface serviceList<T> {
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
  contents: T[];
}

export interface PageData {
  pageNumber: number;
  pageSize: number;
}
