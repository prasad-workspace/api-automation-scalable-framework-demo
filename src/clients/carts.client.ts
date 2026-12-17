import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';

const cartsPath = '/api/carts';
const cartPath = (id: string) => `${cartsPath}/${encodeURIComponent(id)}`;

export class CartsClient {
  constructor(private readonly request: APIRequestContext, private readonly getHeaders: () => RequestHeaders) {}

  listCarts() {
    return this.request.get(cartsPath, { headers: this.getHeaders() });
  }

  getCart(id: string) {
    return this.request.get(cartPath(id), { headers: this.getHeaders() });
  }

  createCart(data: unknown) {
    return this.request.post(cartsPath, { data, headers: this.getHeaders() });
  }

  updateCart(id: string, data: unknown) {
    return this.request.put(cartPath(id), { data, headers: this.getHeaders() });
  }

  patchCart(id: string, data: unknown) {
    return this.request.patch(cartPath(id), { data, headers: this.getHeaders() });
  }

  deleteCart(id: string) {
    return this.request.delete(cartPath(id), { headers: this.getHeaders() });
  }
}
