import { BaseClient, type ApiRequestOptions, type BaseClientConfig } from './base.client';

const ordersPath = '/api/orders';
const orderPath = (id: string) => `${ordersPath}/${encodeURIComponent(id)}`;

export class OrdersClient extends BaseClient {
  constructor(config: BaseClientConfig) {
    super(config);
  }

  listOrders(options: ApiRequestOptions = {}) {
    return this.get(ordersPath, options);
  }

  getOrder(id: string, options: ApiRequestOptions = {}) {
    return this.get(orderPath(id), options);
  }

  createOrder(data: unknown, options: ApiRequestOptions = {}) {
    return this.post(ordersPath, data, options);
  }

  updateOrder(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.put(orderPath(id), data, options);
  }

  patchOrder(id: string, data: unknown, options: ApiRequestOptions = {}) {
    return this.patch(orderPath(id), data, options);
  }

  deleteOrder(id: string, options: ApiRequestOptions = {}) {
    return this.delete(orderPath(id), options);
  }
}
