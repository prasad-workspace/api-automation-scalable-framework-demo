import type { APIRequestContext } from '@playwright/test';

const categoriesPath = '/api/categories';
const categoryPath = (id: string) => `${categoriesPath}/${encodeURIComponent(id)}`;

export class CategoriesClient {
  constructor(private readonly request: APIRequestContext) {}

  listCategories() {
    return this.request.get(categoriesPath);
  }

  getCategory(id: string) {
    return this.request.get(categoryPath(id));
  }

  createCategory(data: unknown) {
    return this.request.post(categoriesPath, { data });
  }

  updateCategory(id: string, data: unknown) {
    return this.request.put(categoryPath(id), { data });
  }

  patchCategory(id: string, data: unknown) {
    return this.request.patch(categoryPath(id), { data });
  }

  deleteCategory(id: string) {
    return this.request.delete(categoryPath(id));
  }
}
