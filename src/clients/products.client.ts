import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';

export type ProductListQuery = { categoryId?: string };

const productsPath = '/api/products';
const productPath = (id: string) => `${productsPath}/${encodeURIComponent(id)}`;

export class ProductsClient {
  constructor(private readonly request: APIRequestContext, private readonly getHeaders: () => RequestHeaders) {}

  listProducts(params: ProductListQuery = {}) {
    return this.request.get(productsPath, { params, headers: this.getHeaders() });
  }

  getProduct(id: string) {
    return this.request.get(productPath(id), { headers: this.getHeaders() });
  }

  createProduct(data: unknown) {
    return this.request.post(productsPath, { data, headers: this.getHeaders() });
  }

  updateProduct(id: string, data: unknown) {
    return this.request.put(productPath(id), { data, headers: this.getHeaders() });
  }

  patchProduct(id: string, data: unknown) {
    return this.request.patch(productPath(id), { data, headers: this.getHeaders() });
  }

  deleteProduct(id: string) {
    return this.request.delete(productPath(id), { headers: this.getHeaders() });
  }
}
