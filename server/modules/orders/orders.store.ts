import { randomUUID } from 'node:crypto';
import { ApiError } from '../../errors/api-error.js';
import type { CartsStore } from '../carts/carts.store.js';
import type { ProductsStore } from '../products/products.store.js';

export type OrderStatus = 'pending' | 'confirmed' | 'cancelled';
export interface OrderLine {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}
export interface Order {
  id: string;
  userId: string;
  items: OrderLine[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export class OrdersStore {
  private readonly orders = new Map<string, Order>();
  constructor(private readonly carts: CartsStore, private readonly products: ProductsStore) {}
  list() { return [...this.orders.values()]; }
  hasProduct(productId: string) { return [...this.orders.values()].some(order => order.items.some(item => item.productId === productId)); }
  get(id: string) {
    const order = this.orders.get(id);
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order was not found.');
    return order;
  }
  create(input: unknown) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    const body = input as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const key of Object.keys(body)) if (key !== 'cartId') fields[key] = 'is not allowed';
    if (typeof body.cartId !== 'string' || !body.cartId) fields.cartId = 'is required';
    if (Object.keys(fields).length) throw new ApiError(400, 'VALIDATION_ERROR', 'One or more fields are invalid.', fields);

    const cart = this.carts.get(body.cartId as string);
    if (!cart.items.length) throw new ApiError(400, 'EMPTY_CART', 'An order cannot be created from an empty cart.');
    const items = cart.items.map(item => {
      const product = this.products.get(item.productId);
      return {
        productId: product.id, name: product.name, quantity: item.quantity,
        unitPrice: product.price, lineTotal: product.price * item.quantity,
      };
    });
    // Validate all stock before decrementing, then reserve it as one operation.
    for (const item of items) {
      const product = this.products.get(item.productId);
      if (product.stock < item.quantity) throw new ApiError(409, 'INSUFFICIENT_STOCK', 'Requested quantity exceeds available stock.', { productId: product.id });
    }
    for (const item of items) this.products.adjustStock(item.productId, -item.quantity);
    const now = new Date().toISOString();
    const order: Order = {
      id: randomUUID(), userId: cart.userId, items,
      total: items.reduce((sum, item) => sum + item.lineTotal, 0),
      status: 'pending', createdAt: now, updatedAt: now,
    };
    this.orders.set(order.id, order);
    return order;
  }
  replace(id: string, input: unknown) {
    const body = this.validateStatus(input, true);
    return this.setStatus(id, body.status as OrderStatus);
  }
  patch(id: string, input: unknown) {
    const body = this.validateStatus(input, false);
    return this.setStatus(id, body.status as OrderStatus);
  }
  delete(id: string) {
    const order = this.get(id);
    if (order.status !== 'pending') throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', 'Only pending orders can be deleted.');
    for (const item of order.items) this.products.adjustStock(item.productId, item.quantity);
    this.orders.delete(id);
  }
  private setStatus(id: string, status: OrderStatus) {
    const order = this.get(id);
    const allowed = order.status === 'pending' ? ['confirmed', 'cancelled'] : [];
    if (!allowed.includes(status)) throw new ApiError(409, 'INVALID_ORDER_TRANSITION', `Order cannot transition from ${order.status} to ${status}.`);
    if (status === 'cancelled') {
      for (const item of order.items) this.products.adjustStock(item.productId, item.quantity);
    }
    const updated = { ...order, status, updatedAt: new Date().toISOString() };
    this.orders.set(id, updated);
    return updated;
  }
  private validateStatus(input: unknown, full: boolean) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    const body = input as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const key of Object.keys(body)) if (key !== 'status') fields[key] = 'is not allowed';
    if (full && !('status' in body)) fields.status = 'is required';
    if ('status' in body && !['confirmed', 'cancelled'].includes(body.status as string)) fields.status = 'must be confirmed or cancelled';
    if (!full && !('status' in body)) fields.status = 'is required';
    if (Object.keys(fields).length) throw new ApiError(400, 'VALIDATION_ERROR', 'One or more fields are invalid.', fields);
    return body;
  }
}
