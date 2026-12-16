import type { APIRequestContext } from '@playwright/test';

const ordersPath = '/api/orders';
const orderPath = (id: string) => `${ordersPath}/${encodeURIComponent(id)}`;

export class OrdersClient {
  constructor(private readonly request: APIRequestContext) {}

  listOrders() {
    return this.request.get(ordersPath);
  }

  getOrder(id: string) {
    return this.request.get(orderPath(id));
  }

  createOrder(data: unknown) {
    return this.request.post(ordersPath, { data });
  }

  updateOrder(id: string, data: unknown) {
    return this.request.put(orderPath(id), { data });
  }

  patchOrder(id: string, data: unknown) {
    return this.request.patch(orderPath(id), { data });
  }

  deleteOrder(id: string) {
    return this.request.delete(orderPath(id));
  }
}
