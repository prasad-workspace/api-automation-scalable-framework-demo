import type { APIRequestContext } from '@playwright/test';

const cartsPath = '/api/carts';
const cartPath = (id: string) => `${cartsPath}/${encodeURIComponent(id)}`;

export class CartsClient {
  constructor(private readonly request: APIRequestContext) {}

  listCarts() {
    return this.request.get(cartsPath);
  }

  getCart(id: string) {
    return this.request.get(cartPath(id));
  }

  createCart(data: unknown) {
    return this.request.post(cartsPath, { data });
  }

  updateCart(id: string, data: unknown) {
    return this.request.put(cartPath(id), { data });
  }

  patchCart(id: string, data: unknown) {
    return this.request.patch(cartPath(id), { data });
  }

  deleteCart(id: string) {
    return this.request.delete(cartPath(id));
  }
}
