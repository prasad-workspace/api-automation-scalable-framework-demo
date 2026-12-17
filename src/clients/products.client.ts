import { BaseClient, type ApiRequestOptions, type BaseClientConfig } from './base.client';

export type ProductListQuery = { categoryId?: string; page?: number; limit?: number };

const productsPath = '/api/products';
const productPath = (id: string) => `${productsPath}/${encodeURIComponent(id)}`;

export class ProductsClient extends BaseClient {
  constructor(config: BaseClientConfig) {
    super(config);
  }

  listProducts(params: ProductListQuery = {}, options: ApiRequestOptions = {}) {
    return this.get(productsPath, { ...options, params });
  }

  getProduct(id: string, options: ApiRequestOptions = {}) {
    return this.get(productPath(id), options);
  }

  createProduct(data: unknown, options: ApiRequestOptions = {}) {
    return this.post(productsPath, data, options);
  }

  updateProduct(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.put(productPath(id), data, options);
  }

  patchProduct(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.patch(productPath(id), data, options);
  }

  deleteProduct(id: string, options: ApiRequestOptions = {}) {
    return this.delete(productPath(id), options);
  }
}
