import type { Request } from 'express';
import { ApiError } from '../errors/api-error';

export type Pagination = {
  page: number;
  limit: number;
};

export type Page<T> = {
  data: T[];
  pagination: Pagination & {
    total: number;
    totalPages: number;
  };
};

const defaultPage = 1;
const defaultLimit = 5;
const minimumLimit = 5;
const maximumLimit = 7;

function parseInteger(value: unknown, field: 'page' | 'limit', fallback: number): number {
  if (value === undefined) return fallback;

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Pagination parameters are invalid.', {
      [field]: field === 'page' ? 'must be a positive integer' : `must be an integer between ${minimumLimit} and ${maximumLimit}`,
    });
  }

  const parsed = Number(value);
  const isValid = Number.isSafeInteger(parsed) && (field === 'page' ? parsed > 0 : parsed >= minimumLimit && parsed <= maximumLimit);
  if (!isValid) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Pagination parameters are invalid.', {
      [field]: field === 'page' ? 'must be a positive integer' : `must be an integer between ${minimumLimit} and ${maximumLimit}`,
    });
  }
  return parsed;
}

export function readPagination(query: Request['query']): Pagination {
  return {
    page: parseInteger(query.page, 'page', defaultPage),
    limit: parseInteger(query.limit, 'limit', defaultLimit),
  };
}

export function paginate<T>(items: T[], pagination: Pagination): Page<T> {
  const total = items.length;
  const start = (pagination.page - 1) * pagination.limit;
  return {
    data: items.slice(start, start + pagination.limit),
    pagination: {
      ...pagination,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}
