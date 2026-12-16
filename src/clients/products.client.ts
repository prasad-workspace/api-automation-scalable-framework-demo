import type { APIRequestContext } from '@playwright/test';

export type ProductListQuery = { categoryId?: string };

const productsPath = '/api/products';
const productPath = (id: string) => `${productsPath}/${encodeURIComponent(id)}`;

export class ProductsClient {
  constructor(private readonly request: APIRequestContext) {}

  listProducts(params: ProductListQuery = {}) {
    return this.request.get(productsPath, { params });
  }

  getProduct(id: string) {
    return this.request.get(productPath(id));
  }

  createProduct(data: unknown) {
    return this.request.post(productsPath, { data });
  }

  updateProduct(id: string, data: unknown) {
    return this.request.put(productPath(id), { data });
  }

  patchProduct(id: string, data: unknown) {
    return this.request.patch(productPath(id), { data });
  }

  deleteProduct(id: string) {
    return this.request.delete(productPath(id));
  }
}
