import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';

const categoriesPath = '/api/categories';
const categoryPath = (id: string) => `${categoriesPath}/${encodeURIComponent(id)}`;

export class CategoriesClient {
  constructor(private readonly request: APIRequestContext, private readonly getHeaders: () => RequestHeaders) {}

  listCategories() {
    return this.request.get(categoriesPath, { headers: this.getHeaders() });
  }

  getCategory(id: string) {
    return this.request.get(categoryPath(id), { headers: this.getHeaders() });
  }

  createCategory(data: unknown) {
    return this.request.post(categoriesPath, { data, headers: this.getHeaders() });
  }

  updateCategory(id: string, data: unknown) {
    return this.request.put(categoryPath(id), { data, headers: this.getHeaders() });
  }

  patchCategory(id: string, data: unknown) {
    return this.request.patch(categoryPath(id), { data, headers: this.getHeaders() });
  }

  deleteCategory(id: string) {
    return this.request.delete(categoryPath(id), { headers: this.getHeaders() });
  }
}
