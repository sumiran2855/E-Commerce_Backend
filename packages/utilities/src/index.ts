export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function normalizePagination(page = 1, limit = 20, maxLimit = 100): PaginationParams {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(maxLimit, Math.max(1, Math.floor(limit)));
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}
