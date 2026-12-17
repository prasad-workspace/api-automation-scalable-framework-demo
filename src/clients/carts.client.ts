import { BaseClient, type ApiRequestOptions, type BaseClientConfig } from './base.client';

const cartsPath = '/api/carts';
const cartPath = (id: string) => `${cartsPath}/${encodeURIComponent(id)}`;

export class CartsClient extends BaseClient {
  constructor(config: BaseClientConfig) {
    super(config);
  }

  listCarts(options: ApiRequestOptions = {}) {
    return this.get(cartsPath, options);
  }

  getCart(id: string, options: ApiRequestOptions = {}) {
    return this.get(cartPath(id), options);
  }

  createCart(data: unknown, options: ApiRequestOptions = {}) {
    return this.post(cartsPath, data, options);
  }

  updateCart(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.put(cartPath(id), data, options);
  }

  patchCart(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.patch(cartPath(id), data, options);
  }

  deleteCart(id: string, options: ApiRequestOptions = {}) {
    return this.delete(cartPath(id), options);
  }
}
