import { randomUUID } from 'node:crypto';
import { ApiError } from '../../errors/api-error';
import type { UsersStore } from '../users/users.store';
import type { ProductsStore } from '../products/products.store';

export interface CartItem { productId: string; quantity: number; }
export interface Cart {
  id: string;
  userId: string;
  items: CartItem[];
  createdAt: string;
  updatedAt: string;
}

export class CartsStore {
  private readonly carts = new Map<string, Cart>();
  constructor(private readonly users: UsersStore, private readonly products: ProductsStore) {}
  list() { return [...this.carts.values()]; }
  hasProduct(productId: string) { return [...this.carts.values()].some(cart => cart.items.some(item => item.productId === productId)); }
  get(id: string) {
    const cart = this.carts.get(id);
    if (!cart) throw new ApiError(404, 'CART_NOT_FOUND', 'Cart was not found.');
    return cart;
  }
  create(input: unknown) {
    const data = this.validate(input, ['userId', 'items']);
    this.users.get(data.userId as string);
    const items = this.validateItems(data.items);
    const now = new Date().toISOString();
    const cart: Cart = { id: randomUUID(), userId: data.userId as string, items, createdAt: now, updatedAt: now };
    this.carts.set(cart.id, cart);
    return cart;
  }
  replace(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, ['userId', 'items']);
    this.users.get(data.userId as string);
    const cart: Cart = { ...current, userId: data.userId as string, items: this.validateItems(data.items), updatedAt: new Date().toISOString() };
    this.carts.set(id, cart);
    return cart;
  }
  patch(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, []);
    if (!Object.keys(data).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
    if (data.userId !== undefined) this.users.get(data.userId as string);
    const cart: Cart = {
      ...current, ...data,
      ...(data.items !== undefined && { items: this.validateItems(data.items) }),
      updatedAt: new Date().toISOString(),
    };
    this.carts.set(id, cart);
    return cart;
  }
  delete(id: string) { this.get(id); this.carts.delete(id); }

  private validate(input: unknown, required: string[]) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    const body = input as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const key of Object.keys(body)) if (!['userId', 'items'].includes(key)) fields[key] = 'is not allowed';
    for (const key of required) if (!(key in body)) fields[key] = 'is required';
    if ('userId' in body && (typeof body.userId !== 'string' || !body.userId)) fields.userId = 'must be a user ID';
    if ('items' in body && !Array.isArray(body.items)) fields.items = 'must be an array';
    if (Object.keys(fields).length) throw new ApiError(400, 'VALIDATION_ERROR', 'One or more fields are invalid.', fields);
    return body;
  }
  private validateItems(value: unknown): CartItem[] {
    if (!Array.isArray(value) || value.length === 0) throw new ApiError(400, 'VALIDATION_ERROR', 'A cart must contain at least one item.', { items: 'must be a non-empty array' });
    const seen = new Set<string>();
    return value.map((raw, index) => {
      const item = raw as Record<string, unknown>;
      if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.productId !== 'string' || !item.productId) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Cart item is invalid.', { [`items.${index}.productId`]: 'must be a product ID' });
      }
      const unsupportedField = Object.keys(item).find(key => !['productId', 'quantity'].includes(key));
      if (unsupportedField) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Cart item is invalid.', {
          [`items.${index}.${unsupportedField}`]: 'is not allowed',
        });
      }
      if (!Number.isInteger(item.quantity) || (item.quantity as number) <= 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Cart item is invalid.', { [`items.${index}.quantity`]: 'must be a positive integer' });
      }
      if (seen.has(item.productId)) throw new ApiError(400, 'VALIDATION_ERROR', 'A product may appear only once in a cart.', { [`items.${index}.productId`]: 'is duplicated' });
      seen.add(item.productId);
      const product = this.products.get(item.productId);
      if (item.quantity as number > product.stock) throw new ApiError(409, 'INSUFFICIENT_STOCK', 'Requested quantity exceeds available stock.', { productId: product.id });
      return { productId: product.id, quantity: item.quantity as number };
    });
  }
}
