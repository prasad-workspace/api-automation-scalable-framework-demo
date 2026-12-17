import type { APIRequestContext } from '@playwright/test';
import type { RequestHeaders } from '../../shared/mock-auth';

const ordersPath = '/api/orders';
const orderPath = (id: string) => `${ordersPath}/${encodeURIComponent(id)}`;

export class OrdersClient {
  constructor(private readonly request: APIRequestContext, private readonly getHeaders: () => RequestHeaders) {}

  listOrders() {
    return this.request.get(ordersPath, { headers: this.getHeaders() });
  }

  getOrder(id: string) {
    return this.request.get(orderPath(id), { headers: this.getHeaders() });
  }

  createOrder(data: unknown) {
    return this.request.post(ordersPath, { data, headers: this.getHeaders() });
  }

  updateOrder(id: string, data: unknown) {
    return this.request.put(orderPath(id), { data, headers: this.getHeaders() });
  }

  patchOrder(id: string, data: unknown) {
    return this.request.patch(orderPath(id), { data, headers: this.getHeaders() });
  }

  deleteOrder(id: string) {
    return this.request.delete(orderPath(id), { headers: this.getHeaders() });
  }
}
