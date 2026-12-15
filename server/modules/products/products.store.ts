import { randomUUID } from 'node:crypto';
import { ApiError } from '../../errors/api-error.js';
import type { CategoriesStore } from '../categories/categories.store.js';

export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  categoryId: string;
  createdAt: string;
  updatedAt: string;
}

export class ProductsStore {
  private readonly products = new Map<string, Product>();

  constructor(
    private readonly categories: CategoriesStore,
    private readonly hasDependencies: (productId: string) => boolean = () => false,
  ) {}

  list(categoryId?: string) {
    return [...this.products.values()].filter(product => !categoryId || product.categoryId === categoryId);
  }
  hasCategory(categoryId: string) { return [...this.products.values()].some(product => product.categoryId === categoryId); }
  adjustStock(id: string, amount: number) {
    const current = this.get(id);
    const stock = current.stock + amount;
    if (stock < 0) throw new ApiError(409, 'INSUFFICIENT_STOCK', 'Requested quantity exceeds available stock.', { productId: id });
    const product = { ...current, stock, updatedAt: new Date().toISOString() };
    this.products.set(id, product);
    return product;
  }
  get(id: string) {
    const product = this.products.get(id);
    if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product was not found.');
    return product;
  }
  create(input: unknown) {
    const data = this.validate(input, ['name', 'price', 'stock', 'categoryId']);
    this.categories.get(data.categoryId as string);
    const now = new Date().toISOString();
    const product: Product = {
      id: randomUUID(), name: (data.name as string).trim(),
      ...(data.description !== undefined && { description: (data.description as string).trim() }),
      price: data.price as number, stock: data.stock as number, categoryId: data.categoryId as string,
      createdAt: now, updatedAt: now,
    };
    this.products.set(product.id, product);
    return product;
  }
  replace(id: string, input: unknown) {
    this.get(id);
    const data = this.validate(input, ['name', 'price', 'stock', 'categoryId']);
    this.categories.get(data.categoryId as string);
    const product: Product = {
      id, name: (data.name as string).trim(),
      ...(data.description !== undefined && { description: (data.description as string).trim() }),
      price: data.price as number, stock: data.stock as number, categoryId: data.categoryId as string,
      createdAt: this.get(id).createdAt, updatedAt: new Date().toISOString(),
    };
    this.products.set(id, product);
    return product;
  }
  patch(id: string, input: unknown) {
    const current = this.get(id);
    const data = this.validate(input, []);
    if (!Object.keys(data).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
    if (data.categoryId !== undefined) this.categories.get(data.categoryId as string);
    const product: Product = {
      ...current, ...data,
      ...(data.name !== undefined && { name: (data.name as string).trim() }),
      ...(data.description !== undefined && { description: (data.description as string).trim() }),
      updatedAt: new Date().toISOString(),
    };
    this.products.set(id, product);
    return product;
  }
  delete(id: string) {
    this.get(id);
    if (this.hasDependencies(id)) throw new ApiError(409, 'PRODUCT_IN_USE', 'Product cannot be deleted while carts or orders reference it.');
    this.products.delete(id);
  }

  private validate(input: unknown, required: string[]) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    const body = input as Record<string, unknown>;
    const fields: Record<string, string> = {};
    const allowed = ['name', 'description', 'price', 'stock', 'categoryId'];
    for (const key of Object.keys(body)) if (!allowed.includes(key)) fields[key] = 'is not allowed';
    for (const key of required) if (!(key in body)) fields[key] = 'is required';
    if ('name' in body && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 100)) fields.name = 'must be a string containing 2 to 100 characters';
    if ('description' in body && (typeof body.description !== 'string' || body.description.length > 1000)) fields.description = 'must be a string of at most 1000 characters';
    if ('price' in body && (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0)) fields.price = 'must be a non-negative number';
    if ('stock' in body && (typeof body.stock !== 'number' || !Number.isInteger(body.stock) || body.stock < 0)) fields.stock = 'must be a non-negative integer';
    if ('categoryId' in body && (typeof body.categoryId !== 'string' || !body.categoryId)) fields.categoryId = 'must be a category ID';
    if (Object.keys(fields).length) throw new ApiError(400, 'VALIDATION_ERROR', 'One or more fields are invalid.', fields);
    return body;
  }
}
