import { BaseClient, type ApiRequestOptions, type BaseClientConfig } from './base.client';

const categoriesPath = '/api/categories';
const categoryPath = (id: string) => `${categoriesPath}/${encodeURIComponent(id)}`;

export class CategoriesClient extends BaseClient {
  constructor(config: BaseClientConfig) {
    super(config);
  }

  listCategories(options: ApiRequestOptions = {}) {
    return this.get(categoriesPath, options);
  }

  getCategory(id: string, options: ApiRequestOptions = {}) {
    return this.get(categoryPath(id), options);
  }

  createCategory(data: unknown, options: ApiRequestOptions = {}) {
    return this.post(categoriesPath, data, options);
  }

  updateCategory(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.put(categoryPath(id), data, options);
  }

  patchCategory(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.patch(categoryPath(id), data, options);
  }

  deleteCategory(id: string, options: ApiRequestOptions = {}) {
    return this.delete(categoryPath(id), options);
  }
}
